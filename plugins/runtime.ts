import { reply } from '../lib/util.ts';

export default {
  name: 'runtime',
  command: ['runtime', 'uptime', 'active'],
  category: 'main',
  description: 'Durasi aktif bot',
  execute: async ({ sock, m }: any) => {
    const t = Math.floor(process.uptime());
    const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), mi = Math.floor((t % 3600) / 60), s = t % 60;
    const since = new Date(Date.now() - t * 1000).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    return reply(
      sock, m,
      `*RUNTIME BOT*\n------------------------------\n` +
      `Aktif selama : ${d} hari ${h} jam ${mi} menit ${s} detik\n` +
      `Menyala sejak: ${since} WIB\n` +
      `------------------------------\n` +
      `Waktu ini dihitung sejak proses bot terakhir dimulai, misalnya setelah deploy atau restart.`
    );
  },
};
