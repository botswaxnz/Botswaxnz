import { GoogleGenAI } from '@google/genai';
import { reply } from '../lib/util.ts';

export default {
  name: 'ai',
  command: ['ai', 'ask', 'gemini', 'gpt'],
  category: 'ai',
  description: 'Tanya AI Gemini',
  execute: async ({ sock, m, args, prefix, command }: any) => {
    const prompt = args.join(' ');
    if (!prompt) {
      return reply(sock, m, `⚠️ Masukkan pertanyaan!\nContoh: *${prefix}${command} Siapa presiden Indonesia pertama?*`);
    }
    const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
    if (!apiKey) return reply(sock, m, '❌ AI_API_KEY belum dikonfigurasi di server.');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt });
      const text = (response.text || 'Maaf, saya tidak dapat memproses jawaban saat ini.').slice(0, 3800);
      return reply(sock, m, `🤖 *Gemini AI*\n\n${text}`);
    } catch (err: any) {
      return reply(sock, m, `❌ Terjadi kesalahan AI: ${String(err.message).slice(0, 200)}`);
    }
  },
};
