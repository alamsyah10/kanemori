import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Family } from '../src/sync/family'
import { Drive } from '../src/sync/drive'
import { mergeBooks } from '../src/sync/merge'
import { blank, empty, id, type Book } from '../src/domain'
import { combine, type Local, type Snapshot } from '../src/storage'
import { MockDocs, fileId } from './mock-docs'

const pass = 'unique test passphrase'
const book: Book = {
  ...empty(),
  accounts: [{ name: 'Household', type: 'Bank', id: 'b', initial: 5500, saveRest: false }],
}
const expense = (name: string) => ({ ...blank(), name, account: 'b', amount: 75 })
function device(): Local {
  return {
    book,
    clock: {},
    mode: 'personal',
    device: id(),
    rev: 0,
    updated: new Date().toISOString(),
  }
}
function linked(l: Local, s: Snapshot): Local {
  return { ...l, ...s, family: { documentId: fileId, base: s } }
}
function change(l: Local, b: Book, other?: Snapshot): Local {
  const clock = combine([l.clock, other?.clock || {}])
  clock[l.device] = (clock[l.device] || 0) + 1
  return { ...l, clock, book: b, family: { documentId: fileId, base: other || l.family!.base } }
}
let cloud: MockDocs
beforeEach(() => {
  cloud = new MockDocs()
  vi.stubGlobal('fetch', async (url: string, opts: RequestInit) => {
    const { body, status } = cloud.call(
      url,
      opts.method!,
      new Headers(opts.headers).get('Authorization')!,
      String(opts.body),
    )
    return new Response(body, { status })
  })
})
afterEach(() => vi.unstubAllGlobals())
it('creates only one encrypted file and rejects unauthorized or unrelated books', async () => {
  const first = device()
  first.book = { ...book, entries: Array.from({ length: 160 }, (_, i) => expense('家族 ' + i)) }
  const created = await Family.create('owner', pass, first)
  expect(cloud.text.length).toBeGreaterThan(4000)
  expect(cloud.text).not.toMatch(/Household|家族|unique test/)
  const joined = await Family.join('spouse', pass, fileId)
  expect(joined.data.book).toEqual(first.book)
  expect(await joined.session.sync(linked(device(), joined.data))).toEqual({})
  await expect(Family.join('spouse', 'wrong passphrase', fileId)).rejects.toThrow('sandi salah')
  await expect(Family.join('reader', pass, fileId)).rejects.toThrow('Editor')
  await expect(Family.join('outsider', pass, fileId)).rejects.toThrow('Editor')
  await expect(Family.join('expired', pass, fileId)).rejects.toThrow('Sesi Google')
  await expect(created.session.sync(device())).rejects.toThrow('tidak cocok')
  await expect(new Drive('owner', pass).sync(linked(first, created.data))).rejects.toThrow(
    'keluarga',
  )
  cloud.text = 'unrelated document'
  cloud.revision++
  await expect(Family.join('spouse', pass, fileId)).rejects.toThrow('bukan buku keluarga')
  expect(cloud.writes).toBe(1)
}, 15000)
it('merges offline edits by ID and asks for a decision on competing updates and deletes', () => {
  const old = expense('old'),
    one = expense('one'),
    two = expense('two')
  const base = { ...book, entries: [old] },
    a = { ...book, entries: [one] },
    b = { ...book, entries: [old, two] }
  const c = { ...book, entries: [{ ...old, amount: 96 }] }
  expect(mergeBooks(base, a, b)?.entries).toEqual([two, one])
  expect(mergeBooks(base, a, c)).toBeUndefined()
  expect(mergeBooks(base, c, { ...book, entries: [{ ...old, amount: 288 }] })).toBeUndefined()
  expect(mergeBooks(base, c, c)).toEqual(c)
  expect(mergeBooks(base, empty(), b)).toBeUndefined()
})
it('checks revisions and converges after two users race to write different entries', async () => {
  const first = device(),
    second = device()
  const a = await Family.create('owner', pass, first),
    b = await Family.join('spouse', pass, fileId)
  const phone = change(linked(second, b.data), { ...book, entries: [expense('Phone')] })
  const laptop = change(linked(first, a.data), { ...book, entries: [expense('Laptop')] })
  const outcomes = await Promise.allSettled([a.session.sync(laptop), b.session.sync(phone)])
  expect(outcomes.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected'])
  expect(cloud.writes).toBe(2)
  const win = outcomes[0].status === 'fulfilled' ? 0 : 1
  const loser = [b, a][win].session,
    local = [phone, laptop][win]
  const { merge } = await loser.sync(local)
  expect(merge?.book.entries.map((e) => e.name).sort()).toEqual(['Laptop', 'Phone'])
  const merged = change(local, merge!.book, merge!.other)
  const upload = await loser.sync(merged)
  expect(upload.adopt?.book).toEqual(merged.book)
  const reconnected = Family.reconnect('owner', pass, fileId)
  const { adopt } = await reconnected.sync([laptop, phone][win])
  expect(adopt?.book.entries).toEqual(merged.book.entries)
  expect(cloud.writes).toBe(3)
  const newer = linked(first, adopt!)
  const edit = (amount: number) => ({
    ...newer.book,
    entries: newer.book.entries.map((e) => ({ ...e, amount })),
  })
  await reconnected.sync(change(newer, edit(456)))
  const conflict = await b.session.sync(change(linked(second, adopt!), edit(345)))
  expect(conflict.conflict).toHaveLength(2)
  expect(cloud.writes).toBe(4)
}, 20000)
