import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map(
    (f) =>
      f.parentPath.slice(4).replaceAll('\\', '/').replace(/^\//, '') +
      (f.parentPath.length > 4 ? '/' : '') +
      f.name,
  )
  .filter((path) => path !== 'sw.js')
  .sort()
// Include the worker implementation so a cache fix also rotates the cache
// when no application asset changed.
const hash = createHash('sha256').update(await readFile(new URL(import.meta.url)))
const html = (await readFile('dist/index.html', 'utf8')).replace(
  /<meta name="kanemori-build" content="[a-f0-9]+">/,
  '',
)
for (const path of files)
  hash.update(path).update(path === 'index.html' ? html : await readFile('dist/' + path))
// Pages redirects index.html to the scope root. A cached response that
// followed that redirect cannot be returned to a navigation in Chromium.
const paths = files.map((path) => (path === 'index.html' ? './' : path))
const version = hash.digest('hex').slice(0, 14)
const marker = `<meta name="kanemori-build" content="${version}">`
await writeFile('dist/index.html', html.replace('</head>', marker + '</head>'))
await writeFile(
  'dist/sw.js',
  `
const base = self.registration.scope
const prefix = 'kanemori:' + base + ':'
const version = '${version}'
const name = prefix + version
const urls = ${JSON.stringify(paths)}.map(f => new URL(f, base).href)

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(name)
  try {
    await cache.addAll(urls.map(url => new Request(url, {
      cache: 'reload', redirect: url === base ? 'error' : 'follow'
    })))
    // A CDN can briefly serve HTML and a worker from different releases.
    const home = await cache.match(base)
    if (!home || !(await home.text()).includes(version)) throw Error('Kanemori release mismatch')
  } catch (error) {
    await caches.delete(name)
    throw error
  }
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  // A tab with an open editor may still need the previous Excel chunks.
  const older = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== name)
  await Promise.all(older.slice(0, -1).map(key => caches.delete(key)))
  await self.clients.claim()
})()))

self.addEventListener('message', event => {
  if (event.data !== 'KANEMORI_BUILD') return
  // If the browser evicted this cache, a reload would just hit the network again.
  event.waitUntil(caches.match(base, { cacheName: name }).then(home => {
    if (home) event.source?.postMessage({ type: 'KANEMORI_BUILD', version })
  }))
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(base)) return
  // Only the app shell should resolve to the cached home page.
  // Standalone pages must keep their own URL, including Pages redirects.
  const navigation = req.mode === 'navigate'
  const path = new URL(req.url).pathname
  const home = path === new URL(base).pathname || path === new URL('index.html', base).pathname
  const url = navigation && home ? base : req.url
  const current = urls.includes(url)
  if (!current && !url.startsWith(base + 'assets/')) return
  event.respondWith((async () => {
    try {
      const key = current ? name : (await caches.keys()).find(k => k.startsWith(prefix) && k !== name)
      const cached = key && await caches.match(url, { cacheName: key })
      if (cached && !(req.mode === 'navigate' && cached.redirected)) return cached
    } catch {
      // Browser storage can be evicted or unavailable.
    }
    return fetch(req)
  })())
})`,
)
