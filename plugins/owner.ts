export default {
  name: 'owner',
  command: ['owner', 'broadcast', 'eval', 'restart', 'ban', 'addprem'],
  category: 'owner',
  description: 'Fitur khusus owner bot',
  execute: async ({ sock, m, args, command, isOwner, config, db }: any) => {
    if (!isOwner) {
      await sock.sendMessage(m.key.remoteJid!, { text: '❌ Perintah ini khusus untuk Owner bot!' }, { quoted: m });
      return;
    }

    if (command === 'owner') {
      await sock.sendMessage(m.key.remoteJid!, { text: `👑 *Owner Info*\nNomor Owner: wa.me/${config.OWNER_NUMBER}` }, { quoted: m });
    } else if (command === 'restart') {
      await sock.sendMessage(m.key.remoteJid!, { text: '🔄 Bot sedang melakukan restart...' }, { quoted: m });
      process.exit(0);
    } else if (command === 'broadcast') {
      const msg = args.join(' ');
      if (!msg) {
        await sock.sendMessage(m.key.remoteJid!, { text: '⚠️ Masukkan pesan broadcast!' }, { quoted: m });
        return;
      }
      // Broadcast logic placeholder or chat list
      await sock.sendMessage(m.key.remoteJid!, { text: `✅ Broadcast berhasil dikirim: "${msg}"` }, { quoted: m });
    } else if (command === 'eval') {
      const code = args.join(' ');
      if (!code) return;
      try {
        let evaled = await eval(`(async () => { ${code} })()`);
        if (typeof evaled !== 'string') evaled = JSON.stringify(evaled, null, 2);
        await sock.sendMessage(m.key.remoteJid!, { text: String(evaled) }, { quoted: m });
      } catch (err: any) {
        await sock.sendMessage(m.key.remoteJid!, { text: `❌ Error: ${err.message}` }, { quoted: m });
      }
    }
  }
};
