import { reply } from '../lib/util.ts';

export default {
  name: 'runtime',
  command: ['runtime', 'uptime', 'active'],
  category: 'main',
  description: 'Durasi aktif bot',
  execute: async ({ sock, m }: any) => {
    const t = Math.floor(process.uptime());
    const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), mi = Math.floor((t % 3600) / 60), s = t % 60;
    return reply(sock, m, `⏱️ *Bot Runtime*\n\nAktif selama: *${d} hari ${h} jam ${mi} menit ${s} detik*`);
  },
};
