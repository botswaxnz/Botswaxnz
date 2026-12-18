export default {
  name: 'runtime',
  command: ['runtime', 'uptime', 'active'],
  category: 'main',
  description: 'Melihat durasi aktif bot',
  execute: async ({ sock, m }: any) => {
    const uptime = process.uptime();
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = Math.floor(uptime % 60);

    const text = `⏱️ *Bot Runtime*\nBot telah aktif selama:\n*${hours} jam ${minutes} menit ${seconds} detik*`;
    await sock.sendMessage(m.key.remoteJid!, { text }, { quoted: m });
  }
};
