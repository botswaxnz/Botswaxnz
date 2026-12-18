import { store, rupiah, normalizePhone } from '../lib/store.ts';
import { reply, targets } from '../lib/util.ts';

const DAY = 24 * 60 * 60 * 1000;

export default {
  name: 'economy',
  command: ['balance', 'atm', 'daily', 'transfer'],
  category: 'economy',
  description: 'Saldo, daily reward, transfer',
  execute: async ({ sock, m, command, pushName, user, args, prefix, content, senderNumber }: any) => {
    if (command === 'balance' || command === 'atm') {
      return reply(sock, m, `💳 *SALDO AKUN*\n\nNama   : ${pushName}\nSaldo  : ${rupiah(user.balance)}\nLimit  : ${user.limit}\nStatus : ${user.isPremium ? 'Premium' : 'Free'}`);
    }

    if (command === 'daily') {
      const wait = user.lastDaily + DAY - Date.now();
      if (wait > 0) {
        const h = Math.floor(wait / 3600000), min = Math.floor((wait % 3600000) / 60000);
        return reply(sock, m, `⏳ Daily sudah diambil. Coba lagi dalam *${h} jam ${min} menit*.`);
      }
      store.update(senderNumber, { balance: user.balance + 500, limit: user.limit + 20, lastDaily: Date.now() });
      return reply(sock, m, `🎁 *DAILY REWARD*\n\nKamu mendapat ${rupiah(500)} dan +20 limit.\nSaldo sekarang: ${rupiah(user.balance)}`);
    }

    if (command === 'transfer') {
      const amount = parseInt(args[args.length - 1], 10);
      const to = targets(m, content, args)[0];
      if (!to || !Number.isInteger(amount) || amount <= 0) {
        return reply(sock, m, `⚠️ Format: *${prefix}transfer <nomor/@tag> <jumlah>*\nContoh: ${prefix}transfer 628123456789 500`);
      }
      const toNum = normalizePhone(to);
      if (toNum === senderNumber) return reply(sock, m, '❌ Tidak bisa transfer ke diri sendiri.');
      if (amount > user.balance) return reply(sock, m, `❌ Saldo tidak cukup. Saldo kamu ${rupiah(user.balance)}.`);
      const target = store.get(toNum);
      store.update(senderNumber, { balance: user.balance - amount });
      store.update(toNum, { balance: target.balance + amount });
      return reply(sock, m, `✅ Transfer ${rupiah(amount)} ke @${toNum} berhasil.\nSisa saldo: ${rupiah(user.balance)}`, { mentions: [toNum + '@s.whatsapp.net'] });
    }
  },
};
