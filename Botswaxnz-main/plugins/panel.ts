import { getPanelMedia } from '../lib/panel.ts';

const LINE = '------------------------------';

const DESCRIPTION =
  `*RYEEENZYXNZ BOT*\n` +
  `${LINE}\n` +
  `A multifunctional WhatsApp bot designed to simplify your digital activities with fast, practical, and reliable features.\n\n` +
  `Features include GitHub Push, Lua Upload & Loadstring Generator, Sticker Maker, TikTok Downloader, and YouTube Downloader.\n\n` +
  `Developed and maintained by RYEEENZYXNZ.`;

export default {
  name: 'panel',
  command: ['start', 'panel'],
  category: 'main',
  description: 'Panel utama bot',
  execute: async ({ sock, m, pushName, prefix, isOwner, user }: any) => {
    const jid = m.key.remoteJid;
    const status = isOwner ? 'Owner' : user?.isPremium ? 'Premium' : 'Free';
    const uptime = Math.floor(process.uptime());
    const up = `${Math.floor(uptime / 3600)} jam ${Math.floor((uptime % 3600) / 60)} menit`;
    const body =
      `${DESCRIPTION}\n\n` +
      `${LINE}\n` +
      `*Info Akun*\n` +
      `Pengguna : ${pushName || 'User'} (${status})\n` +
      `Saldo    : Rp ${Math.floor(user?.balance || 0).toLocaleString('id-ID')}\n` +
      `Prefix   : ${prefix}  |  Aktif: ${up}\n` +
      `${LINE}\n` +
      `*Mulai dari sini*\n` +
      `- Gambar + caption ${prefix}s jadi stiker, ${prefix}tiktok <link> untuk unduh video, ${prefix}daily untuk hadiah harian.`;
    const media = getPanelMedia();
    const caption = `${body}\n\n*Perintah cepat*\n- ${prefix}menu : semua kategori\n- ${prefix}menu dev : alat developer`;

    // Custom thumbnail (image, or GIF-style looping video) with the panel as caption; plain text otherwise
    if (media) {
      try {
        await sock.sendMessage(
          jid,
          media.type === 'video'
            ? { video: media.buffer, caption, gifPlayback: true }
            : { image: media.buffer, caption },
          { quoted: m }
        );
        return;
      } catch {}
    }
    await sock.sendMessage(jid, { text: caption }, { quoted: m });
  },
};
