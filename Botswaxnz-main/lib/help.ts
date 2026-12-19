export interface CmdHelp { cmd: string; usage: string; desc: string; access?: 'owner' | 'premium' | 'admin' | 'grup' }

/** Per-command help shown in the category menus. `{p}` is replaced by the prefix. */
export const HELP: Record<string, CmdHelp[]> = {
  main: [
    { cmd: 'start', usage: '{p}start', desc: 'Panel utama dengan deskripsi bot dan tombol cepat.' },
    { cmd: 'menu', usage: '{p}menu [kategori|all]', desc: 'Daftar kategori, atau isi satu kategori.' },
    { cmd: 'ping', usage: '{p}ping', desc: 'Cek kecepatan respon dan kondisi server.' },
    { cmd: 'runtime', usage: '{p}runtime', desc: 'Berapa lama bot sudah aktif.' },
  ],
  ai: [
    { cmd: 'ai', usage: '{p}ai <pertanyaan>', desc: 'Tanya Gemini apa saja. Alias: ask, gemini, gpt.' },
  ],
  downloader: [
    { cmd: 'tiktok', usage: '{p}tiktok <link>', desc: 'Unduh video TikTok tanpa watermark. Alias: tt, dl.' },
  ],
  tools: [
    { cmd: 'sticker', usage: 'Kirim gambar + caption {p}s', desc: 'Ubah gambar jadi stiker. Bisa juga reply gambar dengan {p}s. Alias: sticker, stiker.' },
  ],
  dev: [
    { cmd: 'ghpush', usage: '{p}ghpush user/repo[@branch] path/file [pesan]', desc: 'Push file yang dikirim, di-reply, atau teks kode ke GitHub.', access: 'owner' },
    { cmd: 'ghrepos', usage: '{p}ghrepos', desc: 'Daftar 20 repo terbaru.', access: 'owner' },
    { cmd: 'ghcreate', usage: '{p}ghcreate <nama> [private]', desc: 'Buat repo baru dengan README awal.', access: 'owner' },
    { cmd: 'lua', usage: 'Kirim file .lua + caption {p}lua', desc: 'Simpan script dan dapatkan link plus loadstring siap pakai. Alias: loadstring.', access: 'premium' },
    { cmd: 'lualist', usage: '{p}lualist', desc: 'Daftar script Lua yang tersimpan.', access: 'premium' },
    { cmd: 'luadel', usage: '{p}luadel <id>', desc: 'Hapus script Lua berdasarkan ID.', access: 'premium' },
    { cmd: 'apkbuild', usage: 'Kirim ZIP + caption {p}apkbuild [debug|release] [module]', desc: 'Bangun project Android dari ZIP menjadi APK bertanda tangan dan kirim otomatis.', access: 'premium' },
    { cmd: 'apkinfo', usage: '{p}apkinfo [log]', desc: 'Status build, detail project, dan kesiapan Java, SDK, Gradle di server.', access: 'premium' },
    { cmd: 'apkcancel', usage: '{p}apkcancel', desc: 'Batalkan build yang berjalan atau mengantri.', access: 'premium' },
    { cmd: 'apkhelp', usage: '{p}apkhelp', desc: 'Panduan lengkap APK Builder.' },
    { cmd: 'base64', usage: '{p}base64 <teks>', desc: 'Encode teks ke Base64. Lawannya: {p}unbase64.' },
    { cmd: 'hash', usage: '{p}hash <teks>', desc: 'Hitung MD5, SHA1, SHA256, dan SHA512.' },
    { cmd: 'json', usage: '{p}json <json>', desc: 'Validasi dan rapikan JSON.' },
    { cmd: 'urlenc', usage: '{p}urlenc <teks>', desc: 'URL-encode teks. Lawannya: {p}urldec.' },
    { cmd: 'uuid', usage: '{p}uuid', desc: 'Buat UUID v4 acak.' },
    { cmd: 'pass', usage: '{p}pass [panjang]', desc: 'Buat password acak 8 sampai 64 karakter.' },
    { cmd: 'timestamp', usage: '{p}timestamp [unix|tanggal]', desc: 'Konversi waktu Unix dan ISO.' },
    { cmd: 'dns', usage: '{p}dns <domain>', desc: 'Cek record A, MX, dan TXT sebuah domain.' },
  ],
  fun: [
    { cmd: 'tod', usage: '{p}tod', desc: 'Truth atau dare acak. Atau pilih langsung: {p}truth, {p}dare.' },
    { cmd: 'slot', usage: '{p}slot', desc: 'Mesin slot, tiga simbol sama berarti jackpot.' },
    { cmd: 'suit', usage: '{p}suit <batu|gunting|kertas>', desc: 'Suit melawan bot.' },
  ],
  economy: [
    { cmd: 'balance', usage: '{p}balance', desc: 'Lihat saldo, limit, dan status akun. Alias: atm.' },
    { cmd: 'daily', usage: '{p}daily', desc: 'Klaim hadiah harian (Rp 500 dan 20 limit) setiap 24 jam.' },
    { cmd: 'transfer', usage: '{p}transfer <nomor|@tag> <jumlah>', desc: 'Kirim saldo ke pengguna lain.' },
  ],
  group: [
    { cmd: 'tagall', usage: '{p}tagall [pesan]', desc: 'Mention semua anggota grup.', access: 'admin' },
    { cmd: 'hidetag', usage: '{p}hidetag <pesan>', desc: 'Kirim pesan yang me-mention semua anggota tanpa terlihat.', access: 'admin' },
    { cmd: 'kick', usage: '{p}kick <@tag|nomor>', desc: 'Keluarkan anggota dari grup.', access: 'admin' },
    { cmd: 'add', usage: '{p}add <nomor>', desc: 'Tambahkan anggota ke grup.', access: 'admin' },
    { cmd: 'promote', usage: '{p}promote <@tag|nomor>', desc: 'Jadikan admin. Lawannya: {p}demote.', access: 'admin' },
    { cmd: 'open', usage: '{p}open', desc: 'Buka grup untuk semua anggota. Lawannya: {p}close.', access: 'admin' },
    { cmd: 'linkgc', usage: '{p}linkgc', desc: 'Ambil link undangan grup.', access: 'admin' },
  ],
  owner: [
    { cmd: 'owner', usage: '{p}owner', desc: 'Tampilkan kontak owner.' },
    { cmd: 'ban', usage: '{p}ban <@tag|nomor>', desc: 'Blokir pengguna dari bot. Lawannya: {p}unban.', access: 'owner' },
    { cmd: 'addprem', usage: '{p}addprem <@tag|nomor>', desc: 'Jadikan premium. Lawannya: {p}delprem.', access: 'owner' },
    { cmd: 'broadcast', usage: '{p}broadcast <pesan>', desc: 'Kirim pesan ke semua grup dan pengguna.', access: 'owner' },
    { cmd: 'eval', usage: '{p}eval <kode js>', desc: 'Jalankan kode JavaScript di server.', access: 'owner' },
    { cmd: 'restart', usage: '{p}restart', desc: 'Restart proses bot.', access: 'owner' },
  ],
};

export const ACCESS_LABEL: Record<string, string> = {
  owner: 'Owner',
  premium: 'Owner / Premium',
  admin: 'Admin grup',
  grup: 'Hanya grup',
};

export const CATEGORY_INFO: Record<string, string> = {
  main: 'Perintah dasar untuk mengenal dan memantau bot.',
  ai: 'Asisten AI untuk menjawab pertanyaan dan membantu menulis.',
  downloader: 'Unduh media dari link langsung ke WhatsApp.',
  tools: 'Alat bantu media seperti pembuat stiker.',
  dev: 'Alat untuk developer: GitHub, Lua loadstring, APK Builder, dan utilitas teks.',
  fun: 'Permainan ringan untuk seru-seruan di chat atau grup.',
  economy: 'Sistem saldo, hadiah harian, dan transfer antar pengguna.',
  group: 'Manajemen grup. Bot perlu menjadi admin untuk sebagian besar perintah.',
  owner: 'Kontrol penuh bot. Hanya tampil untuk owner.',
};

export const fill = (s: string, prefix: string) => s.replace(/\{p\}/g, prefix);
