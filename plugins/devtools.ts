import crypto from 'crypto';
import dns from 'dns/promises';
import { reply, getInput } from '../lib/util.ts';

export default {
  name: 'devtools',
  command: ['base64', 'unbase64', 'hash', 'uuid', 'pass', 'json', 'urlenc', 'urldec', 'timestamp', 'dns'],
  category: 'dev',
  description: 'Alat developer',
  execute: async ({ sock, m, command, args, text, content, prefix }: any) => {
    const input = async () => (await getInput(sock, m, content, text))?.buffer.toString('utf8') ?? '';

    if (command === 'uuid') return reply(sock, m, crypto.randomUUID());

    if (command === 'pass') {
      const n = Math.min(Math.max(parseInt(args[0], 10) || 16, 8), 64);
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
      let out = '';
      for (const b of crypto.randomBytes(n)) out += chars[b % chars.length];
      return reply(sock, m, `🔑 ${out}`);
    }

    if (command === 'timestamp') {
      const a = args[0];
      if (!a) return reply(sock, m, `🕒 Sekarang: ${Math.floor(Date.now() / 1000)}\n${new Date().toISOString()}`);
      const asNum = Number(a);
      const d = Number.isFinite(asNum) ? new Date(asNum > 1e12 ? asNum : asNum * 1000) : new Date(text);
      if (isNaN(d.getTime())) return reply(sock, m, `⚠️ Contoh: *${prefix}timestamp 1700000000* atau *${prefix}timestamp 2026-01-01*`);
      return reply(sock, m, `🕒 ${d.toISOString()}\nUnix: ${Math.floor(d.getTime() / 1000)}`);
    }

    if (command === 'dns') {
      const host = (args[0] || '').replace(/^https?:\/\//, '').split('/')[0];
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) return reply(sock, m, `⚠️ Contoh: *${prefix}dns example.com*`);
      try {
        const [a, mx, txt] = await Promise.all([
          dns.resolve4(host).catch(() => []),
          dns.resolveMx(host).catch(() => []),
          dns.resolveTxt(host).catch(() => []),
        ]);
        return reply(sock, m, `🌐 *${host}*\n\nA: ${a.join(', ') || '-'}\nMX: ${mx.map(x => x.exchange).join(', ') || '-'}\nTXT: ${txt.map(t => t.join('')).join(' | ').slice(0, 500) || '-'}`);
      } catch (e: any) {
        return reply(sock, m, `❌ ${e.message}`);
      }
    }

    const data = await input();
    if (!data) return reply(sock, m, `⚠️ Tulis teks setelah perintah atau reply pesan.\nContoh: *${prefix}${command} halo*`);

    if (command === 'base64') return reply(sock, m, Buffer.from(data).toString('base64'));
    if (command === 'unbase64') {
      if (!/^[A-Za-z0-9+/=_-\s]+$/.test(data)) return reply(sock, m, '❌ Bukan base64 yang valid.');
      return reply(sock, m, Buffer.from(data.trim(), 'base64').toString('utf8'));
    }
    if (command === 'urlenc') return reply(sock, m, encodeURIComponent(data));
    if (command === 'urldec') {
      try { return reply(sock, m, decodeURIComponent(data)); } catch { return reply(sock, m, '❌ Format URL-encoded tidak valid.'); }
    }
    if (command === 'json') {
      try { return reply(sock, m, '```' + JSON.stringify(JSON.parse(data), null, 2).slice(0, 3800) + '```'); }
      catch (e: any) { return reply(sock, m, `❌ JSON tidak valid: ${e.message}`); }
    }
    if (command === 'hash') {
      const out = ['md5', 'sha1', 'sha256', 'sha512'].map(a => `${a}: ${crypto.createHash(a).update(data).digest('hex')}`);
      return reply(sock, m, out.join('\n'));
    }
  },
};
