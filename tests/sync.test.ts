import { expect, it, vi } from 'vitest'
import { Drive } from '../src/sync/drive'
import { empty, id } from '../src/domain'
import type { Local } from '../src/storage'
it('syncs through the Drive interface, detecting concurrent offline updates', async () => {
  const files: { id: string; name: string; version: string; data: string }[] = []
  vi.stubGlobal('fetch', async (url: string, opts: RequestInit) => {
    const u = new URL(url)
    if (opts.method === 'POST') {
      const parts = String(opts.body).split('\r\n')
      const { name, parents } = JSON.parse(parts[3])
      expect(parents).toEqual(['appDataFolder'])
      files.push({ id: id(), name, version: '1', data: parts[7] })
      return Response.json({})
    }
    const file = files.find((f) => u.pathname.endsWith(f.id))
    if (opts.method === 'PATCH' && file) {
      file.data = String(opts.body)
      file.version = String(+file.version + 1)
      return Response.json({})
    }
    if (u.searchParams.get('alt') === 'media' && file) return Response.json(JSON.parse(file.data))
    return Response.json({ files })
  })
  try {
    const a = id(),
      b = id()
    const first: Local = {
      book: empty(),
      clock: { [a]: 1 },
      device: a,
      mode: 'personal',
      rev: 1,
      updated: new Date().toISOString(),
    }
    const other: Local = { ...first, device: b, clock: {} }
    const A = new Drive('test', 'this is a test key'),
      B = new Drive('test', 'this is a test key')
    await A.sync(first)
    expect(files[0].data).not.toContain('accounts')
    expect((await B.sync(other)).adopt?.clock).toEqual(first.clock)
    const second = { ...first, clock: { [a]: 2 } }
    await A.sync(second)
    const concurrent = { ...other, clock: { [a]: 1, [b]: 1 } }
    expect((await B.sync(concurrent)).conflict).toHaveLength(2)
    const resolved = { ...other, clock: { [a]: 2, [b]: 2 } }
    await B.sync(resolved)
    expect((await A.sync(second)).adopt?.clock).toEqual(resolved.clock)
  } finally {
    vi.unstubAllGlobals()
  }
}, 30_000)
