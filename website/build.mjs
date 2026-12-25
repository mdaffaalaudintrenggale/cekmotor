/* Generator statis CekSepedah.
   Jalankan: npm run build  ->  dist/
   Satu halaman profil + unduhan. Data rilis di data/apps.json, catatan di data/site.json. */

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
const app = apps.find((a) => a.id === 'ceksepedah')
const dist = join(here, 'dist')

if (!app) throw new Error('data/apps.json tidak punya entri ceksepedah')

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

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
for (const f of ['styles.css', 'tokens.css', 'base.css']) {
  cpSync(join(here, 'src', f), join(dist, f))
}
cpSync(join(here, 'assets'), join(dist, 'assets'), { recursive: true })

const apkName = `${app.name.replace(/\s+/g, '')}-${app.version}.apk`
const sha = app.sha256.toLowerCase()
const latest = app.changelog[0]
const previous = app.changelog.slice(1, 2)
const shot = (i) => app.screenshots[i]

const qr = await QRCode.toDataURL(app.apkUrl, {
  width: 220,
  margin: 1,
  color: { dark: '#c8f751', light: '#0f1621' },
})

const changeRows = [latest, ...previous]
  .map(
    (c) => `<article class="release">
          <div>
            <h3>Versi ${esc(c.version)}</h3>
            <p class="release__date">${esc(c.date)}</p>
          </div>
          <ul>
            ${c.notes.slice(0, c === latest ? 3 : 1).map((n) => `<li>${esc(n)}</li>`).join('\n            ')}
          </ul>
        </article>`,
  )
  .join('\n')

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CekSepedah ${esc(app.version)}: catatan perawatan motor</title>
  <meta name="description" content="CekSepedah ${esc(app.version)}: jadwal sparepart dari kilometer dan bulan, pengingat dokumen dan surat, ringkasan bulanan, riwayat servis dan BBM, serta ekspor rute GPX. Unduh APK langsung." />
  <meta name="theme-color" content="#070a0f" />
  <link rel="icon" href="assets/icon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Wix+Madefor+Display:wght@500;600;700&family=Wix+Madefor+Text:wght@400;500;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <a class="skip" href="#unduh">Langsung ke unduhan</a>

  <header class="nav">
    <div class="container nav__row">
      <a class="nav__mark" href="#atas">CekSepedah</a>
      <nav class="nav__links" aria-label="Halaman">
        <a href="#fitur">Fitur</a>
        <a href="#unduh">Unduh</a>
        <a href="#tanya">Tanya</a>
        <a class="nav__cta" href="${esc(app.apkUrl)}" download>Unduh APK</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero" id="atas">
      <div class="container hero__grid">
        <div class="hero__copy">
          <h1>Rawat motor tanpa lupa.</h1>
          <p class="lead hero__lead">Jadwal oli, CVT, rem, dan ban dihitung dari kilometer motormu sendiri. Masa berlaku surat kendaraan diingatkan sebelum habis.</p>
          <div class="hero__actions">
            <a class="btn" href="${esc(app.apkUrl)}" download>Unduh APK</a>
            <a class="btn btn--ghost" href="#fitur">Lihat fitur</a>
          </div>
          <p class="hero__specs">Versi ${esc(app.version)}. APK ${esc(bytes(app.sizeBytes))}. Android ${esc(app.minAndroid.replace(/ \(.*\)/, ''))}+.</p>
        </div>
        <figure class="panel hero__media">
          <img src="${esc(shot(0).src)}" alt="${esc(shot(0).alt)}" width="1080" height="2400" />
          <figcaption><span>${esc(shot(0).caption)}</span><span>Skor dan status sparepart</span></figcaption>
        </figure>
      </div>
    </section>

    <section class="section" id="fitur">
      <div class="container">
        <div class="section__head">
          <h2>Yang dihitung aplikasi.</h2>
          <p>Tiga layar yang dipakai tiap minggu.</p>
        </div>

        <article class="feature">
          <figure class="panel feature__media">
            <img src="${esc(shot(1).src)}" alt="${esc(shot(1).alt)}" width="1080" height="2400" />
            <figcaption><span>${esc(shot(1).caption)}</span><span>Status per item</span></figcaption>
          </figure>
          <div class="feature__copy">
            <p class="feature__no">01</p>
            <h3>Dua batas, satu jadwal.</h3>
            <p>Oli mesin 3.000 km atau 3 bulan, V-belt 24.000 km atau 24 bulan. Yang lebih dulu tiba dipakai, lalu jadwal berikutnya dihitung ulang setelah servis dicatat.</p>
            <p>Masa berlaku STNK, pajak, ganti plat, asuransi, dan SIM punya pengingat sendiri, dengan status Berlaku, Segera, dan Kedaluwarsa.</p>
            <div class="chips">
              <span class="chip chip--ok">Aman</span>
              <span class="chip chip--soon">Segera</span>
              <span class="chip chip--late">Terlambat</span>
            </div>
          </div>
        </article>

        <article class="feature feature--flip">
          <figure class="panel feature__media">
            <img src="${esc(shot(2).src)}" alt="${esc(shot(2).alt)}" width="1080" height="2400" />
            <figcaption><span>${esc(shot(2).caption)}</span><span>Rekaman latar belakang</span></figcaption>
          </figure>
          <div class="feature__copy">
            <p class="feature__no">02</p>
            <h3>Terekam walau layar mati.</h3>
            <p>Tekan mulai lalu taruh HP di kantong. Layanan latar depan terus mengambil titik GPS, dan pop-up muncul saat perjalanan mulai dan selesai.</p>
            <p>Jarak, kecepatan, dan durasi ikut di notifikasi. Kalau sinyal hilang, kilometer bisa ditambah manual.</p>
          </div>
        </article>

        <article class="feature">
          <figure class="panel feature__media">
            <img src="${esc(shot(3).src)}" alt="${esc(shot(3).alt)}" width="1080" height="2400" />
            <figcaption><span>${esc(shot(3).caption)}</span><span>Data di HP</span></figcaption>
          </figure>
          <div class="feature__copy">
            <p class="feature__no">03</p>
            <h3>Riwayat, rute, dan data milikmu.</h3>
            <p>Servis, BBM, biaya, dan perjalanan tersimpan sebagai riwayat. Ringkasan bulanan merangkum jarak dan pengeluaran enam bulan terakhir, rute perjalanan bisa diekspor jadi GPX, dan data cadangan tersedia dalam JSON atau CSV. Tidak ada akun dan tidak ada server.</p>
            <div class="chips">
              <span class="chip chip--ok">Tanpa akun</span>
              <span class="chip chip--ok">Ekspor GPX</span>
              <span class="chip chip--ok">Ekspor CSV</span>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="band" id="unduh">
      <div class="container download">
        <div class="download__copy">
          <h2>Unduh</h2>
          <p>APK yang ditandatangani. Pasang di atas versi lama tanpa menghapus catatan.</p>
          <ol class="steps">
            <li>Ketuk Unduh APK dan tunggu berkasnya selesai.</li>
            <li>Buka dari notifikasi atau aplikasi Files.</li>
            <li>Izinkan pemasangan dari sumber ini kalau diminta, lalu pilih Instal.</li>
          </ol>
        </div>

        <div class="apk">
          <div class="apk__head">
            <h3>CekSepedah ${esc(app.version)}</h3>
            <span class="apk__state">Siap dipasang</span>
          </div>
          <dl class="apk__rows">
            <div class="apk__row"><dt>Berkas</dt><dd>${esc(apkName)}</dd></div>
            <div class="apk__row"><dt>Versi</dt><dd>${esc(app.version)}, build ${esc(app.build)}</dd></div>
            <div class="apk__row"><dt>Tanggal</dt><dd>${esc(dateLong(app.updated))}</dd></div>
            <div class="apk__row"><dt>Ukuran</dt><dd>${esc(bytes(app.sizeBytes))}</dd></div>
            <div class="apk__row"><dt>Android</dt><dd>${esc(app.minAndroid)} ke atas</dd></div>
            <div class="apk__row apk__sha"><dt>SHA-256</dt><dd>${esc(sha)}</dd></div>
          </dl>
          <div class="apk__act">
            <a class="btn btn--wide" href="${esc(app.apkUrl)}" download>Unduh APK</a>
            <p class="apk__note">Tidak perlu daftar akun di situs ini. Motor didaftarkan di layar awal aplikasi.</p>
          </div>
          <div class="apk__foot">
            <img class="qr" src="${qr}" alt="Kode QR menuju berkas APK CekSepedah ${esc(app.version)}" width="88" height="88" />
            <p class="apk__note">Pindai untuk mengunduh dari HP. Berkas diambil dari repositori GitHub proyek ini.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="tanya">
      <div class="container">
        <div class="section__head">
          <h2>Tanya</h2>
          <p>Sebelum memasang.</p>
        </div>
        <div class="faq">
          <details>
            <summary>Apa yang baru di versi 1.2.0?</summary>
            <p>Nama baru CekSepedah, pengingat masa berlaku dokumen, ekspor rute GPX dari Riwayat, dan ringkasan bulanan enam bulan di dashboard. Data dari versi lama tetap terbawa saat update.</p>
          </details>
          <details>
            <summary>Perlu daftar akun?</summary>
            <p>Tidak. Situs ini hanya tempat mengunduh. Setelah terpasang, aplikasi meminta kamu menambah motor sendiri.</p>
          </details>
          <details>
            <summary>Dokumen apa saja yang diingatkan?</summary>
            <p>STNK, pajak kendaraan, ganti plat, asuransi, SIM, dan dokumen lain. Status Segera muncul 30 hari sebelum tanggal berlaku, lalu Kedaluwarsa setelah lewat. SIM dan dokumen pribadi bisa ditandai berlaku untuk semua motor.</p>
          </details>
          <details>
            <summary>Data hilang saat memasang versi baru?</summary>
            <p>Tidak, selama kuncinya sama. CekSepedah memakai kunci penyimpanan dan kunci rilis yang sama dengan MontorCheck. Tetap ekspor JSON kalau ingin cadangan.</p>
          </details>
          <details>
            <summary>Konsumsi BBM dihitung bagaimana?</summary>
            <p>Kilometer sejak pengisian sebelumnya dibagi liter pengisian terakhir. Isi sampai penuh supaya angkanya akurat.</p>
          </details>
          <details>
            <summary>GPS tetap jalan saat layar mati?</summary>
            <p>Ya, lewat layanan latar depan. Izinkan pengecualian penghemat baterai sekali saat mulai merekam.</p>
          </details>
        </div>
      </div>
    </section>

    <section class="band" id="rilis">
      <div class="container">
        <div class="section__head">
          <h2>Catatan rilis</h2>
          <p>Yang berubah di tiap versi.</p>
        </div>
        <div class="releases">
          ${changeRows}
        </div>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container">
      <div class="footer__grid">
        <div>
          <p class="footer__mark">CekSepedah</p>
          <p class="footer__note">Dibuat untuk dipakai sendiri. APK ditandatangani dengan kunci rilis yang sama sejak versi pertama, jadi versi baru bisa menimpa versi lama tanpa menghapus data.</p>
        </div>
        <nav class="footer__links" aria-label="Tautan kaki">
          <a href="#fitur">Fitur</a>
          <a href="#unduh">Unduh</a>
          <a href="#tanya">Tanya</a>
          <a href="${esc(app.apkUrl)}" download>Berkas APK</a>
        </nav>
      </div>
      <p class="footer__meta">${esc(site.name)} ${esc(site.year)}. Pembaruan ${esc(dateLong(site.updated))}.</p>
    </div>
  </footer>
</body>
</html>
`

writeFileSync(join(dist, 'index.html'), html)
console.log(`dist/index.html  ${app.name} ${app.version}  ${bytes(app.sizeBytes)}`)
if (!existsSync(join(dist, 'assets', 'icon.png'))) console.warn('icon.png tidak tersalin')
