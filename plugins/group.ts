import { reply, groupInfo, targets } from '../lib/util.ts';

const ADMIN_CMDS = ['hidetag', 'kick', 'add', 'promote', 'demote', 'open', 'close', 'linkgc'];

export default {
  name: 'group',
  command: ['tagall', 'hidetag', 'kick', 'add', 'promote', 'demote', 'open', 'close', 'linkgc'],
  category: 'group',
  description: 'Manajemen grup',
  execute: async ({ sock, m, args, command, isGroup, isOwner, senderJid, content, prefix }: any) => {
    if (!isGroup) return reply(sock, m, '❌ Perintah ini hanya bisa dipakai di dalam grup!');
    const jid = m.key.remoteJid;
    const { meta, senderIsAdmin, botIsAdmin } = await groupInfo(sock, m, senderJid);

    if (!senderIsAdmin && !isOwner) return reply(sock, m, '❌ Perintah ini khusus admin grup!');
    const needsBotAdmin = ['kick', 'add', 'promote', 'demote', 'open', 'close'].includes(command);
    if (needsBotAdmin && !botIsAdmin) return reply(sock, m, '❌ Jadikan bot sebagai admin grup dulu.');
    void ADMIN_CMDS;

    const everyone = meta.participants.map((p: any) => p.id);

    if (command === 'tagall') {
      let text = `📢 *TAG ALL* (${meta.subject})\n\nPesan: ${args.join(' ') || '-'}\n\n`;
      for (const id of everyone) text += `@${id.split('@')[0]}\n`;
      return reply(sock, m, text, { mentions: everyone });
    }
    if (command === 'hidetag') {
      return sock.sendMessage(jid, { text: args.join(' ') || '​', mentions: everyone }, { quoted: m });
    }
    if (command === 'open' || command === 'close') {
      await sock.groupSettingUpdate(jid, command === 'open' ? 'not_announcement' : 'announcement');
      return reply(sock, m, command === 'open' ? '🔓 Grup dibuka. Semua anggota bisa mengirim pesan.' : '🔒 Grup ditutup. Hanya admin yang bisa mengirim pesan.');
    }
    if (command === 'linkgc') {
      if (!botIsAdmin) return reply(sock, m, '❌ Jadikan bot sebagai admin grup dulu.');
      const code = await sock.groupInviteCode(jid);
      return reply(sock, m, `🔗 https://chat.whatsapp.com/${code}`);
    }

    // kick / add / promote / demote need a target
    const list = targets(m, content, args);
    if (!list.length) return reply(sock, m, `⚠️ Tag, reply, atau tulis nomor.\nContoh: *${prefix}${command} 628123456789*`);
    const action = { kick: 'remove', add: 'add', promote: 'promote', demote: 'demote' }[command as string] as any;
    const results: any[] = await sock.groupParticipantsUpdate(jid, list, action);
    const failed = results.filter((r: any) => r.status && String(r.status) !== '200');
    if (failed.length) return reply(sock, m, `⚠️ ${failed.length} dari ${list.length} gagal diproses (status ${failed.map((f: any) => f.status).join(', ')}).`);
    return reply(sock, m, `✅ ${command} berhasil untuk ${list.length} anggota.`);
  },
};
