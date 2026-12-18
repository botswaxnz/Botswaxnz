import { downloadMediaMessage, normalizeMessageContent } from '@whiskeysockets/baileys';
import sharp from 'sharp';
import { reply } from '../lib/util.ts';

export default {
  name: 'sticker',
  command: ['s', 'sticker', 'stiker'],
  category: 'tools',
  description: 'Buat stiker dari gambar',
  execute: async ({ sock, m, prefix, command, content }: any) => {
    const ctx = content?.extendedTextMessage?.contextInfo || content?.imageMessage?.contextInfo;
    let target: any = null;
    if (content?.imageMessage) {
      target = m;
    } else if (ctx?.quotedMessage) {
      const quoted: any = normalizeMessageContent(ctx.quotedMessage);
      if (quoted?.imageMessage) {
        target = { key: { remoteJid: m.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage };
      } else if (quoted?.videoMessage) {
        return reply(sock, m, '⚠️ Stiker video belum didukung. Gunakan gambar.');
      }
    }
    if (!target) {
      return reply(sock, m, `⚠️ Kirim gambar dengan caption *${prefix}${command}*, atau reply gambar dengan *${prefix}${command}*.`);
    }

    const buffer = (await downloadMediaMessage(target, 'buffer', {})) as Buffer;
    const webp = await sharp(buffer)
      .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 80 })
      .toBuffer();
    await sock.sendMessage(m.key.remoteJid, { sticker: webp }, { quoted: m });
  },
};
