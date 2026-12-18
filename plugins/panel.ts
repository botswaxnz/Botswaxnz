import { getPanelMedia } from '../lib/panel.ts';

const DESCRIPTION =
  `*RYEEENZYXNZ BOT*\n\n` +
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
    const body = `${DESCRIPTION}\n\nHalo ${pushName || 'User'} | Status: ${status} | Prefix: ${prefix}`;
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
