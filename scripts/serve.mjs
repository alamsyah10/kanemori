// Only files in the production build are served, only to this computer.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('../dist/', import.meta.url))
const files = new Set((await readdir(dir, { recursive: true })).map((s) => s.replaceAll('\\', '/')))
const test = process.argv.includes('--test')
const port = test ? 4198 : 4173
const base = test ? '/kanemori/' : '/'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
}
createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:' + port) {
      res.writeHead(403)
      return res.end()
    }
    const url = req.url.split('?')[0]
    // Cloudflare Pages redirects /index.html to the directory URL.
    if (test && url === base + 'index.html') {
      res.writeHead(308, { Location: base })
      return res.end()
    }
    const path = url === base ? 'index.html' : url.slice(base.length)
    if (!url.startsWith(base) || !files.has(path)) throw Error()
    const body = await readFile(dir + path)
    res.writeHead(200, {
      'Content-Type': types[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log('Kanemori  http://127.0.0.1:' + port + base))
