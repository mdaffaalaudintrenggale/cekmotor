/* Generator statis MontorCheck.
   Jalankan: npm run build  ->  dist/
   Satu halaman unduh. Data rilis di data/apps.json, catatan di data/site.json. */

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  cpSync,
  existsSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import QRCode from 'qrcode'

const here = dirname(fileURLToPath(import.meta.url))
const site = JSON.parse(readFileSync(join(here, 'data/site.json'), 'utf8'))
const { apps } = JSON.parse(readFileSync(join(here, 'data/apps.json'), 'utf8'))
const app = apps.find((a) => a.id === 'montorcheck')
const dist = join(here, 'dist')

if (!app) throw new Error('data/apps.json tidak punya entri montorcheck')

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const bytes = (n) => `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const dateLong = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

mkdirSync(dist, { recursive: true })
rmSync(join(dist, 'assets'), { recursive: true, force: true })
for (const f of ['styles.css', 'tokens.css', 'base.css']) {
  cpSync(join(here, 'src', f), join(dist, f))
}
cpSync(join(here, 'assets'), join(dist, 'assets'), { recursive: true })

const apkName = `MontorCheck-${app.version}.apk`
const sha = app.sha256.toLowerCase()
const latest = app.changelog[0]
const previous = app.changelog.slice(1, 2)
const permissions = app.permissions
  .filter((p) => p.required)
  .concat(app.permissions.filter((p) => !p.required))

const qr = await QRCode.toDataURL(app.apkUrl, {
  width: 240,
  margin: 1,
  color: { dark: '#2a2620', light: '#f2ecdd' },
})

const shots = app.screenshots
  .map(
    (s) => `<figure class="shot">
        <img src="${esc(s.src)}" alt="${esc(s.alt)}" width="1080" height="2400" />
        <figcaption>${esc(s.caption)}</figcaption>
      </figure>`,
  )
  .join('\n')

const featureRows = app.features
  .slice(0, 3)
  .map(
    (f) => `<div class="row">
          <h3>${esc(f.title)}</h3>
          <p>${esc(f.desc)}</p>
        </div>`,
  )
  .join('\n')

const changeRows = [latest, ...previous]
  .map(
    (c) => `<article class="release">
          <div class="release__meta">
            <h3>Versi ${esc(c.version)}</h3>
            <p class="agate">${esc(c.date)}</p>
          </div>
          <ul class="release__notes">
            ${c.notes.slice(0, c === latest ? 3 : 1).map((n) => `<li>${esc(n)}</li>`).join('\n            ')}
          </ul>
        </article>`,
  )
  .join('\n')

const permRows = permissions
  .map(
    (p) => `<div class="row row--tight">
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.why)}</p>
        </div>`,
  )
  .join('\n')

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Unduh MontorCheck ${esc(app.version)}</title>
  <meta name="description" content="Unduh MontorCheck ${esc(app.version)}: catatan sparepart, kilometer, dan perjalanan motor. APK langsung, tanpa Play Store." />
  <meta name="theme-color" content="#efe8d8" />
  <link rel="icon" href="assets/icon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@700&family=Spectral:ital,wght@0,400;0,500;1,400&family=Libre+Franklin:wght@500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <a class="skip" href="#unduh">Langsung ke unduhan</a>

  <header class="masthead">
    <div class="container masthead__row">
      <a class="wordmark" href="#atas">MontorCheck</a>
      <nav class="masthead__nav" aria-label="Halaman">
        <a href="#fitur">Fitur</a>
        <a href="#unduh">Unduh</a>
        <a href="#catatan">Rilis</a>
      </nav>
    </div>
    <div class="container masthead__meta">
      <span>Catatan perawatan motor</span>
      <span>Edisi ${esc(app.version)}</span>
      <span>${esc(dateLong(app.updated))}</span>
    </div>
  </header>

  <main id="atas">
    <section class="hero">
      <div class="container hero__grid">
        <div class="hero__text">
          <h1>MontorCheck</h1>
          <p class="lead">Jadwal sparepart dari kilometer, riwayat servis, dan rekaman perjalanan, tanpa akun.</p>
          <div class="hero__actions">
            <a class="btn btn--primary" href="${esc(app.apkUrl)}" download>Unduh aplikasi</a>
            <a class="link" href="#fitur">Lihat fiturnya</a>
          </div>
          <p class="hero__note">Versi ${esc(app.version)}, APK ${esc(bytes(app.sizeBytes))}. Android 7.0 ke atas.</p>
        </div>
        <figure class="hero__shot">
          <img src="${esc(app.screenshots[0].src)}" alt="${esc(app.screenshots[0].alt)}" width="1080" height="2400" />
          <figcaption>${esc(app.screenshots[0].caption)}： odometer, skor kesehatan, dan sparepart yang perlu perhatian.</figcaption>
        </figure>
      </div>
    </section>

    <section class="band" id="unduh">
      <div class="container">
        <div class="head">
          <h2>Unduh</h2>
          <p class="lead">Ketuk tombol, pasang APK-nya, lalu tambahkan motor di dalam aplikasi.</p>
        </div>

        <div class="slip">
          <dl class="slip__facts">
            <div><dt>Berkas</dt><dd class="agate">${esc(apkName)}</dd></div>
            <div><dt>Versi</dt><dd class="agate">${esc(app.version)}, build ${esc(app.build)}</dd></div>
            <div><dt>Tanggal</dt><dd class="agate">${esc(dateLong(app.updated))}</dd></div>
            <div><dt>Ukuran</dt><dd class="agate">${esc(bytes(app.sizeBytes))}</dd></div>
            <div><dt>Android</dt><dd class="agate">${esc(app.minAndroid)} ke atas</dd></div>
            <div class="slip__sha"><dt>SHA-256</dt><dd class="agate">${esc(sha)}</dd></div>
          </dl>

          <div class="slip__act">
            <a class="btn btn--primary btn--wide" href="${esc(app.apkUrl)}" download>Unduh APK</a>
            <p class="fine">Tidak perlu daftar akun di situs ini. Motor didaftarkan di layar awal aplikasi.</p>
            <p class="fine">Berkas diambil dari repositori GitHub proyek ini. Simpan halaman ini kalau perlu mengunduh ulang.</p>
            <img class="qr" src="${qr}" alt="Kode QR menuju berkas APK MontorCheck ${esc(app.version)}" width="160" height="160" />
            <p class="fine">Pindai untuk mengunduh dari HP.</p>
          </div>
        </div>

        <div class="steps">
          <h3>Cara pasang</h3>
          <ol>
            <li>Ketuk Unduh APK, lalu tunggu berkasnya selesai.</li>
            <li>Buka dari notifikasi atau aplikasi Files.</li>
            <li>Kalau diminta, izinkan pemasangan dari sumber ini, lalu pilih Instal.</li>
          </ol>
        </div>
      </div>
    </section>

    <section class="section" id="layar">
      <div class="container">
        <div class="head head--split">
          <h2>Layar</h2>
          <p class="lead">Empat halaman yang paling sering dibuka.</p>
        </div>
        <div class="shots">
          ${shots}
        </div>
      </div>
    </section>

    <section class="section" id="fitur">
      <div class="container">
        <div class="head head--split">
          <h2>Yang dicatat</h2>
          <p class="lead">Bagian yang dipakai tiap minggu.</p>
        </div>
        <div class="rows">
          ${featureRows}
        </div>
      </div>
    </section>

    <section class="section" id="tanya">
      <div class="container">
        <div class="head head--split">
          <h2>Tanya</h2>
          <p class="lead">Sebelum memasang.</p>
        </div>
        <div class="faq">
          <details>
            <summary>Perlu daftar akun?</summary>
            <p>Tidak. Situs ini hanya tempat mengunduh. Setelah APK terpasang, layar pertama aplikasi meminta kamu menambah motor sendiri.</p>
          </details>
          <details>
            <summary>Data hilang saat memasang versi baru?</summary>
            <p>Tidak, selama APK ditandatangani dengan kunci yang sama. Tetap ekspor JSON dari menu Lainnya kalau ingin cadangan.</p>
          </details>
          <details>
            <summary>Kenapa muncul peringatan Play Protect?</summary>
            <p>Karena APK dipasang di luar Play Store. Pilih tetap pasang. Cocokkan SHA-256 di halaman ini dengan berkas yang kamu unduh.</p>
          </details>
          <details>
            <summary>GPS tetap jalan saat layar mati?</summary>
            <p>Ya. Perekaman memakai layanan latar depan, jadi berlanjut saat layar mati atau aplikasi ditutup. Izinkan pengecualian penghemat baterai sekali saat mulai merekam.</p>
          </details>
        </div>
      </div>
    </section>

    <section class="band band--ink" id="catatan">
      <div class="container">
        <div class="head head--split">
          <h2>Catatan rilis</h2>
          <p class="lead">Yang berubah di tiap versi.</p>
        </div>
        <div class="releases">
          ${changeRows}
        </div>
        <p class="fine fine--ink">Rilis lama tetap bisa dipasang, tetapi versi terbaru yang disarankan.</p>
      </div>
    </section>

    <section class="section" id="izin">
      <div class="container">
        <div class="head head--split">
          <h2>Izin dan data</h2>
          <p class="lead">Hanya yang benar-benar dipakai aplikasi.</p>
        </div>
        <div class="rows rows--tight">
          ${permRows}
        </div>
        <p class="privacy">Catatan disimpan di HP. Tidak ada akun, tidak ada server, dan tidak ada data yang dikirim keluar.</p>
      </div>
    </section>
  </main>

  <footer class="colophon">
    <div class="container">
      <p class="colophon__mark">MontorCheck</p>
      <div class="colophon__rows">
        <p>Dibuat untuk dipakai sendiri. APK ditandatangani dengan kunci rilis MontorCheck, jadi versi baru bisa menimpa versi lama tanpa menghapus data.</p>
        <nav aria-label="Tautan kaki">
          <a href="#unduh">Unduh</a>
          <a href="${esc(app.apkUrl)}" download>Berkas APK</a>
          <a href="#catatan">Catatan rilis</a>
        </nav>
      </div>
      <p class="colophon__meta agate">${esc(site.name)} ${esc(site.year)}. Pembaruan ${esc(dateLong(site.updated))}.</p>
    </div>
  </footer>
</body>
</html>
`

writeFileSync(join(dist, 'index.html'), html)
console.log(`dist/index.html  ${app.name} ${app.version}  ${bytes(app.sizeBytes)}`)
console.log(`lama: ${app.changelog.length} versi, ${app.screenshots.length} tangkapan layar`)
if (!existsSync(join(dist, 'assets', 'icon.png'))) console.warn('icon.png tidak tersalin')
