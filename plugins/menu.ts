const TITLES: Record<string, string> = {
  main: '🏠 UTAMA',
  ai: '🤖 AI',
  downloader: '📥 DOWNLOADER',
  tools: '🛠️ TOOLS',
  fun: '🎮 FUN',
  economy: '💰 EKONOMI',
  group: '👥 GRUP',
  owner: '👑 OWNER',
};
const ORDER = Object.keys(TITLES);

export default {
  name: 'menu',
  command: ['menu', 'help', 'start'],
  category: 'main',
  description: 'Menampilkan daftar menu',
  execute: async ({ sock, m, pushName, prefix, config, plugins, isOwner, user }: any) => {
    const botName = config.BOT_NAME || 'RYEENZYXNZ';
    const uptime = Math.floor(process.uptime());
    const up = `${Math.floor(uptime / 3600)}j ${Math.floor((uptime % 3600) / 60)}m`;

    const categories: Record<string, any[]> = {};
    for (const p of plugins) {
      if (p.category === 'owner' && !isOwner) continue;
      (categories[p.category] ||= []).push(p);
    }
    const cats = Object.keys(categories).sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });

    let text = `╭─「 *${botName}* 」\n`;
    text += `│ Halo, *${pushName || 'User'}*!\n`;
    text += `│ Status : ${isOwner ? 'Owner' : user?.isPremium ? 'Premium' : 'Free'}\n`;
    text += `│ Prefix : ${prefix}\n`;
    text += `│ Aktif  : ${up}\n`;
    text += `╰────────────\n`;

    for (const cat of cats) {
      text += `\n╭─「 ${TITLES[cat] || cat.toUpperCase()} 」\n`;
      for (const p of categories[cat]) {
        for (const c of p.command) text += `│ ◦ ${prefix}${c}\n`;
      }
      text += `╰────────────\n`;
    }
    text += `\n_Ketik ${prefix}<perintah> tanpa argumen untuk melihat cara pakai._`;
    await sock.sendMessage(m.key.remoteJid, { text }, { quoted: m });
  },
};
