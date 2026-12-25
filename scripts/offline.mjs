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
  .sort()
const hash = createHash('sha256')
for (const path of files) hash.update(path).update(await readFile('dist/' + path))
const version = hash.digest('hex').slice(0, 14)
await writeFile(
  'dist/sw.js',
  `
const base=self.registration.scope
const prefix='kanemori:'+base+':'
const name=prefix+'${version}'
const urls=${JSON.stringify(files)}.map(f=>new URL(f,base).href)
self.addEventListener('install',event=>event.waitUntil(caches.open(name).then(cache=>cache.addAll(urls))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(base))return
 const url=req.mode==='navigate'?new URL('index.html',base).href:req.url
 if(urls.includes(url))event.respondWith(caches.open(name).then(async cache=>await cache.match(url)||fetch(req)))
})`,
)
