import { HELP, ACCESS_LABEL, CATEGORY_INFO, fill } from '../lib/help.ts';

const TITLES: Record<string, string> = {
  main: 'UTAMA',
  ai: 'AI',
  downloader: 'DOWNLOADER',
  tools: 'TOOLS',
  dev: 'DEVELOPER',
  fun: 'FUN',
  economy: 'EKONOMI',
  group: 'GRUP',
  owner: 'OWNER',
};
const ORDER = Object.keys(TITLES);

export default {
  name: 'menu',
  command: ['menu', 'help'],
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

    const LINE = '------------------------------';
    const section = (cat: string) => {
      const entries = HELP[cat] || [];
      let t = `*${TITLES[cat] || cat.toUpperCase()}*\n${CATEGORY_INFO[cat] || ''}\n${LINE}\n`;
      if (entries.length) {
        for (const e of entries) {
          t += `\n*${prefix}${e.cmd}*\n`;
          t += `Cara pakai : ${fill(e.usage, prefix)}\n`;
          t += `Fungsi     : ${fill(e.desc, prefix)}\n`;
          if (e.access) t += `Akses      : ${ACCESS_LABEL[e.access]}\n`;
        }
      } else {
        for (const p of categories[cat]) t += `- ${p.command.map((c: string) => prefix + c).join(', ')} : ${p.description}\n`;
      }
      return t.trimEnd();
    };
    const total = cats.reduce((n, c) => n + (HELP[c]?.length || categories[c].length), 0);

    const want = (args[0] || '').toLowerCase();
    if (want === 'all') {
      return sock.sendMessage(jid, { text: `*${botName} - SEMUA PERINTAH*\n${LINE}\n\n` + cats.map(section).join(`\n\n${LINE}\n\n`) }, { quoted: m });
    }
    if (want && categories[want]) {
      const hint = `\n\nTips: ketik perintahnya tanpa argumen untuk melihat contoh pemakaian.`;
      return sock.sendMessage(jid, { text: section(want) + hint + `\n\n_Kembali: ${prefix}menu_` }, { quoted: m });
    }

    const uptime = Math.floor(process.uptime());
    const up = `${Math.floor(uptime / 3600)}j ${Math.floor((uptime % 3600) / 60)}m`;
    const body =
      `*${botName} - MENU UTAMA*\n` +
      `${LINE}\n` +
      `Halo, *${pushName || 'User'}*. Berikut ringkasan akunmu dan bot.\n\n` +
      `Status   : ${isOwner ? 'Owner' : user?.isPremium ? 'Premium' : 'Free'}\n` +
      `Saldo    : Rp ${Math.floor(user?.balance || 0).toLocaleString('id-ID')}\n` +
      `Prefix   : ${prefix}\n` +
      `Aktif    : ${up}\n` +
      `Kategori : ${cats.length}\n` +
      `Fitur    : ${total} perintah\n` +
      `${LINE}\n\n` +
      `Pilih salah satu kategori pada tombol di bawah untuk melihat daftar perintah beserta cara pakainya. ` +
      `Ketik ${prefix}menu all untuk menampilkan semuanya sekaligus.`;

    try {
      await sock.sendMessage(
        jid,
        {
          replyButtons: {
            body,
            footer: `${botName} | prefix ${prefix}`,
            buttons: cats.slice(0, 10).map(cat => ({ id: `${prefix}menu ${cat}`, text: TITLES[cat] || cat })),
          },
        },
        { quoted: m }
      );
    } catch {
      // Clients/accounts that can't render buttons get a compact text index instead
      const text = `*${botName}*\n\n${body}\n\n` + cats.map(c => `- ${prefix}menu ${c}  (${TITLES[c] || c})`).join('\n') + `\n- ${prefix}menu all  (semua)`;
      await sock.sendMessage(jid, { text }, { quoted: m });
    }
  },
};
