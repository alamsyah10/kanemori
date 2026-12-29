import Dexie, { type Table } from 'dexie'
import { type Book, empty, id, sample, validate } from './domain'

export type Clock = Record<string, number>
export type Snapshot = { book: Book; clock: Clock; updated: string }
export type Mode = 'demo' | 'personal'
export type FamilyLink = { documentId: string; base: Snapshot }
export type Local = Snapshot & { device: string; rev: number; mode: Mode; family?: FamilyLink }
class DB extends Dexie {
  books!: Table<Local, string>
  constructor() {
    super('kanemori-v1')
    this.version(1).stores({ books: 'mode' })
  }
}
const db = new DB()
// Older releases opened the demo without saving a mode. Inspect keys only:
// read() would create a ledger before the visitor had made a choice.
export async function savedMode(): Promise<Mode | undefined> {
  const preferred = localStorage.getItem('kanemori.mode')
  if (preferred === 'personal' || preferred === 'demo') return preferred
  if (!(await Dexie.exists(db.name))) return
  const modes = await db.books.toCollection().primaryKeys()
  if (modes.includes('demo')) return 'demo'
  if (modes.includes('personal')) return 'personal'
}

export async function read(mode: Mode) {
  return db.transaction('rw', db.books, async () => {
    const saved = await db.books.get(mode)
    if (saved) return { ...saved, book: validate(saved.book) }
    const row: Local = {
      mode,
      book: mode === 'demo' ? sample() : empty(),
      clock: {},
      device: id(),
      rev: 0,
      updated: new Date().toISOString(),
    }
    await db.books.add(row)
    return row
  })
}
export function combine(clocks: Clock[]) {
  const result: Clock = {}
  for (const c of clocks)
    for (const [key, n] of Object.entries(c)) result[key] = Math.max(result[key] || 0, n)
  return result
}
export const covers = (a: Clock, b: Clock) => Object.entries(b).every(([k, n]) => (a[k] || 0) >= n)
export function latest<T extends Snapshot>(list: T[]) {
  return list.filter(
    (a, i) =>
      !list.some(
        (b, j) => i !== j && covers(b.clock, a.clock) && (!covers(a.clock, b.clock) || j < i),
      ),
  )
}
export async function commit(current: Local, book: Book, adopt?: Snapshot, parents: Clock[] = []) {
  const changed = validate(book)
  return db.transaction('rw', db.books, async () => {
    const before = await db.books.get(current.mode)
    if (before?.rev !== current.rev)
      throw Error('Data berubah di tab lain. Muat ulang sebelum mengedit.')
    const clock = adopt?.clock ?? combine([current.clock, ...parents])
    if (!adopt) clock[current.device] = (clock[current.device] || 0) + 1
    const row = {
      ...current,
      book: changed,
      clock,
      rev: current.rev + 1,
      updated: adopt?.updated ?? new Date().toISOString(),
    }
    await db.books.put(row)
    return row
  })
}
const bytes = (v: Uint8Array) => btoa(Array.from(v, (x) => String.fromCharCode(x)).join(''))
const decode = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
const encoder = new TextEncoder()
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function lock(data: unknown, password: string) {
  if (password.length < 12) throw Error('Gunakan frasa sandi minimal 12 karakter.')
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await derive(password, salt),
    encoder.encode(JSON.stringify(data)),
  )
  return {
    format: 'kanemori-aes-1',
    salt: bytes(salt),
    iv: bytes(iv),
    ciphertext: bytes(new Uint8Array(ct)),
  }
}
export async function unlock(data: ReturnType<typeof JSON.parse>, password: string) {
  if (data?.format !== 'kanemori-aes-1') throw Error('Format berkas terenkripsi tidak dikenal.')
  try {
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(data.iv) },
      await derive(password, decode(data.salt)),
      decode(data.ciphertext),
    )
    return JSON.parse(new TextDecoder().decode(raw))
  } catch {
    throw Error('Frasa sandi salah atau berkas rusak. Data lokal tidak diubah.')
  }
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(blob)
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
