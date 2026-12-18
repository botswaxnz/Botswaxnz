# RYEENZYXNZ - WhatsApp Bot & Dashboard

**RYEENZYXNZ** adalah bot WhatsApp full fitur berbasis **@whiskeysockets/baileys (Multi-Device)** yang dilengkapi dengan Web Dashboard modern berbasis **React + TypeScript + Tailwind CSS**, **Express**, **Socket.IO**, dan **Prisma ORM**, siap deploy ke **Railway**.

---

## 🚀 Fitur Utama

1. **Web Dashboard Modern**:
   - Halaman login admin dengan proteksi JWT.
   - Halaman Pairing: QR Code real-time (via Socket.IO) & Pairing Code 8 digit.
   - Status koneksi live (connecting, open, closed), nomor terhubung, uptime.
   - Panel log aktivitas real-time.
   - Manajemen bot & pengaturan konfigurasi (nama bot, prefix, owner).

2. **Bot WhatsApp Full Fitur (`/plugins`)**:
   - **Menu Utama**: `.menu`, `.help`, `.ping`, `.runtime`, `.owner`, `.sc`
   - **Grup**: `tagall`, `open`, `close`, dll.
   - **Downloader**: TikTok, IG, YouTube, Spotify, dll.
   - **AI**: Integrasi Gemini AI (`.ai`, `.ask`) dengan memori respons cerdas.
   - **Fun & Games**: Truth or Dare, Slot Machine, dll.
   - **Ekonomi**: Saldo, ATM, Daily Reward.
   - **Owner**: Broadcast, Restart, Eval JavaScript.

---

## 🛠️ Cara Menjalankan Lokal

1. **Clone / Buka Project**:
   Pastikan Node.js 20+ sudah terinstal.

2. **Install Dependensi**:
   ```bash
   npm install
   ```

3. **Konfigurasi Environment**:
   Salin file `/.env.example` menjadi `/.env`:
   ```env
   PORT=3000
   ADMIN_PASSWORD="admin123"
   JWT_SECRET="ryeenzyxnz_secret_key"
   DATABASE_URL="file:./dev.db"
   SESSION_PATH="./session"
   BOT_NAME="RYEENZYXNZ"
   PREFIX="."
   OWNER_NUMBER="6281234567890"
   AI_API_KEY="masukkan_gemini_api_key_disini"
   ```

4. **Jalankan Development Server**:
   ```bash
   npm run dev
   ```
   Buka browser di `http://localhost:3000`. Login menggunakan password admin (`admin123`).

---

## 🚂 Panduan Deploy ke Railway (Langkah demi Langkah)

1. **Push ke GitHub**:
   Upload repository project ini ke akun GitHub Anda.

2. **Buat Project di Railway**:
   - Buka [Railway Dashboard](https://railway.app).
   - Klik **New Project** > **Deploy from GitHub repo** > Pilih repository `RYEENZYXNZ`.

3. **Tambah Database PostgreSQL (Opsional / Plugin)**:
   - Di project Railway, klik **New** > **Database** > **PostgreSQL**.
   - Railway otomatis mengisi `DATABASE_URL`.

4. **Mount Railway Volume (Wajib untuk Sesi Baileys)**:
   - Buat Volume di Railway service Anda, mount ke `/data`.
   - Set environment variable: `SESSION_PATH="/data/session"`. Ini memastikan sesi WhatsApp Anda tidak terhapus saat redeploy.

5. **Set Environment Variables di Railway**:
   - `ADMIN_PASSWORD`: Password login web dashboard.
   - `JWT_SECRET`: Secret key JWT.
   - `OWNER_NUMBER`: Nomor WhatsApp owner (format `628xxx`).
   - `AI_API_KEY`: API Key Gemini / OpenAI.
   - `SESSION_PATH`: `/data/session`.

6. **Deploy**:
   Railway akan otomatis menjalankan `npm run build` dan `npm start`.

---

## 🔌 Cara Menambah Command Baru (Plugin System)

Sistem bot RYEENZYXNZ menggunakan arsitektur modular di folder `/plugins/`. Setiap file merepresentasikan command mandiri.

**Contoh Membuat Plugin Baru (`/plugins/say.ts`)**:
```typescript
export default {
  name: 'say',
  command: ['say', 'echo'],
  category: 'tools',
  description: 'Bot mengulangi teks yang Anda kirim',
  execute: async ({ sock, m, args }) => {
    const text = args.join(' ');
    if (!text) {
      await sock.sendMessage(m.key.remoteJid!, { text: '⚠️ Masukkan teks yang ingin diulang!' }, { quoted: m });
      return;
    }
    await sock.sendMessage(m.key.remoteJid!, { text }, { quoted: m });
  }
};
```
Cukup buat file baru di folder `/plugins/`, dan bot akan otomatis meload-nya saat restart.

---

## ❓ Troubleshooting

- **Sesi Hilang / Logout Loop**: Pastikan `SESSION_PATH` terhubung ke Railway Volume (`/data/session`). Jika terjadi error 401/428, gunakan tombol **Hapus Sesi** di Web Dashboard lalu pairing ulang.
- **Port Error**: Pastikan menggunakan `process.env.PORT` yang disediakan oleh Railway dan bind ke `0.0.0.0`.


### Android ZIP to APK builder

The APK builder container uses JDK 17 and Gradle 8.9 as its fallback installation. When an uploaded Android project includes a Gradle Wrapper older than the minimum required by its detected Android Gradle Plugin, the builder updates `gradle/wrapper/gradle-wrapper.properties` in the extracted temporary copy before building. The uploaded ZIP itself is not modified. Projects with no wrapper use the container Gradle fallback.

Gradle memory is detected from the container cgroup limit. On small containers (including Railway Free around 1 GB), the builder uses a conservative heap, smaller metaspace, one Gradle worker, disabled parallel/configuration-cache execution, and a shared `GRADLE_USER_HOME/gradle.properties` for both Android and Flutter builds. This reduces memory pressure but cannot guarantee that every large project will build within a 1 GB container; large builds may still need an external build runner or more memory.

The builder requires the Android SDK and build-tools installed by the Docker image. Run `.apkinfo` in WhatsApp to inspect builder readiness and the detected memory/build settings.
