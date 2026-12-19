# BOTSWAXNZ: build APK otomatis lewat GitHub Actions

Setelah konfigurasi satu kali, pengguna cukup mengirim ZIP project ke WhatsApp dengan caption `.apkbuild` (atau `.apkbuild release`). Bot mengunggah ZIP sebagai draft release sementara di repository GitHub, memulai workflow, menunggu hasil build, mengambil artifact APK, lalu mengirim APK kembali ke chat WhatsApp. Kompilasi tidak berjalan di RAM Railway.

## Setup satu kali

1. Buat repository GitHub khusus untuk workflow ini (private disarankan), lalu push seluruh source BOTSWAXNZ ke repository tersebut.
2. Pastikan file `.github/workflows/build-apk.yml` ada di branch default repository.
3. Buat GitHub Personal Access Token (fine-grained) yang hanya diberi akses ke repository ini, dengan **Contents: Read and write** dan **Actions: Read and write**. Simpan token secara rahasia.
4. Di Railway → service bot → Variables, tambahkan:
   - `GITHUB_REPOSITORY` = `username/nama-repository`
   - `GITHUB_TOKEN` = token fine-grained tadi
5. Redeploy Railway.
6. Tes dengan mengirim ZIP Android/Flutter ke WhatsApp dan caption `.apkbuild`.

## Jenis project

Workflow mendeteksi Flutter (`pubspec.yaml` dan `android/app`) atau project Android Gradle (module app). Project harus menyertakan Gradle Wrapper untuk build Gradle. Expo managed tanpa folder Android yang sudah digenerate belum didukung. Build release memakai konfigurasi signing yang disediakan project; build debug biasanya dapat langsung diinstal.

## Batasan dan keamanan

- GitHub Actions memiliki kuota/limit sesuai akun dan repository; penggunaan gratis tidak tak terbatas.
- ZIP dikirim sebagai draft release asset sementara dan release/tag dihapus setelah job selesai.
- Batasi akses perintah `.apkbuild` ke owner/premium. Build menjalankan skrip dari project yang diunggah; hanya build ZIP dari sumber tepercaya.
- `GITHUB_TOKEN` jangan pernah dikirim melalui WhatsApp atau ditaruh di source code. Simpan hanya di Railway Variables.
- GitHub Actions harus diaktifkan pada repository dan token harus punya akses ke repository yang benar.
