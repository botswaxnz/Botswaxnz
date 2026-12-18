import { reply } from '../lib/util.ts';

const isTikTok = (u: string) => /(^|\.)tiktok\.com\//i.test(u.replace(/^https?:\/\//, ''));

export default {
  name: 'downloader',
  command: ['tiktok', 'tt', 'dl'],
  category: 'downloader',
  description: 'Download video TikTok (tanpa watermark)',
  execute: async ({ sock, m, args, prefix, command }: any) => {
    const url = args[0];
    if (!url || !/^https?:\/\//i.test(url)) {
      return reply(sock, m, `⚠️ Masukkan URL TikTok yang valid!\nContoh: *${prefix}${command} https://vt.tiktok.com/xxxx*`);
    }
    if (!isTikTok(url)) {
      return reply(sock, m, '❌ Saat ini hanya link TikTok yang didukung.');
    }

    await reply(sock, m, '⏳ Sedang memproses video...');
    try {
      const res = await fetch('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent(url), {
        signal: AbortSignal.timeout(20000),
      });
      const json: any = await res.json();
      const play = json?.data?.hdplay || json?.data?.play;
      if (!play) throw new Error(json?.msg || 'Video tidak ditemukan');
      const base = play.startsWith('http') ? play : 'https://www.tikwm.com' + play;
      await sock.sendMessage(
        m.key.remoteJid,
        { video: { url: base }, caption: `🎵 ${json.data.title || 'TikTok'}\n👤 @${json.data.author?.unique_id || '-'}` },
        { quoted: m }
      );
    } catch (err: any) {
      await reply(sock, m, `❌ Gagal mengunduh: ${err.message}`);
    }
  },
};
