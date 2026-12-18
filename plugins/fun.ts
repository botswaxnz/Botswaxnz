import { reply } from '../lib/util.ts';

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const truths = [
  'Apa rahasia terbesar yang belum pernah kamu ceritakan ke siapa pun?',
  'Siapa orang yang paling kamu benci tapi tetap kamu baikin?',
  'Pernahkah kamu naksir teman sendiri? Siapa?',
  'Apa hal paling memalukan yang pernah kamu alami?',
  'Kebohongan terbesar apa yang pernah kamu katakan?',
];
const dares = [
  'Kirim voice note bernyanyi lagu balonku ada lima ke grup ini.',
  'Chat mantanmu sekarang bilang "aku kangen".',
  'Kirim foto sticker random ke grup.',
  'Ganti foto profil dengan foto lucu selama 1 jam.',
  'Kirim pesan "aku sayang kamu" ke kontak ke-5 di daftar chatmu.',
];
const OPT: Record<string, string> = { batu: '🪨', gunting: '✂️', kertas: '📄' };
const BEATS: Record<string, string> = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' };

export default {
  name: 'fun',
  command: ['tod', 'truth', 'dare', 'slot', 'suit'],
  category: 'fun',
  description: 'Permainan seru',
  execute: async ({ sock, m, command, args, prefix }: any) => {
    if (command === 'truth') return reply(sock, m, `❓ *TRUTH*\n\n${pick(truths)}`);
    if (command === 'dare') return reply(sock, m, `🔥 *DARE*\n\n${pick(dares)}`);
    if (command === 'tod') {
      return reply(sock, m, pick([`❓ *TRUTH*\n\n${pick(truths)}`, `🔥 *DARE*\n\n${pick(dares)}`]));
    }
    if (command === 'slot') {
      const fruits = ['🍒', '🍋', '🔔', '⭐', '💎'];
      const [a, b, c] = [pick(fruits), pick(fruits), pick(fruits)];
      const win = a === b && b === c;
      return reply(sock, m, `🎰 *SLOT MACHINE*\n\n[ ${a} | ${b} | ${c} ]\n\n${win ? '🎉 JACKPOT! Kamu menang!' : '❌ Coba lagi!'}`);
    }
    if (command === 'suit') {
      const me = (args[0] || '').toLowerCase();
      if (!OPT[me]) return reply(sock, m, `⚠️ Format: *${prefix}suit <batu|gunting|kertas>*`);
      const bot = pick(Object.keys(OPT));
      const result = me === bot ? '🤝 Seri!' : BEATS[me] === bot ? '🎉 Kamu menang!' : '😜 Aku menang!';
      return reply(sock, m, `*SUIT*\n\nKamu : ${OPT[me]} ${me}\nBot  : ${OPT[bot]} ${bot}\n\n${result}`);
    }
  },
};
