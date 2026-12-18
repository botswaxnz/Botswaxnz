export default {
  name: 'sticker',
  command: ['s', 'sticker', 'stiker'],
  category: 'tools',
  description: 'Membuat stiker dari gambar (kirim gambar dengan caption .s)',
  execute: async ({ sock, m, prefix, command }: any) => {
    await sock.sendMessage(m.key.remoteJid!, { text: `⚠️ Kirim atau reply gambar dengan caption *${prefix}${command}* untuk membuat stiker!` }, { quoted: m });
  }
};
