/* Generator statis MontorHub.
   Jalankan: npm run build  ->  dist/
   Menambah aplikasi: edit data/apps.json, taruh ikon/tangkapan layar di assets/, build ulang. */

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  cpSync,
  existsSync,
  readdirSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import QRCode from 'qrcode'

const here = dirname(fileURLToPath(import.meta.url))
const site = JSON.parse(readFileSync(join(here, 'data/site.json'), 'utf8'))
const { apps } = JSON.parse(readFileSync(join(here, 'data/apps.json'), 'utf8'))
const dist = join(here, 'dist')

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const bytes = (n) => `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const dateLong = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}
const dateShort = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`
}

const available = apps.filter((a) => a.status === 'available')
const planned = apps.filter((a) => a.status !== 'available')
const totalBytes = available.reduce((n, a) => n + (a.sizeBytes || 0), 0)
const lastUpdated = available
  .map((a) => a.updated)
  .sort()
  .pop()
const siteUpdated = site.updated ?? lastUpdated
const log = site.log ?? []

function layout({ title, description, page, rel = '', body, head = '' }) {
  const fullTitle =
    page === 'home' ? `${site.name}, ${site.tagline.toLowerCase()}` : `${title} - ${site.name}`
  const nav = (href, label, key) =>
    `<a href="${rel}${href}"${page === key ? ' class="current"' : ''}>${label}</a>`

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="theme-color" content="#f7f4ec" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(fullTitle)}" />
<meta property="og:description" content="${esc(description)}" />
<link rel="icon" href="${rel}assets/icon.png" />
<link rel="apple-touch-icon" href="${rel}assets/icon.png" />
<link rel="stylesheet" href="${rel}styles.css" />
${head}
</head>
<body>
<a class="skip" href="#main">Lewati ke isi</a>

<header class="site-head">
  <div class="wrap head-row">
    <a class="logo" href="${rel}index.html">${esc(site.name)}</a>
    <nav class="site-nav" aria-label="Navigasi utama">
      ${nav('index.html#aplikasi', 'Aplikasi', 'home')}
      ${nav('panduan.html', 'Panduan', 'guide')}
      ${nav('tentang.html', 'Tentang', 'about')}
    </nav>
  </div>
</header>

<main id="main">
${body}
</main>

<footer class="site-foot">
  <div class="wrap foot-row">
    <p>
      ${esc(site.name)}, ${site.year ?? 2026}. Dibuat sambil belajar, dipakai sendiri.<br />
      <span>Halaman ini diperbarui ${dateLong(siteUpdated)}.</span>
    </p>
    <nav class="foot-nav" aria-label="Navigasi kaki">
      <a href="${rel}index.html#aplikasi">Aplikasi</a>
      <a href="${rel}panduan.html">Panduan</a>
      <a href="${rel}panduan.html#privasi">Privasi</a>
      <a href="${rel}tentang.html">Tentang</a>
    </nav>
  </div>
</footer>
<script src="${rel}app.js" defer></script>
</body>
</html>`
}

/* ---------- komponen kecil ---------- */

function appRow(app, rel = '') {
  if (app.status !== 'available') {
    return `<li class="app planned">
  <h3>${esc(app.name)} <em>belum dibuat</em></h3>
  <p class="app-tag">${esc(app.tagline)}</p>
  <p class="app-meta">${esc(app.note ?? 'Masih rencana.')}</p>
</li>`
  }

  return `<li class="app">
  ${
    app.icon
      ? `<img class="app-icon" src="${rel}${app.icon}" alt="" width="56" height="56" loading="lazy" />`
      : ''
  }
  <div class="app-text">
    <h3><a href="${rel}apps/${app.id}.html">${esc(app.name)}</a></h3>
    <p class="app-tag">${esc(app.tagline)}</p>
    <p class="app-meta">Versi ${esc(app.version)}, ${bytes(app.sizeBytes)}, Android ${esc(
      app.minAndroid.split(' ')[0],
    )} ke atas.</p>
    ${app.note ? `<p class="app-note">${esc(app.note)}</p>` : ''}
    <p class="app-links">
      <a class="dl" href="${app.apkUrl}">Unduh APK</a>
      <a class="more" href="${rel}apps/${app.id}.html">Selengkapnya</a>
    </p>
  </div>
</li>`
}

/* ---------- beranda ---------- */

function homePage() {
  const body = `
<div class="wrap">
<section class="intro">
  <p class="kicker">Catatan pemilik motor</p>
  <h1>Catatan servis motor saya taruh di sini.</h1>
  <p class="lead">
    Vario saya sudah lewat 18.000 km. Oli, CVT, dan ban punya jadwal
    masing-masing, dan saya sering lupa mana yang terakhir dikerjakan.
    Dulu catatannya ada di buku servis, di notes HP, dan sebagian cuma
    diingat.
  </p>
  <p>
    Sekarang semuanya masuk satu aplikasi kecil. Saya buat sendiri, saya
    pakai sendiri, lalu saya taruh di halaman ini kalau ada yang mau ikut
    memakai.
  </p>
  <aside class="note">
    <p>
      Aplikasinya berbentuk file APK, tidak lewat Play Store. Android akan
      memberi peringatan saat memasang. Itu biasa untuk aplikasi di luar
      toko, dan caranya saya tulis di <a href="panduan.html">halaman panduan</a>.
    </p>
  </aside>
</section>
</div>

<section class="wrap block" id="aplikasi">
  <h2>Aplikasi</h2>
  <p class="section-note">Satu sudah bisa diunduh. Dua masih berupa rencana.</p>
  <ul class="app-list">
    ${apps.map((app) => appRow(app)).join('\n    ')}
  </ul>
</section>

<section class="wrap block">
  <h2>Memasang</h2>
  <div class="prose">
    <p>
      Unduh APK-nya, buka dari notifikasi atau folder <em>Download</em>, lalu
      izinkan pemasangan dari browser. Kalau muncul peringatan “aplikasi tidak
      dikenal”, pilih <em>Detail</em> lalu <em>Tetap instal</em>. Peringatan itu
      muncul karena aplikasinya tidak lewat Play Store, bukan karena isinya
      diperiksa.
    </p>
    <p>
      Untuk memperbarui, pasang versi baru di atas versi lama. Jangan dihapus
      dulu, karena datanya ikut terhapus.
    </p>
    <p>
      <a href="panduan.html">Langkah lengkapnya ada di panduan</a>, termasuk
      urusan Play Protect dan cara mencadangkan data.
    </p>
  </div>
</section>

<section class="wrap block">
  <h2>Catatan</h2>
  <ol class="log">
    ${log
      .map(
        (entry) => `<li>
      <time datetime="${esc(entry.date)}">${dateShort(entry.date)}</time>
      <p>${esc(entry.text)}</p>
    </li>`,
      )
      .join('\n    ')}
  </ol>
</section>`

  return layout({
    title: 'Beranda',
    page: 'home',
    description:
      'Aplikasi motor buatan sendiri: catat servis, hitung jadwal sparepart, dan rekam perjalanan GPS. Unduh langsung sebagai APK.',
    body,
  })
}

/* ---------- halaman aplikasi ---------- */

function appPage(app) {
  const shots = app.screenshots ?? []
  const body = `
<div class="wrap">
  <p class="crumbs"><a href="../index.html">← Semua aplikasi</a></p>

  <header class="app-head">
    ${app.icon ? `<img src="../${app.icon}" alt="" width="64" height="64" />` : ''}
    <div>
      <h1>${esc(app.name)}</h1>
      <p class="app-tag">${esc(app.tagline)}</p>
    </div>
  </header>

  <div class="app-body">
    <div class="app-main">
      <p class="lead">${esc(app.description)}</p>

      <div class="dl-row">
        <a class="dl big" href="${app.apkUrl}">Unduh APK (${bytes(app.sizeBytes)})</a>
        <span>Versi ${esc(app.version)}, diperbarui ${dateLong(app.updated)}</span>
      </div>

      ${
        shots[0]
          ? `<figure class="shot-main">
        <img src="../${shots[0].src}" alt="${esc(shots[0].alt)}" />
        <figcaption>${esc(shots[0].caption ?? shots[0].alt)}</figcaption>
      </figure>`
          : ''
      }

      ${
        shots.length > 1
          ? `<h2>Tampilan lain</h2>
      <div class="shot-grid">
        ${shots
          .slice(1)
          .map(
            (s) => `<figure>
          <img src="../${s.src}" alt="${esc(s.alt)}" loading="lazy" />
          <figcaption>${esc(s.caption ?? s.alt)}</figcaption>
        </figure>`,
          )
          .join('\n        ')}
      </div>`
          : ''
      }

      <h2>Isinya</h2>
      <div class="feature-list">
        ${app.features
          .map((f) => `<p><strong>${esc(f.title)}.</strong> ${esc(f.desc)}</p>`)
          .join('\n        ')}
      </div>

      <h2>Izin</h2>
      <p class="side-note">
        Tidak ada akses ke kontak, foto, atau mikrofon. Yang diminta cuma ini:
      </p>
      <ul class="perm-list">
        ${app.permissions
          .map(
            (p) =>
              `<li><strong>${esc(p.name)}</strong>${p.required ? '' : ' (opsional)'}: ${esc(
                p.why,
              )}</li>`,
          )
          .join('\n        ')}
      </ul>

      <h2>Versi</h2>
      <div class="releases">
        ${app.changelog
          .map(
            (c) => `<div class="release">
          <p class="release-meta">${esc(c.version)}<span>${esc(c.date)}</span></p>
          <ul>${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
        </div>`,
          )
          .join('\n        ')}
      </div>
    </div>

    <aside class="app-side">
      <div class="file-card">
        <p>
          <strong>${esc(app.name)} ${esc(app.version)}</strong><br />
          ${bytes(app.sizeBytes)}, Android ${esc(app.minAndroid)} ke atas<br />
          Diperbarui ${dateLong(app.updated)}
        </p>
        <p class="sha-label">SHA-256</p>
        <div class="checksum">
          <code>${esc(app.sha256)}</code>
          <button type="button" data-copy="${esc(app.sha256)}" aria-label="Salin SHA-256">Salin</button>
        </div>
        <p class="fine">
          Cocokkan angka ini dengan hasil pemeriksa file kalau mau memastikan
          berkasnya tidak berubah sejak dibuild.
        </p>
      </div>

      <div class="qr-card">
        <img src="../assets/qr-${app.id}.png" alt="QR unduhan ${esc(app.name)}" width="88" height="88" />
        <p>Pindai untuk membuka unduhan di HP.</p>
      </div>

      <p class="side-warn">
        Belum ada di Play Store. Kalau Play Protect bertanya, pilih
        <em>Detail</em> lalu <em>Tetap instal</em>.
      </p>
    </aside>
  </div>
</div>

<section class="wrap next-apps">
  <h2>Aplikasi lain</h2>
  <ul class="app-list">
    ${apps
      .filter((a) => a.id !== app.id)
      .map((a) => appRow(a, '../'))
      .join('\n    ')}
  </ul>
</section>`

  return layout({
    title: app.name,
    page: 'app',
    rel: '../',
    description: `${app.name}: ${app.tagline} Unduh APK versi ${app.version} (${bytes(app.sizeBytes)}).`,
    body,
    head: `<meta property="og:image" content="../${app.icon}" />`,
  })
}

/* ---------- panduan ---------- */

function guidePage() {
  const body = `
<div class="wrap">
<section class="page-title">
  <p class="kicker">Panduan</p>
  <h1>Memasang APK di Android.</h1>
  <p class="lead">
    Aplikasi di sini dipasang manual, di luar Play Store. Urutannya cuma
    sekali, setelah itu pembaruan tinggal dua ketukan.
  </p>
</section>

<div class="article">
  <section>
    <h2>1. Unduh filenya</h2>
    <ol>
      <li>Buka halaman aplikasi, lalu ketuk tombol unduh.</li>
      <li>Tunggu sampai selesai. File APK masuk ke folder <em>Download</em> atau muncul di notifikasi.</li>
      <li>Kalau browser bilang “file mungkin berbahaya”, pilih <em>Tetap unduh</em>. Itu peringatan umum untuk semua file APK.</li>
    </ol>
  </section>

  <section>
    <h2>2. Izinkan pemasangan</h2>
    <p>
      Android perlu izin memasang aplikasi dari browser atau pengelola file.
      Ini hanya perlu dilakukan sekali untuk tiap sumber.
    </p>
    <ol>
      <li>Ketuk file APK yang sudah terunduh.</li>
      <li>Kalau muncul “Untuk keamanan, HP tidak diizinkan memasang aplikasi dari sumber ini”, ketuk <em>Setelan</em>.</li>
      <li>Aktifkan <em>Izinkan dari sumber ini</em>, kembali, lalu ketuk <em>Instal</em>.</li>
    </ol>
  </section>

  <section>
    <h2>3. Kalau Play Protect bertanya</h2>
    <div class="note-block">
      <p>
        “Aplikasi tidak dikenal” bukan berarti virus. Google menilai apakah
        aplikasinya terdaftar dan dikenal, bukan memeriksa isi filenya.
        Aplikasi buatan sendiri yang belum ada di Play Store pasti kena
        peringatan ini.
      </p>
    </div>
    <ol>
      <li>Pada layar peringatan, ketuk <em>Detail</em> atau <em>Lainnya</em>.</li>
      <li>Pilih <em>Tetap instal</em>.</li>
      <li>Kalau tombolnya tidak ada, buka <em>Play Store → foto profil → Play Protect → ikon setelan</em>, matikan pemindaian sementara, pasang aplikasinya, lalu nyalakan lagi.</li>
    </ol>
  </section>

  <section id="update">
    <h2>Memperbarui tanpa kehilangan data</h2>
    <p>
      Pasang APK versi baru seperti biasa, jangan hapus versi lama dulu.
      Android akan memperbarui di tempat selama file baru ditandatangani
      dengan kunci yang sama.
    </p>
    <ul>
      <li>Versi lama tidak perlu di-uninstall.</li>
      <li>Kalau muncul “aplikasi tidak terpasang”, biasanya tanda tangannya berbeda. Hapus versi lama (data ikut hilang) atau minta build dengan kunci yang benar.</li>
      <li>Sebelum memperbarui, buka menu <em>Lainnya → Ekspor data</em> untuk menyimpan cadangan JSON.</li>
    </ul>
  </section>

  <section>
    <h2>Kalau ada masalah</h2>
    <div class="faq">
      <details>
        <summary>Peta kosong atau abu-abu</summary>
        <p>Peta diambil dari internet. Pastikan koneksi aktif, lalu tutup dan buka lagi tab Ride. Catatan sparepart tetap bisa dipakai tanpa internet.</p>
      </details>
      <details>
        <summary>GPS tidak bergerak</summary>
        <p>Izin lokasi harus “Saat aplikasi digunakan” atau “Izinkan sepanjang waktu”. Coba di luar ruangan, karena sinyal GPS lemah di dalam gedung. Kalau ingin mencoba tanpa keluar rumah, pakai tombol simulasi di tab Ride.</p>
      </details>
      <details>
        <summary>Perekaman berhenti saat layar mati</summary>
        <p>Perekaman memakai layanan latar belakang. Di beberapa HP, penghemat baterai mematikan layanan itu. Buka <em>Setelan → Aplikasi → MontorCheck → Baterai</em> dan pilih <em>Tanpa batasan</em>.</p>
      </details>
      <details>
        <summary>APK gagal dipasang</summary>
        <p>Biasanya karena versi lama masih ada dengan tanda tangan berbeda, ruang penyimpanan habis, atau unduhan terpotong. Hapus versi lama, kosongkan ruang, lalu unduh ulang.</p>
      </details>
      <details>
        <summary>Data hilang setelah menghapus aplikasi</summary>
        <p>Data disimpan di penyimpanan internal aplikasi, jadi ikut terhapus. Ekspor dulu lewat <em>Lainnya → Ekspor data</em>, lalu impor lagi setelah memasang.</p>
      </details>
      <details>
        <summary>Kok tidak ada di Play Store?</summary>
        <p>Aplikasi ini dibuat untuk dipakai sendiri dan dibagikan langsung sebagai file. Menaruhnya di Play Store butuh akun developer dan verifikasi identitas.</p>
      </details>
    </div>
  </section>

  <section id="privasi">
    <h2>Privasi</h2>
    <p>
      Tidak ada server milik pengembang, tidak ada akun, dan tidak ada
      pelacakan. Data motor, servis, dan rute tersimpan di HP dan hanya keluar
      kalau kamu mengekspornya sendiri.
    </p>
    <p>
      Koneksi internet dipakai untuk memuat gambar peta dari penyedia peta
      publik. Tidak ada data kendaraan yang dikirim ke sana.
    </p>
  </section>
</div>
</div>`

  return layout({
    title: 'Panduan',
    page: 'guide',
    description:
      'Cara mengunduh, memasang, memperbarui, dan mencadangkan aplikasi MontorHub di Android, termasuk melewati peringatan Play Protect.',
    body,
  })
}

/* ---------- tentang ---------- */

function aboutPage() {
  const body = `
<div class="wrap">
<section class="page-title">
  <p class="kicker">Tentang</p>
  <h1>Situs kecil berisi aplikasi yang saya pakai sendiri.</h1>
  <p class="lead">
    MontorCheck sudah jalan. Dua lainnya baru nama dan bayangan fiturnya.
    Saya biarkan di daftar supaya kelihatan mana yang belum dikerjakan.
  </p>
</section>

<div class="article">
  <section>
    <h2>Satu aplikasi, satu urusan</h2>
    <p>
      Aplikasi besar untuk semua hal biasanya jadi lambat dan penuh menu yang
      tidak pernah saya buka. Saya lebih suka beberapa aplikasi kecil,
      masing-masing mengerjakan satu hal sampai beres.
    </p>
  </section>

  <section>
    <h2>Isi sekarang</h2>
    <ul>
      ${apps
        .map(
          (a) =>
            `<li><strong>${esc(a.name)}</strong>: ${esc(a.tagline)} ${
              a.status === 'available' ? '' : '<em>(belum dibuat)</em>'
            }</li>`,
        )
        .join('\n      ')}
    </ul>
    <p>
      ${planned.length} slot terakhir sengaja dibiarkan kosong. Bisa diganti
      atau dihapus kapan saja.
    </p>
  </section>

  <section>
    <h2>Kalau mau menambah aplikasi</h2>
    <p>
      Katalog dibaca dari satu file data. Taruh ikon dan tangkapan layarnya di
      <code>website/assets/</code>, lalu tambahkan satu entri di
      <code>website/data/apps.json</code>. Halaman aplikasi dan kode QR dibuat
      otomatis saat build.
    </p>
    <pre class="code">{
  "id": "servislog",
  "name": "ServisLog",
  "tagline": "Buku catatan bengkel.",
  "category": "Catatan",
  "status": "available",
  "version": "1.0",
  "sizeBytes": 4200000,
  "apkUrl": "https://…/ServisLog.apk",
  "icon": "assets/servislog.png",
  "sha256": "…"
}</pre>
    <p>Setelah itu jalankan <code>npm run build</code> di folder <code>website</code>.</p>
  </section>

  <section>
    <h2>Tanda tangan APK</h2>
    <p>
      Setiap rilis ditandatangani dengan kunci yang sama. Kalau kuncinya
      berubah, Android menolak memperbarui dan aplikasinya harus dihapus dulu,
      termasuk datanya. Karena itu kuncinya saya simpan baik-baik.
    </p>
  </section>

  <section>
    <h2>Kalau ada yang rusak</h2>
    <p>
      Tidak ada formulir kontak di halaman ini. Sampaikan saja lewat jalur yang
      biasa kita pakai. Tidak perlu bikin akun.
    </p>
  </section>
</div>
</div>`

  return layout({
    title: 'Tentang',
    page: 'about',
    description: `Tentang ${site.name}: aplikasi apa saja yang ada, cara menambah aplikasi baru, dan catatan soal tanda tangan APK.`,
    body,
  })
}

/* ---------- tulis output ---------- */

rmSync(dist, { recursive: true, force: true })
mkdirSync(join(dist, 'apps'), { recursive: true })
mkdirSync(join(dist, 'assets'), { recursive: true })

cpSync(join(here, 'src/styles.css'), join(dist, 'styles.css'))
cpSync(join(here, 'src/app.js'), join(dist, 'app.js'))

const assetDir = join(here, 'assets')
if (existsSync(assetDir)) {
  for (const entry of readdirSync(assetDir)) {
    cpSync(join(assetDir, entry), join(dist, 'assets', entry), { recursive: true })
  }
}

writeFileSync(join(dist, 'index.html'), homePage())
for (const app of available) {
  writeFileSync(join(dist, 'apps', `${app.id}.html`), appPage(app))
  await QRCode.toFile(join(dist, 'assets', `qr-${app.id}.png`), app.apkUrl, {
    width: 360,
    margin: 1,
    color: { dark: '#1c1d1a', light: '#ffffff' },
  })
}
writeFileSync(join(dist, 'panduan.html'), guidePage())
writeFileSync(join(dist, 'tentang.html'), aboutPage())
writeFileSync(join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n')
writeFileSync(
  join(dist, '404.html'),
  layout({
    title: 'Halaman tidak ditemukan',
    page: '404',
    description: 'Halaman tidak ditemukan.',
    body: `<div class="wrap"><section class="page-title"><p class="kicker">404</p><h1>Halamannya tidak ada.</h1><p class="lead">Mungkin tautannya salah atau sudah berubah. <a href="index.html">Kembali ke daftar aplikasi</a>.</p></section></div>`,
  }),
)

console.log(`MontorHub: ${available.length} aplikasi siap, ${planned.length} slot rencana`)
console.log(`Output: ${dist}`)
