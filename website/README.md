# MontorHub — situs katalog aplikasi

Situs statis untuk menampung APK yang dibuat di proyek ini. Satu halaman katalog, satu halaman detail per aplikasi (dengan unduhan, QR, riwayat versi, izin), plus panduan instal dan halaman tentang.

Dibangun tanpa framework: HTML + CSS + sedikit JavaScript, dirakit oleh `build.mjs` dari dua file data.

## Menjalankan

```bash
cd website
npm install
npm run build     # hasil di website/dist
npm run serve     # http://localhost:8080
```

`serve` juga menyajikan APK proyek di `/download/montorcheck.apk` untuk pratinjau offline.

## Menambah aplikasi

1. Taruh ikon (512×512) dan tangkapan layar di `assets/`.
2. Tambahkan satu objek ke `data/apps.json`:

```json
{
  "id": "servislog",
  "name": "ServisLog",
  "tagline": "Buku catatan bengkel.",
  "description": "Penjelasan panjang…",
  "category": "Catatan",
  "status": "available",
  "version": "1.0",
  "build": 1,
  "updated": "2026-11-19",
  "sizeBytes": 4200000,
  "minAndroid": "7.0 (API 24)",
  "targetAndroid": "16 (API 36)",
  "packageId": "id.servislog.app",
  "sha256": "…",
  "apkUrl": "https://…/ServisLog.apk",
  "icon": "assets/servislog.png",
  "note": "Dipakai sendiri tiap hari.",          // opsional, tampil miring di daftar
  "screenshots": [{ "src": "assets/servislog-1.webp", "alt": "…", "caption": "Dashboard" }],
  "features": [{ "title": "…", "desc": "…" }],
  "permissions": [{ "name": "…", "why": "…", "required": false }],
  "changelog": [{ "version": "1.0", "date": "19 Nov 2026", "notes": ["…"] }]
}
```

3. `npm run build`. Kartu katalog, halaman detail, dan QR dibuat otomatis.

`status: "soon"` dipakai untuk slot "segera hadir" — kartunya tidak punya halaman detail dan tombolnya nonaktif.

## Ganti merek

`data/site.json`: nama, tagline, tahun footer, tanggal pembaruan (`updated`), dan catatan bertanggal di beranda (`log`).

## Struktur

```
website/
├── build.mjs          # generator statis
├── serve.mjs          # server pratinjau + APK
├── data/
│   ├── site.json      # identitas situs
│   └── apps.json      # katalog aplikasi
├── src/
│   ├── styles.css     # tema kertas, satu kolom baca
│   └── app.js         # tombol salin hash
├── assets/            # ikon, tangkapan layar, sumber QR
└── dist/              # hasil build (tidak di-commit)
```

## Publikasi

`dist/` bisa diunggah apa adanya ke hosting statis mana pun: Netlify, Vercel, Cloudflare Pages, GitHub Pages, atau server sendiri. Tidak ada backend dan tidak ada variabel lingkungan.

Sebelum publikasi:

- ganti `apkUrl` di `data/apps.json` ke URL permanen (saat ini memakai tautan file host sementara),
- isi `email` di `data/site.json` bila ingin bagian kontak muncul,
- pastikan `assets/qr-<id>.png` menunjuk ke URL yang sama (dibuat ulang saat build).
