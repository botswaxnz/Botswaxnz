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
      `Nama     : ${pushName || 'User'}\n` +
      `Status   : ${status}\n` +
      `Saldo    : Rp ${Math.floor(user?.balance || 0).toLocaleString('id-ID')}\n` +
      `Prefix   : ${prefix}\n` +
      `Aktif    : ${up}\n` +
      `${LINE}\n\n` +
      `*Mulai dari sini*\n` +
      `- Tekan MENU untuk melihat semua kategori perintah.\n` +
      `- Tekan DEVELOPER untuk alat GitHub, Lua, dan utilitas.\n` +
      `- Kirim gambar dengan caption ${prefix}s untuk membuat stiker.\n` +
      `- Tempel link TikTok setelah ${prefix}tiktok untuk mengunduh video.\n` +
      `- Klaim hadiah harian dengan ${prefix}daily.`;
    const buttons = [
      { id: `${prefix}menu`, text: 'MENU' },
      { id: `${prefix}menu dev`, text: 'DEVELOPER' },
    ];
    const media = getPanelMedia();

    // 1) buttons with the custom thumbnail as header, 2) buttons only, 3) plain text
    const attempts: any[] = [];
    if (media) {
      attempts.push({
        replyButtons: {
          body,
          footer: 'RYEEENZYXNZ',
          header: media.type === 'video' ? { video: media.buffer } : { image: media.buffer },
          buttons,
        },
      });
    }
    attempts.push({ replyButtons: { body, footer: 'RYEEENZYXNZ', buttons } });
    for (const content of attempts) {
      try {
        await sock.sendMessage(jid, content, { quoted: m });
        return;
      } catch {}
    }
    await sock.sendMessage(jid, { text: `${body}\n\nMENU      : ${prefix}menu\nDEVELOPER : ${prefix}menu dev` }, { quoted: m });
  },
};
