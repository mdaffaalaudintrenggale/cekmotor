# MontorCheck — Cek & Rawat Motor

Aplikasi Android + web untuk memantau sparepart motor berdasarkan **kilometer** dan **bulan**, mencatat servis, dan merekam perjalanan lewat **GPS**. Tampilan mobile-first ala RideCheck, bahasa Indonesia, data tersimpan lokal di perangkat (tanpa akun/backend).

## Fitur

- **Dashboard** — skor kesehatan motor, odometer, sparepart prioritas, ringkasan biaya & perjalanan.
- **Sparepart** — interval km/bulan, status Aman / Segera / Terlambat, filter, pencarian, catat penggantian (interval otomatis di-reset).
- **GPS Ride** — rekam rute, jarak, durasi, kecepatan rata-rata & maksimum; jarak otomatis masuk odometer saat disimpan. Tersedia mode simulasi.
- **Riwayat** — daftar perjalanan (peta rute) dan catatan servis beserta biaya.
- **Lainnya** — multi-motor, pengingat notifikasi, ekspor/impor JSON, reset data contoh.
- **PWA** — bisa dipasang ke layar utama saat dibuka lewat browser.

## Menjalankan versi web

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Versi Android (APK)

APK siap pasang sudah tersedia di root proyek:

```
MontorCheck.apk
```

Build release bertanda tangan, versi 1.0.1 (versionCode 2). Skema tanda tangan: v1 + v2 + v3 (v4 di file `MontorCheck.apk.idsig`). Pasang lewat USB (`adb install -r MontorCheck.apk`) atau salin ke HP lalu buka file APK-nya (izinkan "Instal dari sumber tidak dikenal"). Ukuran ±4,6 MB, minimum Android 7.0 (API 24), target Android 16 (API 36).

> **Peringatan Play Protect "aplikasi tidak dikenal"** wajar untuk APK di luar Play Store: Google menilai reputasi developer, bukan isi kode. Pilih **Detail → Tetap instal**. Peringatan hanya hilang permanen bila aplikasi didistribusikan lewat Play Console (Internal Testing).

### Tanda tangan rilis

Keystore ada di `android/montorcheck-release.jks` dengan konfigurasi di `android/keystore.properties` (jangan dibagikan). Semua update harus ditandatangani dengan keystore yang sama agar bisa menimpa instalasi lama.

```bash
npm run android:release                     # → android/app/build/outputs/apk/release/app-release.apk
```

Untuk menambahkan tanda tangan v1 (berguna bagi pemindai lama) setelah build:

```bash
apksigner sign --ks android/montorcheck-release.jks --ks-key-alias montorcheck \
  --ks-pass pass:montorcheck2026 --key-pass pass:montorcheck2026 --min-sdk-version 24 \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --v4-signing-enabled true --out MontorCheck.apk \
  android/app/build/outputs/apk/release/app-release.apk
```

### Build ulang APK

Prasyarat:

1. **JDK 21** — set `JAVA_HOME` ke folder JDK 21.
2. **Android SDK** — `ANDROID_HOME` menunjuk ke SDK, dengan paket:
   - `platform-tools`
   - `platforms;android-36`
   - `build-tools;36.0.0`
3. Gradle tidak perlu dipasang manual — wrapper sudah ada di `android/`.

Lalu:

```bash
npm run android:apk
```

Hasil: `android/app/build/outputs/apk/debug/app-debug.apk`.

Untuk APK rilis bertanda tangan, pakai `npm run android:release` (lihat bagian **Tanda tangan rilis** di atas).

Atau manual:

```bash
npm run build
npx cap sync android
cd android
gradlew.bat assembleDebug
```

`android/local.properties` berisi `sdk.dir` (path SDK di komputer ini; file ini tidak ikut dibagikan).

### Struktur Android

- `android/` — proyek native Capacitor (appId `id.montorcheck.app`).
- `capacitor.config.ts` — konfigurasi WebView, splash, status bar.
- `android/app/src/main/AndroidManifest.xml` — izin `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_NETWORK_STATE`, `INTERNET`.
- `assets/icon.png` + `assets/splash.png` — sumber ikon/splash; regenerate dengan `npx capacitor-assets generate --android`.

## MontorHub (situs katalog)

Folder `website/` berisi situs statis untuk menampung APK: katalog, halaman detail per aplikasi, QR unduhan, panduan instal, dan halaman tentang. Tampilannya mengikuti palet aplikasi.

```bash
npm run hub:build     # hasil: website/dist
npm run hub:serve     # http://localhost:8080
```

Menambah aplikasi: taruh ikon/tangkapan layar di `website/assets/`, tambahkan satu entri di `website/data/apps.json`, lalu build ulang. Tidak perlu menyentuh HTML. Detail lengkap ada di `website/README.md`.

### Catatan

- Peta memakai tile Esri Dark Gray Canvas, jadi **perlu internet** untuk peta. Data sparepart/servis/perjalanan tetap lokal.
- GPS memakai plugin native `@capacitor/geolocation` di Android dan `navigator.geolocation` di browser. Izin lokasi diminta saat pertama membuka tab Ride.
- Semua data disimpan di `localStorage` WebView. Ekspor JSON dari menu **Lainnya** untuk cadangan sebelum uninstall.
