export default {
  name: 'group',
  command: ['tagall', 'hidetag', 'kick', 'add', 'promote', 'demote', 'open', 'close', 'linkgc'],
  category: 'group',
  description: 'Manajemen grup WhatsApp',
  execute: async ({ sock, m, args, command, isGroup }: any) => {
    if (!isGroup) {
      await sock.sendMessage(m.key.remoteJid!, { text: '❌ Perintah ini hanya bisa digunakan di dalam grup!' }, { quoted: m });
      return;
    }

    if (command === 'tagall') {
      const metadata = await sock.groupMetadata(m.key.remoteJid!);
      let text = `📢 *TAG ALL* (${metadata.subject})\n\nPesan: ${args.join(' ') || 'Tanpa pesan'}\n\n`;
      const mentions = [];
      for (const participant of metadata.participants) {
        text += `@${participant.id.split('@')[0]}\n`;
        mentions.push(participant.id);
      }
      await sock.sendMessage(m.key.remoteJid!, { text, mentions }, { quoted: m });
    } else if (command === 'open') {
      await sock.groupSettingUpdate(m.key.remoteJid!, 'not_announcement');
      await sock.sendMessage(m.key.remoteJid!, { text: '🔓 Grup telah dibuka! Semua anggota bisa mengirim pesan.' }, { quoted: m });
    } else if (command === 'close') {
      await sock.groupSettingUpdate(m.key.remoteJid!, 'announcement');
      await sock.sendMessage(m.key.remoteJid!, { text: '🔒 Grup telah ditutup! Hanya admin yang bisa mengirim pesan.' }, { quoted: m });
    }
  }
};
