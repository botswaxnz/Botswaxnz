import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import AdmZip from 'adm-zip';
import { spawn, execFile, execFileSync, ChildProcess } from 'child_process';

/* ------------------------------------------------------------------ config */

const num = (v: string | undefined, d: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);

/** Read the container memory limit (Railway uses cgroup v2 on current deployments). */
function containerMemoryMb(): number {
  const candidates = [
    '/sys/fs/cgroup/memory.max',
    '/sys/fs/cgroup/memory/memory.limit_in_bytes',
  ];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim();
      if (!raw || raw === 'max') continue;
      const bytes = Number(raw);
      // Ignore the huge "unlimited" sentinel used by some cgroup v1 hosts.
      if (Number.isFinite(bytes) && bytes > 0 && bytes < 1024 ** 4) return Math.floor(bytes / 1048576);
    } catch {}
  }
  return 2048; // conservative fallback when cgroup limits are not exposed
}

const MEMORY_LIMIT_MB = containerMemoryMb();
const AUTO_GRADLE_HEAP_MB = MEMORY_LIMIT_MB <= 1200 ? 256 : MEMORY_LIMIT_MB <= 2048 ? 384 : 768;
const AUTO_GRADLE_METASPACE_MB = MEMORY_LIMIT_MB <= 1200 ? 160 : MEMORY_LIMIT_MB <= 2048 ? 192 : 384;
const AUTO_GRADLE_WORKERS = MEMORY_LIMIT_MB <= 2048 ? 1 : 2;

export const CFG = {
  maxZipBytes: Math.min(num(process.env.APK_MAX_ZIP_MB, MEMORY_LIMIT_MB <= 1200 ? 50 : 100), MEMORY_LIMIT_MB <= 1200 ? 50 : 100) * 1024 * 1024,
  maxUnzippedBytes: Math.min(num(process.env.APK_MAX_UNZIPPED_MB, MEMORY_LIMIT_MB <= 1200 ? 250 : 600), MEMORY_LIMIT_MB <= 1200 ? 250 : 600) * 1024 * 1024,
  maxFiles: num(process.env.APK_MAX_FILES, 20000),
  maxDiskBytes: num(process.env.APK_MAX_DISK_MB, 3072) * 1024 * 1024,
  timeoutMs: num(process.env.APK_TIMEOUT_MIN, 25) * 60 * 1000,
  concurrent: Math.min(Math.floor(num(process.env.APK_MAX_CONCURRENT, 1)), MEMORY_LIMIT_MB <= 1200 ? 1 : 2),
  // On Railway Free (~1 GB), keep Gradle small so the WhatsApp bot can stay alive.
  gradleHeapMb: Math.min(num(process.env.APK_GRADLE_HEAP_MB, AUTO_GRADLE_HEAP_MB), AUTO_GRADLE_HEAP_MB),
  gradleMetaspaceMb: Math.min(num(process.env.APK_GRADLE_METASPACE_MB, AUTO_GRADLE_METASPACE_MB), AUTO_GRADLE_METASPACE_MB),
  gradleWorkers: Math.min(Math.floor(num(process.env.APK_GRADLE_WORKERS, AUTO_GRADLE_WORKERS)), AUTO_GRADLE_WORKERS),
  memoryLimitMb: MEMORY_LIMIT_MB,
};

const WORK_ROOT = process.env.APK_WORK_DIR || path.join(os.tmpdir(), 'ryeenzyxnz-apk');
const GRADLE_HOME = process.env.APK_GRADLE_HOME || path.join(os.tmpdir(), 'ryeenzyxnz-gradle');
const KEY_DIR = path.resolve(process.env.DATA_PATH || './data', 'apk');
const KEYSTORE = path.join(KEY_DIR, 'signing.jks');
const KEYPASS = path.join(KEY_DIR, 'signing.pass');
const KEY_ALIAS = 'ryeenzyxnz';

const ANDROID_HOME = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '/opt/android-sdk';

/* ------------------------------------------------------------------- types */

export type Stage = 'queued' | 'extract' | 'detect' | 'build' | 'sign' | 'send' | 'done' | 'failed' | 'cancelled';

export const STAGE_LABEL: Record<Stage, string> = {
  queued: 'Menunggu antrian',
  extract: 'Ekstrak ZIP',
  detect: 'Deteksi project',
  build: 'Gradle build',
  sign: 'Tanda tangan APK',
  send: 'Kirim APK',
  done: 'Selesai',
  failed: 'Gagal',
  cancelled: 'Dibatalkan',
};
export const STAGE_NO: Record<Stage, number> = { queued: 0, extract: 1, detect: 2, build: 3, sign: 4, send: 5, done: 6, failed: 0, cancelled: 0 };

export interface ProjectInfo {
  root: string;
  rootRel: string;
  module: string | null;
  modules: string[];
  appName: string;
  applicationId?: string;
  compileSdk?: string;
  minSdk?: string;
  targetSdk?: string;
  versionName?: string;
  agp?: string;
  gradleVersion?: string;
  kotlinDsl: boolean;
  wrapper: boolean;
  framework: 'flutter' | 'gradle';
}

export interface BuildJob {
  id: string;
  owner: string;
  jid: string;
  zipName: string;
  zipSize: number;
  variant: 'debug' | 'release';
  stage: Stage;
  detail: string;
  tasks: number;
  startedAt: number;
  finishedAt?: number;
  project?: ProjectInfo;
  workDir: string;
  logFile: string;
  tail: string[];
  cancelled: boolean;
  proc?: ChildProcess;
  error?: BuildError;
  apks: { path: string; name: string; size: number }[];
  onUpdate?: (job: BuildJob) => void;
}

export class BuildError extends Error {
  hint?: string;
  lines: string[];
  constructor(message: string, opts: { hint?: string; lines?: string[] } = {}) {
    super(message);
    this.hint = opts.hint;
    this.lines = opts.lines || [];
  }
}

/* -------------------------------------------------------------- job state */

const jobs = new Map<string, BuildJob>(); // newest job per owner
const queue: { job: BuildJob; start: () => void }[] = [];
let running = 0;

export const getJob = (owner: string) => jobs.get(owner);
export const isActive = (j?: BuildJob) => !!j && !['done', 'failed', 'cancelled'].includes(j.stage);
export const activeCount = () => running;
export const queuedCount = () => queue.length;
export const queuePosition = (job: BuildJob) => queue.findIndex(q => q.job === job) + 1;

export function newJob(owner: string, jid: string, zipName: string, zipSize: number, variant: 'debug' | 'release'): BuildJob {
  const id = crypto.randomBytes(4).toString('hex');
  const workDir = path.join(WORK_ROOT, 'jobs', id);
  const job: BuildJob = {
    id, owner, jid, zipName, zipSize, variant,
    stage: 'queued', detail: '', tasks: 0, startedAt: Date.now(),
    workDir, logFile: path.join(WORK_ROOT, 'logs', `${owner}.log`),
    tail: [], cancelled: false, apks: [],
  };
  jobs.set(owner, job);
  return job;
}

function setStage(job: BuildJob, stage: Stage, detail = '') {
  job.stage = stage;
  job.detail = detail;
  if (['done', 'failed', 'cancelled'].includes(stage)) job.finishedAt = Date.now();
  try { job.onUpdate?.(job); } catch {}
}

/* ------------------------------------------------------------- environment */

const run = (cmd: string, args: string[], env?: NodeJS.ProcessEnv) =>
  new Promise<{ code: number | null; out: string }>(resolve => {
    execFile(cmd, args, { env: env || process.env, timeout: 20000, maxBuffer: 2 * 1024 * 1024 }, (err: any, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: `${stdout}${stderr}` });
    });
  });

function javaBin(): string {
  const home = process.env.JAVA_HOME;
  if (home && fs.existsSync(path.join(home, 'bin', 'java'))) return path.join(home, 'bin', 'java');
  return 'java';
}

export function buildToolsDir(): string | null {
  const dir = path.join(ANDROID_HOME, 'build-tools');
  try {
    const vers = fs.readdirSync(dir)
      .filter(v => fs.existsSync(path.join(dir, v, 'apksigner')))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return vers.length ? path.join(dir, vers[vers.length - 1]) : null;
  } catch { return null; }
}

export interface ToolStatus {
  ok: boolean;
  java?: string;
  sdk?: string;
  buildTools?: string;
  gradle?: string;
  isolation: string;
  memoryLimitMb: number;
  gradleHeapMb: number;
  gradleWorkers: number;
  missing: string[];
}

export async function toolStatus(): Promise<ToolStatus> {
  const missing: string[] = [];
  const j = await run(javaBin(), ['-version']);
  let java: string | undefined;
  if (j.code === 0) java = /version "([^"]+)"/.exec(j.out)?.[1] || j.out.split('\n')[0];
  else missing.push('Java (JDK)');
  if (java && !/^17(?:\.|$)/.test(java)) missing.push(`JDK 17 diperlukan (terdeteksi ${java})`);

  const sdk = fs.existsSync(path.join(ANDROID_HOME, 'platforms')) || fs.existsSync(path.join(ANDROID_HOME, 'cmdline-tools')) ? ANDROID_HOME : undefined;
  if (!sdk) missing.push(`Android SDK (${ANDROID_HOME})`);

  const bt = buildToolsDir();
  if (!bt) missing.push('Android build-tools (apksigner)');

  const g = await run('gradle', ['--version']);
  const gradle = g.code === 0 ? /Gradle ([\d.]+)/.exec(g.out)?.[1] : undefined;

  const uid = builderIds();
  const isolation = uid ? 'user terpisah (builder), env bersih' : 'env bersih (proses memakai user yang sama)';
  return {
    ok: missing.length === 0, java, sdk, buildTools: bt ? path.basename(bt) : undefined,
    gradle, isolation, memoryLimitMb: CFG.memoryLimitMb,
    gradleHeapMb: CFG.gradleHeapMb, gradleWorkers: CFG.gradleWorkers, missing
  };
}

let builderCache: { uid: number; gid: number } | null | undefined;
function builderIds(): { uid: number; gid: number } | null {
  if (builderCache !== undefined) return builderCache;
  builderCache = null;
  try {
    if (process.getuid?.() === 0) {
      const uid = Number(execFileSync('id', ['-u', 'builder'], { encoding: 'utf8' }).trim());
      const gid = Number(execFileSync('id', ['-g', 'builder'], { encoding: 'utf8' }).trim());
      if (Number.isFinite(uid) && uid > 0) builderCache = { uid, gid };
    }
  } catch {}
  return builderCache;
}

/** Keep bot secrets (WhatsApp session, signing key) unreadable by the unprivileged build user. */
let hardened = false;
function hardenPaths() {
  if (hardened) return;
  hardened = true;
  if (!builderIds()) return;
  for (const p of [process.env.SESSION_PATH || './session', KEY_DIR]) {
    try { fs.mkdirSync(p, { recursive: true }); fs.chmodSync(p, 0o700); } catch {}
  }
}

function chownR(dir: string) {
  const ids = builderIds();
  if (!ids) return;
  try { execFileSync('chown', ['-R', `${ids.uid}:${ids.gid}`, dir]); } catch {}
}

function cleanEnv(job: BuildJob): NodeJS.ProcessEnv {
  const javaHome = process.env.JAVA_HOME;
  const bt = buildToolsDir();
  const parts = [
    javaHome ? path.join(javaHome, 'bin') : '',
    '/opt/gradle/bin',
    path.join(ANDROID_HOME, 'platform-tools'),
    bt || '',
    '/usr/local/sbin', '/usr/local/bin', '/usr/sbin', '/usr/bin', '/sbin', '/bin',
  ].filter(Boolean);
  const env: NodeJS.ProcessEnv = {
    PATH: parts.join(':'),
    HOME: path.join(job.workDir, '.home'),
    LANG: 'C.UTF-8',
    ANDROID_HOME,
    ANDROID_SDK_ROOT: ANDROID_HOME,
    GRADLE_USER_HOME: GRADLE_HOME,
    GRADLE_OPTS: `-Xmx192m -XX:MaxMetaspaceSize=128m -Dorg.gradle.daemon=false`,
    TMPDIR: path.join(job.workDir, '.tmp'),
    CI: 'true',
  };
  if (javaHome) env.JAVA_HOME = javaHome;
  return env;
}

/** Apply one consistent memory policy to wrapper, system Gradle and Flutter builds. */
function configureGradleHome() {
  fs.mkdirSync(GRADLE_HOME, { recursive: true });
  const properties = [
    `org.gradle.jvmargs=-Xmx${CFG.gradleHeapMb}m -Xms96m -XX:MaxMetaspaceSize=${CFG.gradleMetaspaceMb}m -Dfile.encoding=UTF-8`,
    'org.gradle.daemon=false',
    'org.gradle.parallel=false',
    `org.gradle.workers.max=${CFG.gradleWorkers}`,
    'org.gradle.caching=true',
    'org.gradle.configuration-cache=false',
    'org.gradle.vfs.watch=false',
    'org.gradle.internal.instrumentation.agent=false',
    'kotlin.compiler.execution.strategy=in-process',
    'kotlin.incremental=false',
  ].join('\n') + '\n';
  fs.writeFileSync(path.join(GRADLE_HOME, 'gradle.properties'), properties, { mode: 0o600 });
}

/* ------------------------------------------------------------------- unzip */

export function safeExtract(buf: Buffer, dest: string): { files: number; bytes: number } {
  let zip: AdmZip;
  try { zip = new AdmZip(buf); } catch { throw new BuildError('File ZIP rusak atau bukan ZIP yang valid.'); }
  const entries = zip.getEntries();
  if (!entries.length) throw new BuildError('ZIP kosong.');
  if (entries.length > CFG.maxFiles) throw new BuildError(`ZIP berisi ${entries.length} file, batasnya ${CFG.maxFiles}.`);
  const declared = entries.reduce((n, e) => n + (e.header.size || 0), 0);
  if (declared > CFG.maxUnzippedBytes) throw new BuildError(`Isi ZIP setelah diekstrak ${(declared / 1048576).toFixed(0)} MB, batasnya ${(CFG.maxUnzippedBytes / 1048576).toFixed(0)} MB.`);

  fs.mkdirSync(dest, { recursive: true });
  const base = path.resolve(dest) + path.sep;
  let files = 0, bytes = 0;
  for (const e of entries) {
    const name = e.entryName.replace(/\\/g, '/');
    if (name.startsWith('__MACOSX/') || name.endsWith('.DS_Store')) continue;
    const normalized = path.posix.normalize(name);
    const target = path.resolve(dest, normalized);
    if (name.startsWith('/') || /^[A-Za-z]:\//.test(name) || normalized === '..' || normalized.startsWith('../') || !(target + (e.isDirectory ? path.sep : '')).startsWith(base)) {
      throw new BuildError('ZIP ditolak: ada path berbahaya di dalamnya.', { hint: `Entri: ${name.slice(0, 80)}` });
    }
    if (e.isDirectory) { fs.mkdirSync(target, { recursive: true }); continue; }
    const data = e.getData();
    bytes += data.length;
    if (bytes > CFG.maxUnzippedBytes) throw new BuildError('ZIP ditolak: ukuran setelah ekstrak melebihi batas.');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data, { mode: 0o644 });
    files++;
  }
  if (!files) throw new BuildError('ZIP tidak berisi file.');
  return { files, bytes };
}

/* --------------------------------------------------------------- detection */

const SKIP_DIRS = new Set(['node_modules', '.git', 'build', '.gradle', '.idea', '__MACOSX']);
const read = (f: string) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const gradleFile = (dir: string) => ['build.gradle', 'build.gradle.kts'].map(n => path.join(dir, n)).find(f => fs.existsSync(f));
const settingsFile = (dir: string) => ['settings.gradle', 'settings.gradle.kts'].map(n => path.join(dir, n)).find(f => fs.existsSync(f));

function findDirs(root: string, depth: number, pred: (dir: string) => boolean, out: string[] = []): string[] {
  if (pred(root)) out.push(root);
  if (depth <= 0) return out;
  let list: fs.Dirent[] = [];
  try { list = fs.readdirSync(root, { withFileTypes: true }); } catch {}
  for (const d of list) if (d.isDirectory() && !SKIP_DIRS.has(d.name) && !d.name.startsWith('.')) findDirs(path.join(root, d.name), depth - 1, pred, out);
  return out;
}

const isAppModule = (dir: string) => {
  const f = gradleFile(dir);
  return !!f && /com\.android\.application|android\.application|android-application/.test(read(f));
};

function settingsModules(root: string): string[] {
  const s = settingsFile(root);
  if (!s) return [];
  const txt = read(s).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const mods = new Set<string>();
  for (const m of txt.matchAll(/include\s*\(?([^)\n]*(?:\n\s*,[^)\n]*)*)\)?/g)) {
    for (const q of m[1].matchAll(/['"]:?([^'"]+)['"]/g)) mods.add(q[1].replace(/:/g, '/'));
  }
  return [...mods];
}

export function detectProject(extractDir: string, wantModule?: string): ProjectInfo {
  // Flutter projects need the Flutter toolchain; its Android Gradle files alone are insufficient.
  const flutterRoots = findDirs(extractDir, 5, d => fs.existsSync(path.join(d, 'pubspec.yaml')) && fs.existsSync(path.join(d, 'android', 'app', 'build.gradle')) || fs.existsSync(path.join(d, 'pubspec.yaml')) && fs.existsSync(path.join(d, 'android', 'app', 'build.gradle.kts')));
  if (flutterRoots.length) {
    flutterRoots.sort((a, b) => a.split(path.sep).length - b.split(path.sep).length);
    const root = flutterRoots[0];
    const pub = read(path.join(root, 'pubspec.yaml'));
    const name = /^name:\s*([^\s#]+)/m.exec(pub)?.[1] || path.basename(root);
    return { root, rootRel: path.relative(extractDir, root) || '.', module: null, modules: ['app'], appName: name, kotlinDsl: false, wrapper: fs.existsSync(path.join(root, 'android', 'gradlew')), framework: 'flutter' };
  }
  // Native Android, React Native, Capacitor, Cordova and exported Unity projects use Gradle.
  let roots = findDirs(extractDir, 5, d => !!settingsFile(d));
  if (!roots.length) roots = findDirs(extractDir, 4, d => !!gradleFile(d) && isAppModule(d));
  if (!roots.length) {
    throw new BuildError('Project Android tidak ditemukan di dalam ZIP.', {
      hint: 'Pastikan ZIP berisi folder project lengkap (settings.gradle / build.gradle, folder app/ dan src/).',
    });
  }
  roots.sort((a, b) => a.split(path.sep).length - b.split(path.sep).length);
  // prefer the shallowest root that actually contains an application module
  let root = roots[0];
  let module: string | null = null;
  let modules: string[] = [];
  for (const r of roots) {
    const mods = settingsModules(r);
    const apps = mods.filter(m => isAppModule(path.join(r, m)));
    if (apps.length || (!mods.length && isAppModule(r))) {
      root = r; modules = apps;
      module = wantModule && apps.includes(wantModule) ? wantModule : apps.includes('app') ? 'app' : apps[0] || null;
      break;
    }
  }
  if (wantModule && !modules.includes(wantModule) && modules.length) {
    throw new BuildError(`Module "${wantModule}" tidak ditemukan.`, { hint: `Module aplikasi yang ada: ${modules.join(', ')}` });
  }
  if (!module && !isAppModule(root)) {
    throw new BuildError('Ada project Gradle, tetapi tidak ada module aplikasi Android (com.android.application).', {
      hint: 'Mungkin ini library. Hanya module aplikasi yang bisa dijadikan APK.',
    });
  }

  const modDir = module ? path.join(root, module) : root;
  const modTxt = read(gradleFile(modDir) || '');
  const rootTxt = read(gradleFile(root) || '');
  const settingsTxt = read(settingsFile(root) || '');
  const toml = read(path.join(root, 'gradle', 'libs.versions.toml'));
  const manifest = read(path.join(modDir, 'src', 'main', 'AndroidManifest.xml'));
  const pick = (re: RegExp, ...src: string[]) => { for (const s of src) { const m = re.exec(s); if (m) return m[1]; } };

  const props = read(path.join(root, 'gradle', 'wrapper', 'gradle-wrapper.properties'));
  const gv = /gradle-([\d.]+)-(?:all|bin)\.zip/.exec(props)?.[1];
  const hasWrapper = fs.existsSync(path.join(root, 'gradlew')) && fs.existsSync(path.join(root, 'gradle', 'wrapper', 'gradle-wrapper.jar'));
  const label = /android:label="([^"@][^"]*)"/.exec(manifest)?.[1];

  return {
    root,
    rootRel: path.relative(extractDir, root) || '.',
    module,
    modules,
    appName: label || module || path.basename(root),
    applicationId: pick(/applicationId\s*(?:=\s*)?["']([^"']+)["']/, modTxt) || pick(/namespace\s*(?:=\s*)?["']([^"']+)["']/, modTxt),
    compileSdk: pick(/compileSdk(?:Version)?\s*(?:=\s*)?\(?(\d+)/, modTxt),
    minSdk: pick(/minSdk(?:Version)?\s*(?:=\s*)?\(?(\d+)/, modTxt),
    targetSdk: pick(/targetSdk(?:Version)?\s*(?:=\s*)?\(?(\d+)/, modTxt),
    versionName: pick(/versionName\s*(?:=\s*)?["']([^"']+)["']/, modTxt),
    agp: pick(/com\.android\.tools\.build:gradle:([\d.]+[\w.-]*)/, rootTxt, modTxt) || pick(/^agp\s*=\s*"([^"]+)"/m, toml) || pick(/com\.android\.application["']?\)?\s*(?:version)?\s*["']([\d.]+[\w.-]*)["']/, settingsTxt, rootTxt, modTxt),
    gradleVersion: gv,
    kotlinDsl: !!gradleFile(modDir)?.endsWith('.kts'),
    wrapper: hasWrapper,
    framework: 'gradle',
  };
}

/* -------------------------------------------------------------- error text */

export function explainFailure(log: string): BuildError {
  const lines = log.split('\n');
  const wrong: string[] = [];
  const i = lines.findIndex(l => l.startsWith('* What went wrong:'));
  if (i >= 0) for (const l of lines.slice(i + 1, i + 12)) { if (l.startsWith('* Try:') || l.startsWith('* Exception')) break; if (l.trim()) wrong.push(l.trim()); }
  const compile = lines.filter(l => /^e: |: error:|error: /.test(l)).slice(0, 6).map(l => l.trim().slice(0, 200));
  const shown = [...wrong.slice(0, 3), ...compile].filter((l, i, a) => a.indexOf(l) === i).slice(0, 8).map(l => l.slice(0, 220));

  const rules: [RegExp, string, string][] = [
    [/SDK location not found|ANDROID_HOME/i, 'SDK Android tidak terbaca oleh Gradle.', 'Periksa konfigurasi Android SDK di server.'],
    [/License for package .* not accepted|licen[sc]es? .* not accepted/i, 'Lisensi paket Android SDK belum diterima.', 'Terima lisensi SDK di server (sdkmanager --licenses).'],
    [/Failed to find (Build Tools|Target with hash|platform)|Failed to install the following|Could not determine the dependencies of task.*SDK/i, 'Komponen Android SDK yang dibutuhkan project belum ada dan gagal diunduh.', 'Project butuh compileSdk atau build-tools tertentu. Coba turunkan compileSdk, atau pasang komponennya di server.'],
    [/Unsupported class file major version|requires Java \d+|Android Gradle plugin requires Java|incompatible with Java|Unsupported Java|Could not initialize class org\.codehaus\.groovy/i, 'Versi Java server tidak cocok dengan project.', 'Project lama (AGP di bawah 7) butuh JDK 11, project baru butuh JDK 17 atau lebih. Server memakai JDK 17.'],
    [/Minimum supported Gradle version|Gradle .* is required|Unsupported Gradle/i, 'Versi Gradle tidak cocok dengan Android Gradle Plugin (AGP).', 'Wrapper project otomatis diperbarui ke versi minimum yang cocok. Jika masih gagal, periksa koneksi unduhan Gradle dan kompatibilitas AGP.'],
    [/Could not find or load main class org\.gradle\.wrapper|gradle-wrapper\.jar/i, 'Gradle wrapper rusak.', 'Sertakan folder gradle/wrapper lengkap, atau hapus gradlew agar memakai Gradle server.'],
    [/OutOfMemoryError|Java heap space|GC overhead limit|Metaspace|Killed/i, 'Build kehabisan memori.', 'Project terlalu besar untuk RAM server. Kecilkan project atau naikkan RAM service.'],
    [/Unrecognized VM option|Could not create the Java Virtual Machine|Unable to start the daemon process/i, 'Gradle gagal memulai Java Daemon karena opsi JVM atau konfigurasi Gradle tidak valid.', 'Perbarui source builder dan pastikan gradle.properties berisi satu pengaturan per baris. Jika masih gagal, kirim log lengkap .apkinfo log.'],
    [/Could not resolve|Could not GET|Could not HEAD|UnknownHost|Connect(ion)? (timed out|refused|reset)|Read timed out|Network is unreachable|Could not download/i, 'Gagal mengunduh dependensi.', 'Server tidak bisa mencapai repositori (Maven/Google), atau dependensinya tidak ada. Coba ulangi; jika tetap gagal, cek nama dan versi dependensi.'],
    [/Execution failed for task.*(compile|kapt|ksp)/i, 'Kode gagal dikompilasi.', 'Perbaiki error kompilasi pada kode, lalu kirim ulang.'],
    [/Duplicate class|Manifest merger failed|AAPT: error|resource .* not found|Android resource linking failed/i, 'Resource atau manifest project bermasalah.', 'Perbaiki resource atau AndroidManifest sesuai pesan error.'],
  ];
  const hay = log.slice(-60000);
  for (const [re, msg, hint] of rules) if (re.test(hay)) return new BuildError(msg, { hint, lines: shown });
  return new BuildError('Build Gradle gagal.', { hint: 'Lihat detail di bawah, atau ketik .apkinfo log untuk log lengkap.', lines: shown });
}

/* ------------------------------------------------------------------ signer */

async function ensureKeystore(): Promise<string> {
  fs.mkdirSync(KEY_DIR, { recursive: true });
  if (builderIds()) { try { fs.chmodSync(KEY_DIR, 0o700); } catch {} }
  if (fs.existsSync(KEYSTORE) && fs.existsSync(KEYPASS)) return fs.readFileSync(KEYPASS, 'utf8').trim();
  const pass = crypto.randomBytes(18).toString('base64url');
  const keytool = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'keytool') : 'keytool';
  const r = await run(keytool, ['-genkeypair', '-keystore', KEYSTORE, '-alias', KEY_ALIAS, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
    '-dname', 'CN=RYEEENZYXNZ BOT, O=RYEEENZYXNZ', '-storepass', pass, '-keypass', pass]);
  if (r.code !== 0) throw new BuildError('Gagal membuat keystore untuk menandatangani APK.', { lines: r.out.split('\n').slice(-4) });
  fs.writeFileSync(KEYPASS, pass, { mode: 0o600 });
  try { fs.chmodSync(KEYSTORE, 0o600); } catch {}
  return pass;
}

export async function signApk(input: string, output: string): Promise<{ signer: string }> {
  const bt = buildToolsDir();
  if (!bt) throw new BuildError('apksigner tidak ditemukan di Android build-tools.');
  const pass = await ensureKeystore();
  const aligned = output + '.aligned';
  const z = await run(path.join(bt, 'zipalign'), ['-p', '-f', '4', input, aligned]);
  const src = z.code === 0 ? aligned : input; // alignment is best effort
  const env = { ...process.env, PATH: `${process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + ':' : ''}${process.env.PATH}` };
  const s = await run(path.join(bt, 'apksigner'), ['sign', '--ks', KEYSTORE, '--ks-key-alias', KEY_ALIAS, '--ks-pass', `file:${KEYPASS}`, '--out', output, src], env);
  try { fs.rmSync(aligned, { force: true }); } catch {}
  if (s.code !== 0) throw new BuildError('Penandatanganan APK gagal.', { lines: s.out.split('\n').filter(Boolean).slice(-4) });
  const v = await run(path.join(bt, 'apksigner'), ['verify', '--print-certs', output], env);
  if (v.code !== 0) throw new BuildError('Verifikasi tanda tangan APK gagal.', { lines: v.out.split('\n').filter(Boolean).slice(-4) });
  return { signer: /Signer #1 certificate DN: (.+)/.exec(v.out)?.[1] || 'RYEEENZYXNZ BOT' };
}

/* ------------------------------------------------------------------- build */

function killTree(job: BuildJob) {
  const pid = job.proc?.pid;
  if (!pid) return;
  try { process.kill(-pid, 'SIGTERM'); } catch {}
  setTimeout(() => { try { process.kill(-pid, 'SIGKILL'); } catch {} }, 5000).unref();
}

function findApks(project: ProjectInfo, variant: string): string[] {
  const out: string[] = [];
  const base = project.framework === 'flutter'
    ? path.join(project.root, 'build', 'app', 'outputs', 'flutter-apk')
    : path.join(project.module ? path.join(project.root, project.module) : project.root, 'build', 'outputs', 'apk');
  const walk = (d: string) => {
    let list: fs.Dirent[] = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.apk') && !/androidTest/i.test(p)) out.push(p);
    }
  };
  walk(base);
  const mine = out.filter(p => p.toLowerCase().includes(variant));
  return (mine.length ? mine : out).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
}

/** Minimum Gradle versions for Android Gradle Plugin releases (AGP compatibility table). */
function minimumGradleForAgp(agp?: string): string {
  if (!agp) return '8.9';
  const m = /^(\d+)\.(\d+)/.exec(agp);
  if (!m) return '8.9';
  const major = Number(m[1]), minor = Number(m[2]);
  if (major >= 9) return '9.1.0';
  if (major !== 8) return '8.9';
  if (minor >= 11) return '8.13';
  if (minor >= 9) return '8.11.1';
  if (minor === 8) return '8.10.2';
  if (minor === 7) return '8.9';
  if (minor >= 5) return '8.7';
  if (minor === 4) return '8.6';
  if (minor === 3) return '8.4';
  if (minor === 2) return '8.2';
  return '8.0';
}

function versionTuple(version: string): number[] {
  return version.split('.').map(v => Number.parseInt(v, 10) || 0);
}
function versionAtLeast(actual: string, minimum: string): boolean {
  const a = versionTuple(actual), b = versionTuple(minimum);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return true;
}

/** Repair an old or malformed wrapper URL before invoking Gradle. */
function repairGradleWrapper(project: ProjectInfo): string {
  const minimum = minimumGradleForAgp(project.agp);
  const properties = path.join(project.root, 'gradle', 'wrapper', 'gradle-wrapper.properties');
  let current = project.gradleVersion || '';
  if (!project.wrapper) {
    // The server fallback is pinned to 8.9 in the container image.
    if (!versionAtLeast('8.9', minimum)) {
      throw new BuildError(`AGP ${project.agp || 'project'} membutuhkan Gradle ${minimum} atau lebih baru, sedangkan Gradle server adalah 8.9.`, {
        hint: 'Perbarui image APK builder ke Gradle yang memenuhi versi minimum AGP, atau sertakan Gradle Wrapper yang sesuai dalam ZIP.',
      });
    }
    return minimum;
  }
  if (!current || !versionAtLeast(current, minimum)) {
    current = minimum;
    let contents = read(properties);
    if (!contents) contents = 'distributionBase=GRADLE_USER_HOME\ndistributionPath=wrapper/dists\nzipStoreBase=GRADLE_USER_HOME\nzipStorePath=wrapper/dists\n';
    contents = contents
      .replace(/^distributionUrl=.*$/m, '')
      .replace(/^distributionSha256Sum=.*\n?/m, '')
      .replace(/\n{3,}/g, '\n\n');
    contents = `${contents.trimEnd()}\ndistributionUrl=https\\://services.gradle.org/distributions/gradle-${current}-bin.zip\n`;
    fs.writeFileSync(properties, contents, 'utf8');
    project.gradleVersion = current;
  }
  return current;
}

function runGradle(job: BuildJob, project: ProjectInfo): Promise<void> {
  return new Promise((resolve, reject) => {
    const root = project.root;
    try { repairGradleWrapper(project); } catch (err) { reject(err); return; }
    // tell Gradle where the SDK is (and drop any local.properties from the zip)
    fs.writeFileSync(path.join(root, 'local.properties'), `sdk.dir=${ANDROID_HOME}\n`);

    let cmd: string, args: string[];
    if (project.wrapper) {
      try { fs.chmodSync(path.join(root, 'gradlew'), 0o755); } catch {}
      cmd = 'sh'; args = ['./gradlew'];
    } else {
      cmd = 'gradle'; args = [];
    }
    const taskName = `assemble${job.variant === 'release' ? 'Release' : 'Debug'}`;
    args.push(
      project.module ? `:${project.module.replace(/\//g, ':')}:${taskName}` : taskName,
      '--no-daemon', '--no-configuration-cache', `--max-workers=${CFG.gradleWorkers}`,
      '--console=plain', '--stacktrace',
    );

    const ids = builderIds();
    const child = spawn(cmd, args, {
      cwd: root, env: cleanEnv(job), detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      ...(ids ? { uid: ids.uid, gid: ids.gid } : {}),
    });
    job.proc = child;

    fs.mkdirSync(path.dirname(job.logFile), { recursive: true });
    const log = fs.createWriteStream(job.logFile, { flags: 'w' });
    let logged = 0;
    let buf = '';
    const onLine = (line: string) => {
      job.tail.push(line);
      if (job.tail.length > 400) job.tail.shift();
      const t = /^> Task (:\S+)/.exec(line);
      if (t) { job.tasks++; job.detail = t[1]; try { job.onUpdate?.(job); } catch {} }
      else if (/^Download(ing)? https?:/i.test(line)) { job.detail = 'mengunduh ' + (/\/([^/]+)$/.exec(line.trim())?.[1] || 'dependensi').slice(0, 40); try { job.onUpdate?.(job); } catch {} }
    };
    const onData = (d: Buffer) => {
      const s = d.toString('utf8');
      if (logged < 20 * 1024 * 1024) { log.write(s); logged += s.length; }
      buf += s;
      let n: number;
      while ((n = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, n).replace(/\r$/, '')); buf = buf.slice(n + 1); }
      if (buf.length > 10000) buf = buf.slice(-2000);
    };
    child.stdout!.on('data', onData);
    child.stderr!.on('data', onData);

    let timedOut = false, tooBig = false;
    const timer = setTimeout(() => { timedOut = true; killTree(job); }, CFG.timeoutMs);
    const disk = setInterval(() => {
      execFile('du', ['-sk', job.workDir], (err, out) => {
        if (err) return;
        if (Number.parseInt(out, 10) * 1024 > CFG.maxDiskBytes) { tooBig = true; killTree(job); }
      });
    }, 15000);

    const done = () => { clearTimeout(timer); clearInterval(disk); log.end(); killTree(job); };
    child.on('error', err => { done(); reject(new BuildError('Gagal menjalankan Gradle.', { lines: [String(err.message)] })); });
    child.on('close', code => {
      done();
      if (job.cancelled) return reject(new BuildError('cancelled'));
      if (timedOut) return reject(new BuildError(`Build melewati batas waktu ${(CFG.timeoutMs / 60000).toFixed(0)} menit dan dihentikan.`, { hint: 'Project terlalu berat untuk server ini, atau unduhan dependensi terlalu lama. Coba lagi, cache unduhan akan terpakai.' }));
      if (tooBig) return reject(new BuildError('Build dihentikan karena memakai disk melebihi batas.', { hint: `Batas ${(CFG.maxDiskBytes / 1048576).toFixed(0)} MB.` }));
      if (code === 0) return resolve();
      const e = explainFailure(job.tail.join('\n') + '\n' + read(job.logFile).slice(-60000));
      e.lines = e.lines.map(l => l.split(project.root + path.sep).join('').split(job.workDir).join(''));
      reject(e);
    });
  });
}

async function runFlutter(job: BuildJob, project: ProjectInfo): Promise<void> {
  const root = project.root;
  const flutter = '/opt/flutter/bin/flutter';
  if (!fs.existsSync(flutter)) throw new BuildError('Flutter SDK tidak tersedia di server.', { hint: 'Deploy ulang image builder yang menyertakan Flutter SDK.' });
  return new Promise((resolve, reject) => {
    const args = ['build', 'apk', job.variant === 'release' ? '--release' : '--debug'];
    const child = spawn(flutter, args, { cwd: root, env: cleanEnv(job), detached: true, stdio: ['ignore', 'pipe', 'pipe'], ...(builderIds() ? { uid: builderIds()!.uid, gid: builderIds()!.gid } : {}) });
    job.proc = child;
    fs.mkdirSync(path.dirname(job.logFile), { recursive: true });
    const log = fs.createWriteStream(job.logFile, { flags: 'w' });
    let output = '', logged = 0, timedOut = false;
    const onData = (d: Buffer) => {
      const chunk = d.toString('utf8');
      if (logged < 20 * 1024 * 1024) { log.write(chunk); logged += chunk.length; }
      output += chunk;
      const lines = output.split(/\r?\n/); output = lines.pop() || '';
      for (const line of lines) { job.tail.push(line); if (job.tail.length > 400) job.tail.shift(); if (line.trim()) { job.detail = line.trim().slice(-100); try { job.onUpdate?.(job); } catch {} } }
    };
    child.stdout?.on('data', onData); child.stderr?.on('data', onData);
    const timer = setTimeout(() => { timedOut = true; killTree(job); }, CFG.timeoutMs);
    const done = () => { clearTimeout(timer); log.end(); killTree(job); };
    child.on('error', e => { done(); reject(new BuildError('Gagal menjalankan Flutter.', { lines: [e.message] })); });
    child.on('close', code => {
      done();
      if (job.cancelled) return reject(new BuildError('cancelled'));
      if (timedOut) return reject(new BuildError(`Build melewati batas waktu ${(CFG.timeoutMs / 60000).toFixed(0)} menit.`));
      if (code === 0) return resolve();
      reject(explainFailure(job.tail.join('\n') + '\n' + read(job.logFile).slice(-60000)));
    });
  });
}

export function cleanup(job: BuildJob) {
  try { fs.rmSync(job.workDir, { recursive: true, force: true }); } catch {}
}

export function cleanStale() {
  try { fs.rmSync(path.join(WORK_ROOT, 'jobs'), { recursive: true, force: true }); } catch {}
}

async function execute(job: BuildJob, zip: Buffer, wantModule?: string) {
  hardenPaths();
  try {
    fs.mkdirSync(GRADLE_HOME, { recursive: true });
    fs.mkdirSync(path.join(job.workDir, '.home'), { recursive: true });
    fs.mkdirSync(path.join(job.workDir, '.tmp'), { recursive: true });

    setStage(job, 'extract', job.zipName);
    const src = path.join(job.workDir, 'src');
    const ex = safeExtract(zip, src);
    job.detail = `${ex.files} file, ${(ex.bytes / 1048576).toFixed(1)} MB`;
    if (job.cancelled) throw new BuildError('cancelled');

    setStage(job, 'detect');
    job.project = detectProject(src, wantModule);
    setStage(job, 'detect', `${job.project.appName} (${job.project.module || 'root'})`);
    if (job.cancelled) throw new BuildError('cancelled');

    chownR(job.workDir);
    try {
      configureGradleHome();
      chownR(GRADLE_HOME);
    } catch (err: any) {
      throw new BuildError('Tidak bisa menyiapkan konfigurasi Gradle.', { lines: [String(err?.message || err)] });
    }

    setStage(job, 'build', `Gradle hemat RAM (${CFG.gradleHeapMb} MB heap, ${CFG.gradleWorkers} worker)`);
    job.detail = job.project.framework === 'flutter' ? 'Flutter: pub get dan kompilasi Android' : `Gradle: ${job.project.framework === 'gradle' ? 'Android' : 'project'}`;
    if (job.project.framework === 'flutter') await runFlutter(job, job.project);
    else await runGradle(job, job.project);

    setStage(job, 'sign', 'mencari APK');
    const found = findApks(job.project, job.variant);
    if (!found.length) throw new BuildError('Build sukses tetapi tidak ada file APK yang dihasilkan.', { hint: 'Module yang dipilih mungkin bukan aplikasi, atau build memakai nama output khusus.' });

    const outDir = path.join(job.workDir, 'out');
    fs.mkdirSync(outDir, { recursive: true });
    const safe = (job.project.appName || 'app').replace(/[^\w.-]+/g, '_').slice(0, 40) || 'app';
    let i = 0;
    for (const apk of found.slice(0, 3)) {
      i++;
      job.detail = `menandatangani ${path.basename(apk)}`;
      try { job.onUpdate?.(job); } catch {}
      const name = `${safe}-${job.variant}${found.length > 1 ? '-' + i : ''}-signed.apk`;
      const out = path.join(outDir, name);
      await signApk(apk, out);
      job.apks.push({ path: out, name, size: fs.statSync(out).size });
    }
    if (job.cancelled) throw new BuildError('cancelled');
    setStage(job, 'send', `${job.apks.length} APK`);
  } catch (err: any) {
    if (job.cancelled || err?.message === 'cancelled') { job.cancelled = true; setStage(job, 'cancelled'); return; }
    job.error = err instanceof BuildError ? err : new BuildError('Terjadi kesalahan tak terduga.', { lines: [String(err?.message || err).slice(0, 300)] });
    setStage(job, 'failed', job.error.message);
  }
}

/** Queue a build. Resolves when the build finished (stage send/failed/cancelled); the caller sends the APK and calls finish(). */
export function submit(job: BuildJob, zip: Buffer, wantModule?: string): Promise<void> {
  return new Promise(resolve => {
    const start = () => {
      running++;
      job.startedAt = Date.now();
      execute(job, zip, wantModule).finally(() => { running--; resolve(); pump(); });
    };
    queue.push({ job, start });
    try { job.onUpdate?.(job); } catch {}
    pump();
  });
}

function pump() {
  while (running < CFG.concurrent && queue.length) queue.shift()!.start();
}

export function finish(job: BuildJob, ok: boolean) {
  if (ok) setStage(job, 'done', `${job.apks.length} APK terkirim`);
  cleanup(job);
}

export function cancel(owner: string): 'none' | 'cancelled' {
  const job = jobs.get(owner);
  if (!isActive(job)) return 'none';
  job!.cancelled = true;
  const qi = queue.findIndex(q => q.job === job);
  if (qi >= 0) {
    queue.splice(qi, 1);
    setStage(job!, 'cancelled');
    cleanup(job!);
    return 'cancelled';
  }
  killTree(job!);
  return 'cancelled';
}

export const lastLog = (owner: string): string | null => {
  const j = jobs.get(owner);
  const f = j?.logFile || path.join(WORK_ROOT, 'logs', `${owner}.log`);
  return fs.existsSync(f) ? f : null;
};

export function fmtDuration(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}d`;
}

cleanStale();
