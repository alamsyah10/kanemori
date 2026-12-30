import { validDocumentId } from './invitation'
import { FamilySharing } from './familySharing'
import { remoteSnapshot, type SyncProvider, type SyncResult } from './provider'
import { gzipSync, gunzipSync, strFromU8, strToU8 } from 'fflate'
import { validate } from '../domain'
import { mergeBooks } from './merge'
import { covers, lock, unlock, type Local, type Snapshot } from '../storage'

export const familyScope = 'https://www.googleapis.com/auth/drive.file'
const api = 'https://docs.googleapis.com/v1/documents'
const marker = 'KANEMORI-FAMILY-1\n'
const maxText = 800_000
const maxBook = 12_000_000
type BodyPart = {
  endIndex: number
  sectionBreak?: unknown
  paragraph?: { elements: { textRun?: { content: string } }[] }
}
type Doc = { documentId: string; revisionId?: string; body?: { content: BodyPart[] } }
type State = { revision: string; end: number; snapshot: Snapshot }
const snapshot = ({ book, clock, updated }: Snapshot): Snapshot => ({ book, clock, updated })
function checkId(id: string) {
  if (!validDocumentId(id)) throw Error('ID dokumen keluarga tidak valid.')
  return id
}
function content(doc: Doc) {
  const parts = doc.body?.content
  const invalid = Error('Dokumen tidak sesuai. Pilih buku yang dibuat melalui Kanemori.')
  if (!parts?.length) throw invalid
  let text = ''
  for (const [i, part] of parts.entries()) {
    if (i === 0 && part.sectionBreak) continue
    if (!part.paragraph) throw invalid
    for (const entry of part.paragraph.elements) {
      if (!entry.textRun) throw invalid
      text += entry.textRun.content
    }
  }
  const end = parts[parts.length - 1].endIndex - 1
  if (!text.endsWith('\n') || end !== text.length || end > maxText + 1) throw invalid
  // The Docs API keeps one final newline, outside the editable range.
  return { text: text.slice(0, -1), end }
}
async function seal(id: string, data: Snapshot, password: string) {
  const raw = strToU8(JSON.stringify(snapshot(data)))
  if (raw.length > maxBook) throw Error('Buku terlalu besar. Ekspor JSON untuk mencadangkannya.')
  const payload = btoa(strFromU8(gzipSync(raw), true))
  const box = await lock({ id, payload }, password)
  const text =
    marker +
    JSON.stringify(box)
      .match(/.{1,4000}/g)!
      .join('\n')
  if (text.length > maxText)
    throw Error('Kapasitas buku keluarga tercapai. Cadangkan JSON. Data lokal tetap tersimpan.')
  return text
}
async function open(id: string, text: string, password: string): Promise<Snapshot> {
  if (!text.startsWith(marker))
    throw Error('Ini bukan buku keluarga Kanemori. Pilih dokumen asli dari Drive.')
  const box = JSON.parse(text.slice(marker.length).replaceAll('\n', ''))
  const data = await unlock(box, password)
  if (data?.id !== id || typeof data.payload !== 'string')
    throw Error('Pilih dokumen keluarga asli, bukan salinannya.')
  const raw = gunzipSync(strToU8(atob(data.payload), true), { out: new Uint8Array(maxBook + 1) })
  if (raw.length > maxBook) throw Error('Buku terlalu besar.')
  const parsed = remoteSnapshot.parse(JSON.parse(strFromU8(raw)))
  if (!Object.keys(parsed.clock).length) throw Error('Versi buku tidak valid.')
  return { ...parsed, book: validate(parsed.book) }
}
export class Family implements SyncProvider {
  readonly pollIntervalMs = 30_000
  private cache?: State
  sharing?: FamilySharing
  private constructor(
    private token: string,
    private password: string,
    readonly documentId: string,
  ) {
    checkId(documentId)
  }
  static reconnect(token: string, password: string, id: string) {
    return new Family(token, password, id)
  }
  private static async request(token: string, path: string, body?: unknown): Promise<Doc> {
    const res = await fetch(api + path, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
      headers: {
        Authorization: 'Bearer ' + token,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 401) throw Error('Sesi Google berakhir. Sambungkan kembali.')
    if (res.status === 403 || res.status === 404)
      throw Error(
        'Periksa akun Google, izin Editor, Google Docs API dan akses dokumen melalui pemilih Drive.',
      )
    if (res.status === 400 && path.endsWith(':batchUpdate'))
      throw Error(
        'Penulisan ditolak. Versi Drive mungkin berubah. Sinkronkan lagi. Perubahan lokal tetap tersimpan.',
      )
    if (!res.ok) throw Error('Google Docs tidak dapat diakses (' + res.status + '). Coba lagi.')
    return res.json()
  }
  static async create(token: string, password: string, local: Local) {
    if (local.mode !== 'personal' || local.family)
      throw Error('Gunakan buku pribadi yang belum terhubung.')
    if (password.length < 12) throw Error('Gunakan frasa sandi minimal 12 karakter.')
    const doc = await Family.request(token, '', { title: 'Kanemori • Keluarga' })
    const session = new Family(token, password, doc.documentId)
    const fresh = await session.get()
    const { text, end } = content(fresh)
    if (text !== '') throw Error('Dokumen baru sudah berubah. Periksa Drive.')
    const data = snapshot(local)
    if (!Object.keys(data.clock).length) data.clock = { [local.device]: 1 }
    await session.write(fresh.revisionId!, end, data)
    session.sharing = new FamilySharing(token, session.documentId)
    return { session, data }
  }
  static async join(token: string, password: string, id: string) {
    const session = new Family(token, password, id)
    const data = (await session.load()).snapshot
    return { session, data }
  }
  private async get(onlyRevision = false) {
    const d = await Family.request(
      this.token,
      '/' +
        this.documentId +
        (onlyRevision ? '?fields=revisionId' : '?fields=documentId,revisionId,body(content)'),
    )
    if (!d.revisionId) throw Error('Akun ini memerlukan izin Editor pada dokumen keluarga.')
    if (!onlyRevision && d.documentId !== this.documentId) throw Error('Dokumen tidak cocok.')
    return d
  }
  private async load(): Promise<State> {
    if (this.cache && (await this.get(true)).revisionId === this.cache.revision) return this.cache
    const doc = await this.get()
    const { text, end } = content(doc)
    const data = await open(this.documentId, text, this.password)
    this.sharing ??= new FamilySharing(this.token, this.documentId)
    return (this.cache = { revision: doc.revisionId!, end, snapshot: data })
  }
  private async write(revision: string, end: number, data: Snapshot) {
    const text = await seal(this.documentId, data, this.password)
    const requests = []
    if (end > 1) requests.push({ deleteContentRange: { range: { startIndex: 1, endIndex: end } } })
    requests.push({ insertText: { location: { index: 1 }, text } })
    // Google applies this entire batch or rejects it if another editor won.
    // After an ambiguous network error, read the server before any retry.
    this.cache = undefined
    await Family.request(this.token, '/' + this.documentId + ':batchUpdate', {
      writeControl: { requiredRevisionId: revision },
      requests,
    })
  }
  async sync(local: Local): Promise<SyncResult> {
    if (local.mode !== 'personal' || local.family?.documentId !== this.documentId)
      throw Error('Buku keluarga tidak cocok.')
    const { revision, end, snapshot: other } = await this.load()
    const base = local.family.base
    if (!covers(other.clock, base.clock) || !covers(local.clock, base.clock))
      throw Error('Riwayat buku berubah. Cadangkan JSON dan periksa versi dokumen di Drive.')
    if (covers(other.clock, local.clock)) {
      if (covers(local.clock, other.clock)) {
        if (JSON.stringify(local.book) !== JSON.stringify(other.book))
          throw Error('Isi versi tidak cocok. Periksa cadangan.')
        if (covers(base.clock, other.clock)) return {}
      }
      return { adopt: other }
    }
    if (covers(local.clock, other.clock)) {
      const data = snapshot(local)
      await this.write(revision, end, data)
      return { adopt: data }
    }
    const merged = mergeBooks(base.book, local.book, other.book)
    if (!merged) return { conflict: [local, other] }
    // Persist the merged result locally first. The next pass uploads it with
    // a fresh revision check, even after a reload or a network interruption.
    return { merge: { book: merged, other } }
  }
}
