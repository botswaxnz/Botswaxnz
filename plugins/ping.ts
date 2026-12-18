export default {
  name: 'ping',
  command: ['ping', 'speed'],
  category: 'main',
  description: 'Mengecek kecepatan respon bot',
  execute: async ({ sock, m }: any) => {
    const start = Date.now();
    const sent = await sock.sendMessage(m.key.remoteJid, { text: 'Pong!' }, { quoted: m });
    const latency = Date.now() - start;
    const mem = process.memoryUsage();
    const mb = (n: number) => (n / 1024 / 1024).toFixed(0);
    const text =
      `*STATUS BOT*\n` +
      `------------------------------\n` +
      `Respon    : ${latency} ms\n` +
      `Memori    : ${mb(mem.rss)} MB dipakai\n` +
      `Heap      : ${mb(mem.heapUsed)} / ${mb(mem.heapTotal)} MB\n` +
      `Node.js   : ${process.version}\n` +
      `Platform  : ${process.platform}\n` +
      `------------------------------\n` +
      `Respon di bawah 500 ms berarti bot berjalan normal.`;
    await sock.sendMessage(m.key.remoteJid, { text }, { quoted: sent });
  },
};
