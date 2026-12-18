import { GoogleGenAI } from '@google/genai';

export default {
  name: 'ai',
  command: ['ai', 'ask', 'gemini', 'gpt'],
  category: 'ai',
  description: 'Bertanya kepada AI Gemini',
  execute: async ({ sock, m, args, prefix, command }: any) => {
    const prompt = args.join(' ');
    if (!prompt) {
      await sock.sendMessage(m.key.remoteJid!, { text: `⚠️ Masukkan pertanyaan!\nContoh: *${prefix}${command} Siapa presiden Indonesia pertama?*` }, { quoted: m });
      return;
    }

    try {
      // Use Google GenAI SDK if GEMINI_API_KEY is available or process.env.GEMINI_API_KEY
      const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
      if (!apiKey) {
        await sock.sendMessage(m.key.remoteJid!, { text: '❌ API Key Gemini belum dikonfigurasi di environment server!' }, { quoted: m });
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const replyText = response.text || 'Maaf, saya tidak dapat memproses jawaban saat ini.';
      await sock.sendMessage(m.key.remoteJid!, { text: `🤖 *Gemini AI*\n\n${replyText}` }, { quoted: m });
    } catch (err: any) {
      await sock.sendMessage(m.key.remoteJid!, { text: `❌ Terjadi kesalahan AI: ${err.message}` }, { quoted: m });
    }
  }
};
