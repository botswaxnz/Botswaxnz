export default {
  name: 'ping',
  command: ['ping', 'speed'],
  category: 'main',
  description: 'Mengecek kecepatan respon bot',
  execute: async ({ sock, m }: any) => {
    const start = Date.now();
    const sent = await sock.sendMessage(m.key.remoteJid!, { text: 'Pong! 🏓' }, { quoted: m });
    const latency = Date.now() - start;
    await sock.sendMessage(m.key.remoteJid!, { text: `Speed: *${latency}ms* ⚡` }, { quoted: sent });
  }
};
