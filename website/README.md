# CekSepedah — halaman unduh

Terbit di GitHub Pages: https://mdaffaalaudintrenggale.github.io/cekmotor/

Repo: https://github.com/mdaffaalaudintrenggale/cekmotor. Untuk Vercel, `vercel.json` di akar repo sudah mengarahkan build ke `website/dist`.

Satu halaman statis untuk mengunduh CekSepedah: menu berkas (versi, tanggal, ukuran, SHA-256), langkah pasang, QR unduhan, fitur, FAQ, dan catatan rilis. Tidak ada katalog aplikasi lain dan tidak ada JavaScript.

HTML dirakit oleh `build.mjs` dari dua file data, lalu CSS-nya memakai sistem Hallmark bertema Newsprint (`src/tokens.css`, `src/base.css`, `src/styles.css`).

## Menjalankan

```bash
cd website
npm install
npm run build     # hasil di website/dist
npm run serve     # http://localhost:8080
```

`serve` juga menyajikan APK proyek di `/download/ceksepedah.apk` (dan `/download/montorcheck.apk` untuk versi lama) saat pratinjau offline.

## Merilis versi baru

1. Naikkan `versionCode` dan `versionName` di `android/app/build.gradle`, lalu build dan tanda tangani APK.
2. Unggah APK, catat ukuran dan SHA-256-nya.
3. Perbarui `data/apps.json`:
   - `version`, `build`, `updated`, `sizeBytes`, `sha256`, `apkUrl`
   - tambahkan entri baru di awal `changelog`
4. Tambahkan satu entri bertanggal di `data/site.json` (`log` dan `updated`).
5. `npm run build`.

Kalau ada tangkapan layar baru, taruh di `assets/` dengan nama yang sama seperti di `screenshots`.

## Data

`data/apps.json` memuat satu aplikasi (`id: ceksepedah`) beserta seluruh fakta rilis. `data/site.json` memuat nama situs, tahun, tanggal pembaruan, dan catatan bertanggal.

Hanya fakta yang benar-benar ada di berkas rilis yang boleh masuk halaman: ukuran, hash, versi, izin. Jangan menambah angka, kutipan, atau logo yang tidak diberikan.

## Struktur

```
website/
├── build.mjs          # generator halaman
├── serve.mjs          # server pratinjau + APK
├── data/
│   ├── site.json      # identitas situs dan catatan
│   └── apps.json      # fakta rilis CekSepedah
├── src/
│   ├── tokens.css     # token Hallmark (warna, ukuran, jarak)
│   ├── base.css       # aturan dasar
│   └── styles.css     # tata letak halaman
├── assets/            # ikon dan tangkapan layar
└── dist/              # hasil build (tidak di-commit)
```

## Publikasi

Unggah `dist/` apa adanya ke hosting statis: Netlify, Vercel, Cloudflare Pages, GitHub Pages, atau server sendiri. Tidak ada backend dan tidak ada variabel lingkungan.

Sebelum publikasi, pastikan `apkUrl` menunjuk ke berkas yang masih hidup dan hash di halaman cocok dengan berkas itu. QR dibuat otomatis dari `apkUrl` saat build.
