export default {
  name: 'economy',
  command: ['balance', 'atm', 'daily', 'transfer'],
  category: 'economy',
  description: 'Sistem ekonomi, saldo, dan daily reward',
  execute: async ({ sock, m, command, pushName }: any) => {
    if (command === 'balance' || command === 'atm') {
      await sock.sendMessage(m.key.remoteJid!, { text: `💳 *SALDO AKUN*\n\nNama: ${pushName}\nSaldo: Rp 1.000\nLimit: 100/100` }, { quoted: m });
    } else if (command === 'daily') {
      await sock.sendMessage(m.key.remoteJid!, { text: `🎁 *DAILY REWARD*\n\nSelamat! Kamu mendapatkan Rp 500 & +20 Limit.` }, { quoted: m });
    }
  }
};
