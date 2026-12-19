import { downloadMediaMessage, normalizeMessageContent } from '@whiskeysockets/baileys';
import { buildOnGitHub } from '../lib/github-apk.ts';
import fs from 'fs';
import { reply } from '../lib/util.ts';
import {
  CFG, STAGE_LABEL, STAGE_NO, BuildJob, newJob, submit, finish, cancel, getJob, isActive, toolStatus,
  activeCount, queuedCount, queuePosition, lastLog, fmtDuration,
} from '../lib/apk.ts';

const LINE = '------------------------------';
const mb = (n: number) => (n / 1048576).toFixed(1);
const size = (n: number) => (n >= 1048576 ? `${mb(n)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function progressText(job: BuildJob, prefix: string): string {
  const p = job.project;
  const lines = [`*APK BUILD*`, LINE];
  if (p) lines.push(`Project : ${p.appName}${p.applicationId ? ` (${p.applicationId})` : ''}`);
  lines.push(`Varian  : ${job.variant}${p?.module ? `  |  Module: ${p.module}` : ''}`);
  if (job.stage === 'queued') {
    lines.push(`Tahap   : menunggu antrian (posisi ${Math.max(queuePosition(job), 1)})`);
  } else {
    lines.push(job.stage === 'done' ? `Tahap   : ${STAGE_LABEL.done}` : `Tahap   : ${STAGE_NO[job.stage]}/5 ${STAGE_LABEL[job.stage]}`);
    if (job.detail) lines.push(`Detail  : ${job.detail}`);
    if (job.stage === 'build') lines.push(`Task    : ${job.tasks} dijalankan`);
  }
  lines.push(`Waktu   : ${fmtDuration(Date.now() - job.startedAt)}`, LINE);
  lines.push(`Batalkan dengan ${prefix}apkcancel. Build pertama bisa lama karena Gradle mengunduh dependensi.`);
  return lines.join('\n');
}

function failureText(job: BuildJob, prefix: string): string {
  const e = job.error!;
  const lines = [`*APK BUILD GAGAL*`, LINE, `Tahap   : ${job.project ? 'build' : 'persiapan'}`, `Masalah : ${e.message}`];
  if (e.hint) lines.push(`Saran   : ${e.hint}`);
  lines.push(`Waktu   : ${fmtDuration((job.finishedAt || Date.now()) - job.startedAt)}`, LINE);
  if (e.lines.length) lines.push('*Detail error*', ...e.lines.map(l => `> ${l}`), '');
  if (job.project) lines.push(`Log lengkap: ${prefix}apkinfo log`);
  return lines.join('\n');
}

async function getZip(sock: any, m: any, content: any): Promise<{ name: string; buffer: Buffer } | string> {
  const ctx = content?.extendedTextMessage?.contextInfo || content?.documentMessage?.contextInfo;
  let doc = content?.documentMessage;
  let target: any = m;
  if (!doc && ctx?.quotedMessage) {
    const q: any = normalizeMessageContent(ctx.quotedMessage);
    doc = q?.documentMessage;
    target = { key: { remoteJid: m.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage };
  }
  if (!doc) return 'none';
  const name: string = doc.fileName || 'project.zip';
  if (!/\.zip$/i.test(name) && !/zip/i.test(doc.mimetype || '')) return `File "${name}" bukan ZIP.`;
  const size = Number(doc.fileLength?.low ?? doc.fileLength ?? 0);
  if (size > CFG.maxZipBytes) return `ZIP terlalu besar (${mb(size)} MB), batasnya ${mb(CFG.maxZipBytes)} MB.`;
  const buffer = (await downloadMediaMessage(target, 'buffer', {})) as Buffer;
  if (buffer.length > CFG.maxZipBytes) return `ZIP terlalu besar (${mb(buffer.length)} MB), batasnya ${mb(CFG.maxZipBytes)} MB.`;
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) return 'File itu bukan ZIP yang valid.';
  return { name, buffer };
}

const HELP_TEXT = (p: string) =>
  `*APK BUILDER - BANTUAN*\n${LINE}\n` +
  `Mendeteksi project Native Android, Flutter, React Native, Capacitor, Cordova, dan hasil export Unity (Gradle) dari ZIP lalu membangun APK bertanda tangan.\n\n` +
  `*Cara pakai*\n` +
  `1. Kirim file ZIP project dengan caption *${p}apkbuild* (atau reply ZIP-nya dengan ${p}apkbuild).\n` +
  `2. Pilihan: *${p}apkbuild release* untuk build release, *${p}apkbuild debug* (bawaan), tambah nama module bila perlu, misalnya ${p}apkbuild debug app.\n` +
  `3. Pantau progres pada pesan yang diperbarui. Batalkan kapan saja dengan *${p}apkcancel*.\n` +
  `4. Setelah selesai, APK dikirim otomatis ke chat ini.\n\n` +
  `*Perintah*\n` +
  `- ${p}apkbuild [debug|release] [module] : mulai build dari ZIP\n` +
  `- ${p}apkinfo : status build dan kesiapan server. ${p}apkinfo log untuk log terakhir\n` +
  `- ${p}apkcancel : hentikan build yang sedang berjalan atau mengantri\n` +
  `- ${p}apkhelp : bantuan ini\n\n` +
  `*Syarat ZIP*\n` +
  `- Native Android / React Native / Capacitor / Cordova / Unity: sertakan project Android Gradle lengkap.\n` +
  `- Flutter: sertakan pubspec.yaml dan folder android/.\n` +
  `- Expo managed: ekspor/generate folder android terlebih dahulu; ZIP tanpa project Android tidak dapat dibuild langsung.\n` +
  `- Sertakan gradlew dan folder gradle/wrapper agar versi Gradle sesuai. Tanpa itu dipakai Gradle server.\n` +
  `- Maksimal ${mb(CFG.maxZipBytes)} MB, build maksimal ${(CFG.timeoutMs / 60000).toFixed(0)} menit.\n\n` +
  `*Catatan*\n` +
  `- Fitur ini khusus Owner dan Premium, karena build script Gradle menjalankan kode dari ZIP.\n` +
  `- Satu build per pengguna. Build lain mengantri (maksimal ${CFG.concurrent} berjalan bersamaan).\n` +
  `- APK ditandatangani dengan kunci milik bot. Untuk rilis ke Play Store, tanda tangani ulang dengan kunci milikmu.`;

export default {
  name: 'apk',
  command: ['apkbuild', 'apkinfo', 'apkcancel', 'apkhelp'],
  category: 'dev',
  description: 'ZIP project Android menjadi APK',
  execute: async ({ sock, m, command, args, content, prefix, isOwner, user, senderNumber }: any) => {
    const jid = m.key.remoteJid;

    if (command === 'apkhelp') return reply(sock, m, HELP_TEXT(prefix));

    if (!isOwner && !user?.isPremium) {
      return reply(sock, m, `Fitur APK Builder khusus Owner dan Premium, karena build Gradle menjalankan kode dari ZIP. Ketik ${prefix}apkhelp untuk detail.`);
    }

    if (command === 'apkcancel') {
      const job = getJob(senderNumber);
      if (!isActive(job)) return reply(sock, m, 'Tidak ada build yang sedang berjalan atau mengantri.');
      cancel(senderNumber);
      return reply(sock, m, 'Permintaan batal diterima, tetapi build yang sudah dikirim ke GitHub Actions mungkin tetap berjalan hingga selesai.');
    }

    if (command === 'apkinfo') {
      if ((args[0] || '').toLowerCase() === 'log') {
        const f = lastLog(senderNumber);
        if (!f) return reply(sock, m, 'Belum ada log build.');
        const tail = fs.readFileSync(f, 'utf8').slice(-150000);
        return sock.sendMessage(jid, { document: Buffer.from(tail, 'utf8'), mimetype: 'text/plain', fileName: 'apk-build.log', caption: 'Log build terakhir (bagian akhir).' }, { quoted: m });
      }
      const ts = { java: 'GitHub-hosted runner', sdk: 'GitHub Actions', buildTools: 'runner-managed', gradle: 'runner-managed', isolation: 'isolated GitHub runner', ok: !!(process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY), missing: ['GITHUB_TOKEN / GITHUB_REPOSITORY'].filter(() => !(process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY)) };
      const job = getJob(senderNumber);
      const lines = [`*APK BUILDER INFO*`, LINE];
      if (job) {
        lines.push(`Build   : ${job.zipName} (${job.variant})`);
        lines.push(`Status  : ${STAGE_LABEL[job.stage]}${isActive(job) ? ` | ${fmtDuration(Date.now() - job.startedAt)}` : ''}`);
        if (job.detail && isActive(job)) lines.push(`Detail  : ${job.detail}`);
        if (job.project) {
          const p = job.project;
          lines.push(`Project : ${p.appName} (${p.applicationId || 'id tidak terbaca'})`);
          lines.push(`SDK     : compile ${p.compileSdk || '?'} | min ${p.minSdk || '?'} | target ${p.targetSdk || '?'}`);
          lines.push(`Gradle  : ${p.gradleVersion || 'server'}${p.agp ? ` | AGP ${p.agp}` : ''} | ${p.kotlinDsl ? 'Kotlin DSL' : 'Groovy'}`);
          lines.push(`Framework: ${p.framework}` ,
          `Module  : ${p.module || 'root'}${p.modules.length > 1 ? ` (tersedia: ${p.modules.join(', ')})` : ''}`);
        }
        if (job.apks.length) lines.push(`Hasil   : ${job.apks.map(a => `${a.name} (${size(a.size)})`).join(', ')}`);
        if (job.error) lines.push(`Error   : ${job.error.message}`);
      } else {
        lines.push(`Build   : belum ada. Kirim ZIP dengan ${prefix}apkbuild.`);
      }
      lines.push(LINE, `*Server*`,
        `Runner  : ${ts.java || 'tidak ada'}`,
        `SDK     : ${ts.sdk ? `otomatis (${ts.buildTools || '?'})` : 'tidak ada'}`,
        `Gradle  : ${ts.gradle || 'wrapper project / runner'}`,
        `Build   : ${ts.isolation}`,
        `Antrian : ${activeCount()} berjalan, ${queuedCount()} menunggu`,
        LINE,
        ts.ok ? 'GitHub Actions siap menerima build APK.' : `Belum siap, kurang: ${ts.missing.join(', ')}.`);
      return reply(sock, m, lines.join('\n'));
    }

    // ---- apkbuild
    const existing = getJob(senderNumber);
    if (isActive(existing)) {
      return reply(sock, m, `Kamu masih punya build berjalan (${STAGE_LABEL[existing!.stage]}). Tunggu selesai atau batalkan dengan ${prefix}apkcancel.`);
    }
    if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) {
      return reply(sock, m, `*GITHUB ACTIONS BELUM DIATUR*\n${LINE}\nTambahkan GITHUB_TOKEN dan GITHUB_REPOSITORY di Variables Railway. Lihat file GITHUB-ACTIONS-APK.md untuk langkah setup.`);
    }

    const opts = args.map((a: string) => a.toLowerCase());
    const variant: 'debug' | 'release' = opts.includes('release') ? 'release' : 'debug';
    const wantModule = args.find((a: string) => !['debug', 'release'].includes(a.toLowerCase()));

    const got = await getZip(sock, m, content);
    if (got === 'none') {
      return reply(sock, m, `Kirim file ZIP project Android dengan caption *${prefix}apkbuild*, atau reply ZIP-nya dengan ${prefix}apkbuild. Bantuan: ${prefix}apkhelp.`);
    }
    if (typeof got === 'string') return reply(sock, m, got);

    const job = newJob(senderNumber, jid, got.name, got.buffer.length, variant);

    // progress message, edited in place (new message if editing is refused)
    let sent: any = await sock.sendMessage(jid, { text: progressText(job, prefix) }, { quoted: m });
    let lastEdit = 0, pending = false;
    const refresh = async (force = false) => {
      if (!isActive(job) && !force) return;
      const now = Date.now();
      if (!force && now - lastEdit < 7000) {
        if (!pending) { pending = true; setTimeout(() => { pending = false; void refresh(); }, 7000 - (now - lastEdit)).unref(); }
        return;
      }
      const text = progressText(job, prefix);
      lastEdit = now;
      try { await sock.sendMessage(jid, { text, edit: sent.key }); } catch {}
    };
    job.onUpdate = () => { void refresh(); };

    // runs in the background so the bot keeps answering other commands
    void (async () => {
      try {
        const result = await buildOnGitHub(got.buffer, got.name, variant, wantModule, (stage, detail) => {
          if (job.cancelled) return;
          job.stage = stage as any;
          job.detail = detail;
          job.onUpdate?.(job);
        });
        if (job.cancelled) {
          finish(job, false);
          await sock.sendMessage(jid, { text: `*APK BUILD DIBATALKAN*\n${LINE}\nRunner GitHub mungkin tetap menyelesaikan proses di belakang layar, tetapi hasilnya tidak dikirim.` }, { quoted: m });
          return;
        }
        job.apks = result.apks.map((a) => ({ path: '', name: a.name, size: a.buffer.length }));
        job.onUpdate = undefined;

        if (job.stage === 'cancelled') {
          finish(job, false);
          await sock.sendMessage(jid, { text: `*APK BUILD DIBATALKAN*\n${LINE}\nWaktu   : ${fmtDuration((job.finishedAt || Date.now()) - job.startedAt)}\n${LINE}\nKirim ZIP lagi dengan ${prefix}apkbuild untuk mengulang.` }, { quoted: m });
          return;
        }
        if (job.stage === 'failed') {
          const text = failureText(job, prefix);
          finish(job, false);
          await sock.sendMessage(jid, { text }, { quoted: m });
          return;
        }

        for (const apk of result.apks) {
          const caption =
            `*APK SIAP*\n${LINE}\n` +
            `Project : ${got.name}\n` +
            `Varian  : ${job.variant} | ${size(apk.buffer.length)}\n` +
            `Build   : ${fmtDuration(result.durationMs)}\n` +
            `Runner  : GitHub Actions #${result.runId}\n` +
            `${LINE}\nAPK hasil build GitHub Actions. Periksa sumber project sebelum instalasi.`;
          await sock.sendMessage(jid, { document: apk.buffer, mimetype: 'application/vnd.android.package-archive', fileName: apk.name, caption }, { quoted: m });
        }
        finish(job, true);
        await refresh(true);
      } catch (err: any) {
        job.error = job.error || ({ message: `Gagal mengirim APK: ${err?.message || err}`, lines: [] } as any);
        finish(job, false);
        try { await sock.sendMessage(jid, { text: `*APK BUILD GAGAL*\n${LINE}\n${err?.message || err}\n${LINE}\nCek tab Actions pada repository GitHub untuk log detail.` }, { quoted: m }); } catch {}
      }
    })();
  },
};
