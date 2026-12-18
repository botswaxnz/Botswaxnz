export const reply = (sock: any, m: any, text: string, extra: any = {}) =>
  sock.sendMessage(m.key.remoteJid, { text, ...extra }, { quoted: m });

export const num = (jid: string) => String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');

/** Does a group participant correspond to this jid / number? (handles lid + phone-number ids) */
export function sameUser(p: any, jid: string) {
  const n = num(jid);
  return [p.id, p.lid, p.phoneNumber, p.jid].some((x: string) => x && num(x) === n);
}

export async function groupInfo(sock: any, m: any, senderJid: string) {
  const meta = await sock.groupMetadata(m.key.remoteJid);
  const isAdmin = (jid: string) => meta.participants.some((p: any) => sameUser(p, jid) && p.admin);
  const botIds = [sock.user?.id, sock.user?.lid].filter(Boolean) as string[];
  return {
    meta,
    senderIsAdmin: isAdmin(senderJid),
    botIsAdmin: botIds.some(isAdmin),
  };
}

/** Targets from mentions, a replied-to message, or a number argument. */
export function targets(m: any, content: any, args: string[]): string[] {
  const ctx = content?.extendedTextMessage?.contextInfo || content?.imageMessage?.contextInfo || {};
  const list: string[] = [...(ctx.mentionedJid || [])];
  if (!list.length && ctx.participant) list.push(ctx.participant);
  if (!list.length) {
    const n = (args[0] || '').replace(/[^0-9]/g, '');
    if (n.length >= 8) list.push(n + '@s.whatsapp.net');
  }
  return list;
}
