import { saveLua, listLua, deleteLua, publicBase } from '../lib/lua.ts';
import { reply, getInput } from '../lib/util.ts';

export default {
  name: 'lua',
  command: ['lua', 'loadstring', 'lualist', 'luadel'],
  category: 'dev',
  description: 'Upload script Lua dan buat loadstring',
  execute: async ({ sock, m, command, text, content, prefix, isOwner, user, senderNumber, args }: any) => {
    if (!isOwner && !user.isPremium) return reply(sock, m, 'Fitur Lua khusus Owner dan Premium.');

    if (command === 'lualist') {
      const list = listLua(isOwner ? undefined : senderNumber);
      if (!list.length) return reply(sock, m, 'Belum ada script. Kirim file .lua dengan caption *' + prefix + 'lua*.');
      const lines = list.slice(-20).map(f => `• ${f.id}  ${f.name} (${(f.size / 1024).toFixed(1)} KB)`);
      return reply(sock, m, `*Script Lua* (${list.length})\n\n${lines.join('\n')}\n\nHapus: *${prefix}luadel <id>*`);
    }

    if (command === 'luadel') {
      if (!args[0]) return reply(sock, m, `Contoh: *${prefix}luadel <id>*`);
      return reply(sock, m, deleteLua(args[0], isOwner ? undefined : senderNumber) ? 'Script dihapus.' : 'Script tidak ditemukan.');
    }

    const input = await getInput(sock, m, content, text);
    if (!input) {
      return reply(sock, m, `Cara pakai:\n• Kirim file .lua dengan caption *${prefix}lua*\n• Reply file .lua atau pesan kode dengan *${prefix}lua*\n• Atau tulis: *${prefix}lua print("halo")*`);
    }
    try {
      const meta = saveLua(input.name || 'script.lua', input.buffer, senderNumber);
      const url = `${publicBase()}/raw/${meta.id}.lua`;
      return reply(
        sock, m,
        `*LUA TERSIMPAN*\n------------------------------\nNama     : ${meta.name}\nUkuran   : ${(meta.size / 1024).toFixed(1)} KB\nID       : ${meta.id}\n------------------------------\n\n*Link raw*\n${url}\n\n*Loadstring*\n\`\`\`loadstring(game:HttpGet("${url}"))()\`\`\`\n\n*Kelola*\nLihat semua : ${prefix}lualist\nHapus       : ${prefix}luadel ${meta.id}\n\nLink bersifat publik. Siapa pun yang memilikinya bisa menjalankan script ini, jadi jangan simpan data rahasia di dalamnya.`
      );
    } catch (err: any) {
      return reply(sock, m, `${err.message}`);
    }
  },
};
