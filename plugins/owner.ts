import { store, normalizePhone } from '../lib/store.ts';
import { reply, targets } from '../lib/util.ts';

export default {
  name: 'owner',
  command: ['owner', 'broadcast', 'eval', 'restart', 'ban', 'unban', 'addprem', 'delprem'],
  category: 'owner',
  description: 'Fitur khusus owner',
  execute: async ({ sock, m, args, command, isOwner, config, content, prefix }: any) => {
    if (command === 'owner') {
      return reply(sock, m, `👑 *Owner Bot*\nwa.me/${normalizePhone(config.OWNER_NUMBER || '')}`);
    }
    if (!isOwner) return reply(sock, m, '❌ Perintah ini khusus untuk Owner bot!');

    if (command === 'restart') {
      await reply(sock, m, '🔄 Bot restart...');
      store.flush();
      // non-zero exit so Railway's ON_FAILURE policy restarts the process
      setTimeout(() => process.exit(1), 500);
      return;
    }

    if (['ban', 'unban', 'addprem', 'delprem'].includes(command)) {
      const to = targets(m, content, args)[0];
      if (!to) return reply(sock, m, `⚠️ Tag, reply, atau tulis nomor.\nContoh: *${prefix}${command} 628123456789*`);
      const n = normalizePhone(to);
      const patch =
        command === 'ban' ? { isBanned: true } :
        command === 'unban' ? { isBanned: false } :
        command === 'addprem' ? { isPremium: true } : { isPremium: false };
      store.update(n, patch);
      const label = { ban: 'dibanned', unban: 'di-unban', addprem: 'menjadi premium', delprem: 'dicabut premiumnya' }[command as string];
      return reply(sock, m, `✅ @${n} ${label}.`, { mentions: [n + '@s.whatsapp.net'] });
    }

    if (command === 'broadcast') {
      const msg = args.join(' ');
      if (!msg) return reply(sock, m, `⚠️ Contoh: *${prefix}broadcast Halo semua*`);
      const groups = Object.keys(await sock.groupFetchAllParticipating());
      const privates = store.all().map(u => u.phone + '@s.whatsapp.net');
      const all = [...new Set([...groups, ...privates])];
      let ok = 0;
      for (const jid of all) {
        try {
          await sock.sendMessage(jid, { text: `📢 *BROADCAST*\n\n${msg}` });
          ok++;
        } catch {}
        await new Promise(r => setTimeout(r, 1500));
      }
      return reply(sock, m, `✅ Broadcast terkirim ke ${ok} dari ${all.length} chat.`);
    }

    if (command === 'eval') {
      const code = args.join(' ');
      if (!code) return reply(sock, m, `⚠️ Contoh: *${prefix}eval return 1+1*`);
      try {
        let out = await eval(`(async () => { ${code} })()`);
        if (typeof out !== 'string') out = JSON.stringify(out, null, 2);
        return reply(sock, m, String(out ?? 'undefined').slice(0, 3800));
      } catch (err: any) {
        return reply(sock, m, `❌ Error: ${err.message}`);
      }
    }
  },
};
