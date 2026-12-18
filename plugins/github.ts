import { reply, getInput } from '../lib/util.ts';

const API = 'https://api.github.com';

async function gh(path: string, init: any = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN belum diatur di server.');
  const res = await fetch(API + path, {
    ...init,
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ryeenzyxnz-bot',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `GitHub error ${res.status}`);
  return data;
}

export default {
  name: 'github',
  command: ['ghpush', 'ghrepos', 'ghcreate'],
  category: 'dev',
  description: 'Push file ke GitHub, daftar repo, buat repo',
  execute: async ({ sock, m, command, args, text, content, prefix, isOwner }: any) => {
    if (!isOwner) return reply(sock, m, '❌ Fitur GitHub khusus Owner.');
    try {
      if (command === 'ghrepos') {
        const repos = await gh('/user/repos?per_page=20&sort=pushed');
        const lines = repos.map((r: any) => `• ${r.full_name}${r.private ? ' 🔒' : ''}`);
        return reply(sock, m, `📦 *Repo terbaru*\n\n${lines.join('\n') || '-'}`);
      }

      if (command === 'ghcreate') {
        const name = args[0];
        if (!name || !/^[\w.-]+$/.test(name)) return reply(sock, m, `⚠️ Contoh: *${prefix}ghcreate nama-repo [private]*`);
        const repo = await gh('/user/repos', {
          method: 'POST',
          body: JSON.stringify({ name, private: args[1] === 'private', auto_init: true }),
        });
        return reply(sock, m, `✅ Repo dibuat: ${repo.html_url}`);
      }

      // ghpush owner/repo[@branch] path/file.ext [pesan commit]
      const target = args[0];
      const filePath = args[1];
      const match = target?.match(/^([\w.-]+\/[\w.-]+)(?:@(.+))?$/);
      if (!match || !filePath) {
        return reply(sock, m, `⚠️ Cara pakai:\n*${prefix}ghpush owner/repo[@branch] path/file.lua [pesan commit]*\n\nKirim file dengan caption itu, atau reply file / pesan kode.`);
      }
      const [, repo, branch] = match;
      const cleanPath = filePath.replace(/^\/+/, '');
      if (cleanPath.includes('..')) return reply(sock, m, '❌ Path tidak valid.');
      const message = args.slice(2).join(' ') || `Update ${cleanPath} via bot`;

      // text after the path is the commit message, so only files / replied text are the payload
      const input = await getInput(sock, m, content, '');
      if (!input) return reply(sock, m, '⚠️ Kirim file dengan caption perintah ini, atau reply file / pesan kode.');
      if (input.buffer.length > 5 * 1024 * 1024) return reply(sock, m, '❌ File terlalu besar (maks 5 MB).');

      const q = branch ? `?ref=${encodeURIComponent(branch)}` : '';
      let sha: string | undefined;
      try {
        sha = (await gh(`/repos/${repo}/contents/${cleanPath.split('/').map(encodeURIComponent).join('/')}${q}`)).sha;
      } catch (e: any) {
        if (!/not found/i.test(e.message)) throw e;
      }
      const res = await gh(`/repos/${repo}/contents/${cleanPath.split('/').map(encodeURIComponent).join('/')}`, {
        method: 'PUT',
        body: JSON.stringify({ message, content: input.buffer.toString('base64'), ...(branch ? { branch } : {}), ...(sha ? { sha } : {}) }),
      });
      return reply(sock, m, `✅ ${sha ? 'Diperbarui' : 'Dibuat'}: ${res.content?.html_url}\nCommit: ${res.commit?.html_url}`);
    } catch (err: any) {
      return reply(sock, m, `❌ ${String(err.message).slice(0, 300)}`);
    }
  },
};
