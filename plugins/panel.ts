export default {
  name: 'panel',
  command: ['start', 'panel'],
  category: 'main',
  description: 'Panel utama bot',
  execute: async ({ sock, m, pushName, prefix, config, isOwner, user }: any) => {
    const jid = m.key.remoteJid;
    const botName = config.BOT_NAME || 'RYEENZYXNZ';
    const status = isOwner ? 'Owner' : user?.isPremium ? 'Premium' : 'Free';
    const uptime = Math.floor(process.uptime());
    const up = `${Math.floor(uptime / 3600)} jam ${Math.floor((uptime % 3600) / 60)} menit`;

    const body =
      `*${botName}*\n` +
      `Bot WhatsApp multi-fungsi: AI, downloader, stiker, ekonomi, manajemen grup, dan alat developer ` +
      `(push GitHub, upload Lua + loadstring, base64, hash, JSON, DNS).\n\n` +
      `Halo ${pushName || 'User'}\n` +
      `Status : ${status}\n` +
      `Prefix : ${prefix}\n` +
      `Aktif  : ${up}\n\n` +
      `Pilih salah satu tombol di bawah.`;

    try {
      await sock.sendMessage(
        jid,
        {
          replyButtons: {
            body,
            footer: `${botName}`,
            buttons: [
              { id: `${prefix}menu`, text: 'MENU' },
              { id: `${prefix}menu dev`, text: 'DEVELOPER' },
            ],
          },
        },
        { quoted: m }
      );
    } catch {
      await sock.sendMessage(
        jid,
        { text: `${body}\n\nMENU      : ${prefix}menu\nDEVELOPER : ${prefix}menu dev` },
        { quoted: m }
      );
    }
  },
};
