export default {
  name: 'fun',
  command: ['tod', 'truth', 'dare', 'slot', 'suit'],
  category: 'fun',
  description: 'Permainan seru & truth or dare',
  execute: async ({ sock, m, command }: any) => {
    if (command === 'truth') {
      const truths = [
        'Apa rahasia terbesar yang belum pernah kamu ceritakan ke siapa pun?',
        'Siapa orang yang paling kamu benci tapi tetap kamu baikin?',
        'Pernahkah kamu naksir teman sendiri? Siapa?'
      ];
      const q = truths[Math.floor(Math.random() * truths.length)];
      await sock.sendMessage(m.key.remoteJid!, { text: `❓ *TRUTH*\n\n${q}` }, { quoted: m });
    } else if (command === 'dare') {
      const dares = [
        'Kirim voice note bernyanyi lagu balonku ada lima ke grup ini.',
        'Chat mantanmu sekarang bilang "aku kangen".',
        'Kirim foto sticker random ke grup.'
      ];
      const d = dares[Math.floor(Math.random() * dares.length)];
      await sock.sendMessage(m.key.remoteJid!, { text: `🔥 *DARE*\n\n${d}` }, { quoted: m });
    } else if (command === 'slot') {
      const fruits = ['🍒', '🍋', '🔔', '⭐', '💎'];
      const r1 = fruits[Math.floor(Math.random() * fruits.length)];
      const r2 = fruits[Math.floor(Math.random() * fruits.length)];
      const r3 = fruits[Math.floor(Math.random() * fruits.length)];
      const win = r1 === r2 && r2 === r3;
      const text = `🎰 *SLOT MACHINE*\n\n[ ${r1} | ${r2} | ${r3} ]\n\n${win ? '🎉 JACKPOT! Kamu Menang!' : '❌ Coba lagi!'}`;
      await sock.sendMessage(m.key.remoteJid!, { text }, { quoted: m });
    }
  }
};
