export default {
  name: 'menu',
  command: ['menu', 'help', 'start'],
  category: 'main',
  description: 'Menampilkan daftar menu bot RYEENZYXNZ',
  execute: async ({ sock, m, pushName, prefix, config, plugins }: any) => {
    let text = `🤖 *${config.BOT_NAME} WhatsApp Bot* 🤖\n`;
    text += `Halo *${pushName || 'User'}*, berikut adalah daftar menu bot yang tersedia:\n\n`;

    const categories: Record<string, any[]> = {};
    for (const p of plugins) {
      if (!categories[p.category]) categories[p.category] = [];
      categories[p.category].push(p);
    }

    for (const [cat, cmds] of Object.entries(categories)) {
      text += `📂 *${cat.toUpperCase()}*\n`;
      for (const cmd of cmds) {
        text += `  ◦ ${prefix}${cmd.command[0]} - ${cmd.description}\n`;
      }
      text += `\n`;
    }

    text += `⚡ Powered by RYEENZYXNZ & Baileys`;
    await sock.sendMessage(m.key.remoteJid!, { text }, { quoted: m });
  }
};
