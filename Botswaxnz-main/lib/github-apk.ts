import AdmZip from 'adm-zip';
import crypto from 'crypto';

const API = 'https://api.github.com';
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export type GitHubBuildResult = { apks: { name: string; buffer: Buffer }[]; runId: number; durationMs: number };

function config() {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repository = process.env.GITHUB_REPOSITORY?.trim();
  if (!token || !repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new Error('GitHub Actions belum dikonfigurasi. Isi GITHUB_TOKEN dan GITHUB_REPOSITORY di Railway.');
  }
  return { token, repository };
}

async function request(url: string, init: RequestInit = {}) {
  const { token } = config();
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 1200);
    throw new Error(`GitHub API ${response.status}: ${body || response.statusText}`);
  }
  return response;
}

/** Explains which workflow step failed, with the ::error:: message printed by the detection scripts. */
async function describeFailure(base: string, run: any): Promise<string> {
  const headline = `Build GitHub Actions ${run.conclusion || 'gagal'}.`;
  try {
    const jobsData: any = await (await request(`${base}/actions/runs/${run.id}/jobs`)).json();
    const jobs: any[] = jobsData.jobs || [];
    const job = jobs.find(j => j.conclusion === 'failure') || jobs[0];
    const step = (job?.steps || []).find((s: any) => s.conclusion === 'failure');
    const notes: string[] = [];
    if (job?.id) {
      try {
        const annotations: any[] = (await (await request(`${base}/check-runs/${job.id}/annotations`)).json()) as any[];
        for (const a of annotations || []) {
          if (a.annotation_level === 'failure' && a.message && !/^Process completed with exit code/i.test(a.message)) {
            notes.push(String(a.message).slice(0, 300));
          }
        }
      } catch {}
    }
    const parts = [headline];
    if (step?.name) parts.push(`Gagal di langkah: ${step.name}.`);
    if (notes.length) parts.push(notes.slice(0, 3).join(' | '));
    parts.push('Log lengkap ada di tab Actions.');
    return parts.join(' ');
  } catch {
    return `${headline} Buka tab Actions untuk melihat log lengkap.`;
  }
}

/** Uploads the user's ZIP as a short-lived private release asset, dispatches Actions, and retrieves its APK artifact. */
export async function buildOnGitHub(
  zip: Buffer,
  zipName: string,
  variant: 'debug' | 'release',
  moduleName: string | undefined,
  onStage: (stage: string, detail: string) => void,
): Promise<GitHubBuildResult> {
  const started = Date.now();
  const { repository } = config();
  const tag = `botswaxnz-apk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const base = `${API}/repos/${repository}`;
  let releaseId: number | undefined;
  try {
    onStage('extract', `mengunggah ${zipName} ke GitHub`);
    const release = await request(`${base}/releases`, {
      method: 'POST', body: JSON.stringify({ tag_name: tag, name: tag, draft: true, prerelease: true }),
    });
    const rel: any = await release.json();
    releaseId = rel.id;
    const assetName = `${tag}.zip`;
    const uploadUrl = `https://uploads.github.com/repos/${repository}/releases/${releaseId}/assets?name=${encodeURIComponent(assetName)}`;
    await request(uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/zip' },
      body: new Uint8Array(zip),
    });

    onStage('detect', 'memulai workflow GitHub Actions');
    const dispatchedAt = new Date(Date.now() - 5000).toISOString();
    await request(`${base}/actions/workflows/build-apk.yml/dispatches`, {
      method: 'POST',
      body: JSON.stringify({ ref: rel.target_commitish || 'main', inputs: { asset_id: String((await (await request(`${base}/releases/${releaseId}/assets`)).json() as any[]).find(a => a.name === assetName)?.id || ''), variant, module: moduleName || 'app', job_id: tag } }),
    });

    onStage('build', 'menunggu runner GitHub Actions');
    let run: any;
    const deadline = Date.now() + 45 * 60 * 1000;
    while (Date.now() < deadline) {
      const response = await request(`${base}/actions/workflows/build-apk.yml/runs?event=workflow_dispatch&per_page=20`);
      const data: any = await response.json();
      run = (data.workflow_runs || []).find((r: any) => r.display_title === `BOTSWAXNZ ${tag}` && r.created_at >= dispatchedAt);
      if (run) break;
      await sleep(5000);
    }
    if (!run) throw new Error('Workflow GitHub tidak muncul setelah 45 menit. Periksa Actions dan izin token.');

    while (Date.now() < deadline) {
      const response = await request(`${base}/actions/runs/${run.id}`);
      run = await response.json();
      onStage('build', `GitHub Actions: ${run.status}${run.conclusion ? ` (${run.conclusion})` : ''}`);
      if (run.status === 'completed') break;
      await sleep(8000);
    }
    if (run.status !== 'completed') throw new Error('Build GitHub Actions melewati batas waktu 45 menit.');
    if (run.conclusion !== 'success') throw new Error(await describeFailure(base, run));

    onStage('sign', 'mengambil APK dari artifact');
    const artifactsResponse = await request(`${base}/actions/runs/${run.id}/artifacts`);
    const artifacts: any = await artifactsResponse.json();
    const artifact = (artifacts.artifacts || []).find((a: any) => a.name === `botswaxnz-${variant}-apk` && !a.expired);
    if (!artifact) throw new Error('Build sukses tetapi artifact APK tidak ditemukan.');
    const download = await request(`${base}/actions/artifacts/${artifact.id}/zip`, { headers: { Accept: 'application/vnd.github+json' } });
    const artifactZip = new AdmZip(Buffer.from(await download.arrayBuffer()));
    const apks = artifactZip.getEntries().filter(e => !e.isDirectory && e.entryName.toLowerCase().endsWith('.apk'))
      .map(e => ({ name: e.entryName.split('/').pop() || 'app.apk', buffer: e.getData() }));
    if (!apks.length) throw new Error('Artifact tidak berisi file APK.');
    onStage('send', `${apks.length} APK siap dikirim`);
    return { apks, runId: run.id, durationMs: Date.now() - started };
  } finally {
    if (releaseId) {
      try { await request(`${base}/releases/${releaseId}`, { method: 'DELETE' }); } catch {}
      try { await request(`${base}/git/refs/tags/${encodeURIComponent(tag)}`, { method: 'DELETE' }); } catch {}
    }
  }
}
