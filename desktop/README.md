# Aplikasi Desktop Windows (.exe) — CBT SMK Al-Hidayah

Folder ini berisi pembungkus aplikasi desktop (**Electron**) yang langsung memuat aplikasi web resmi di:
`https://cbt.cmsc.workers.dev`

## Keunggulan
- **Otomatis Ikut Update:** Setiap ada pembaruan kode yang di-deploy ke Cloudflare (`cbt.cmsc.workers.dev`), semua komputer siswa yang sudah menginstal `.exe` otomatis langsung mendapatkan versi terbaru saat aplikasi dibuka.
- **Kunci Layar Penuh Ketat (Kiosk Mode):** Saat mode **Layar Full (Terkunci)** aktif di pengaturan admin, tombol `Esc`, `F11`, `F12`, `Alt+F4`, klik tutup jendela, dan shortcut browser diblokir langsung di level aplikasi desktop. Layar hanya bisa dibuka sementara dengan kombinasi **Ctrl + N + H**.

## Cara Membuat File `.exe`

### Opsi 1: Otomatis via GitHub Actions (Tanpa perlu komputer Windows)
1. Push repositori ini ke GitHub.
2. Buka tab **Actions** di repositori GitHub Anda.
3. Pilih workflow **Build Windows EXE** lalu klik **Run workflow**.
4. Setelah selesai (~2 menit), unduh file `CBT-Windows-EXE` pada bagian **Artifacts** (berisi installer `Setup.exe` dan versi `Portable.exe`).

### Opsi 2: Build langsung di komputer Windows
Pastikan Node.js (v20+) sudah terpasang di Windows, lalu jalankan di Command Prompt / PowerShell:
```bash
cd desktop
npm install
npm run dist
```
Hasil file `.exe` (Installer & Portable) akan tersedia di folder `desktop/release/`.
