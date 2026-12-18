const TITLES: Record<string, string> = {
  main: '🏠 UTAMA',
  ai: '🤖 AI',
  downloader: '📥 DOWNLOADER',
  tools: '🛠️ TOOLS',
  dev: '🧑‍💻 DEVELOPER',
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
  description: 'Menu bot',
  execute: async ({ sock, m, pushName, prefix, config, plugins, isOwner, user, args }: any) => {
    const jid = m.key.remoteJid;
    const botName = config.BOT_NAME || 'RYEENZYXNZ';

    const categories: Record<string, any[]> = {};
    for (const p of plugins) {
      if (p.category === 'owner' && !isOwner) continue;
      (categories[p.category] ||= []).push(p);
    }
    const cats = Object.keys(categories).sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });

    const section = (cat: string) => {
      let t = `╭─「 ${TITLES[cat] || cat.toUpperCase()} 」\n`;
      for (const p of categories[cat]) for (const c of p.command) t += `│ ◦ ${prefix}${c}\n`;
      return t + `╰────────────`;
    };

    const want = (args[0] || '').toLowerCase();
    if (want === 'all') {
      return sock.sendMessage(jid, { text: cats.map(section).join('\n\n') }, { quoted: m });
    }
    if (want && categories[want]) {
      const hint = want === 'dev' ? `\n\n_Ketik perintahnya tanpa argumen untuk melihat cara pakai._` : '';
      return sock.sendMessage(jid, { text: section(want) + hint + `\n\n_Kembali: ${prefix}menu_` }, { quoted: m });
    }

    const uptime = Math.floor(process.uptime());
    const up = `${Math.floor(uptime / 3600)}j ${Math.floor((uptime % 3600) / 60)}m`;
    const body =
      `Halo, *${pushName || 'User'}*!\n` +
      `Status: ${isOwner ? 'Owner' : user?.isPremium ? 'Premium' : 'Free'}  |  Aktif: ${up}\n\n` +
      `Pilih kategori di bawah.`;

    try {
      await sock.sendMessage(
        jid,
        {
          replyButtons: {
            body,
            footer: `${botName} • prefix ${prefix}`,
            buttons: cats.slice(0, 10).map(cat => ({ id: `${prefix}menu ${cat}`, text: TITLES[cat] || cat })),
          },
        },
        { quoted: m }
      );
    } catch {
      // Clients/accounts that can't render buttons get a compact text index instead
      const text = `*${botName}*\n\n${body}\n\n` + cats.map(c => `• ${prefix}menu ${c}  ${TITLES[c] || ''}`).join('\n') + `\n• ${prefix}menu all  (semua)`;
      await sock.sendMessage(jid, { text }, { quoted: m });
    }
  },
};
