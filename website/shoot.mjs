import puppeteer from 'puppeteer-core'

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

const shots = [
  ['home-desktop', 'http://localhost:8080/', 1440, 900],
  ['home-mobile', 'http://localhost:8080/', 390, 844],
  ['detail-desktop', 'http://localhost:8080/apps/montorcheck.html', 1440, 900],
  ['detail-mobile', 'http://localhost:8080/apps/montorcheck.html', 390, 844],
  ['guide-desktop', 'http://localhost:8080/panduan.html', 1440, 900],
  ['about-mobile', 'http://localhost:8080/tentang.html', 390, 844],
]

const out = 'C:/Users/HYPE AMD/AppData/Local/Temp/opencode/'

for (const [name, url, w, h] of shots) {
  const p = await b.newPage()
  await p.setViewport({ width: w, height: h, isMobile: w < 600, hasTouch: w < 600 })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url, { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 300))
  await p.screenshot({ path: out + 'v2-' + name + '.png', fullPage: true })
  const size = await p.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    h: document.body.scrollHeight,
  }))
  console.log(name, JSON.stringify(size), errors.length ? 'ERR ' + errors[0] : 'ok')
  await p.close()
}

await b.close()
