/* Server statis untuk pratinjau lokal (sekaligus bisa membagikan APK di Wi-Fi yang sama).
   Jalankan: npm run build && npm run serve */

import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { networkInterfaces } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, 'dist')
const projectRoot = resolve(here, '..')
const port = Number(process.env.PORT || 8080)

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
}

function send(res, status, file, name) {
  const stat = statSync(file)
  res.writeHead(status, {
    'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    ...(name ? { 'Content-Disposition': `attachment; filename="${name}"` } : {}),
  })
  createReadStream(file).pipe(res)
}

createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0])

  // APK dari proyek ini, supaya tombol unduh tetap hidup saat pratinjau offline.
  if (/^\/download\/ceksepedah\.apk$/i.test(url)) {
    const apk = resolve(projectRoot, 'CekSepedah.apk')
    if (existsSync(apk)) return send(res, 200, apk, 'CekSepedah.apk')
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('APK belum dibuild.')
  }
  if (/^\/download\/montorcheck\.apk$/i.test(url)) {
    const apk = resolve(projectRoot, 'MontorCheck.apk')
    if (existsSync(apk)) return send(res, 200, apk, 'MontorCheck.apk')
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('APK lama tidak ditemukan.')
  }

  const safe = normalize(url).replace(/^([/\\])+/, '')
  let file = join(root, safe || 'index.html')
  if (!file.startsWith(root + sep) && file !== root) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Terlarang')
  }

  if (existsSync(file) && statSync(file).isDirectory()) {
    const index = join(file, 'index.html')
    if (existsSync(index)) file = index
  }
  if (existsSync(file) && statSync(file).isFile()) return send(res, 200, file)

  const notFound = join(root, '404.html')
  if (existsSync(notFound)) return send(res, 404, notFound)
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('Tidak ditemukan')
}).listen(port, '0.0.0.0', () => {
  const nets = networkInterfaces()
  const lan = Object.values(nets)
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address)

  console.log(`CekSepedah: http://localhost:${port}`)
  for (const ip of lan) console.log(`  Wi-Fi:   http://${ip}:${port}`)
  if (existsSync(join(root, 'index.html'))) console.log('  APK:     /download/ceksepedah.apk')
})
