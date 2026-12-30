import { remoteSnapshot, type SyncProvider, type SyncResult } from './provider'
import { validate } from '../domain'
import { covers, latest, lock, unlock, type Local, type Snapshot } from '../storage'

type Auth = { access_token?: string; error?: string }
type Google = {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string
        scope: string
        include_granted_scopes: boolean
        callback: (r: Auth) => void
        error_callback: () => void
      }) => { requestAccessToken: () => void }
    }
  }
}
declare global {
  interface Window {
    google?: Google
  }
}
const scope = 'https://www.googleapis.com/auth/drive.appdata'
export function prepareGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    const fail = () => {
      script.remove()
      reject(Error('Google tidak dapat dimuat. Cek jaringan.'))
    }
    script.onerror = fail
    script.onload = () => (window.google?.accounts?.oauth2 ? resolve() : fail())
    document.head.append(script)
  })
}

export function authorize(client: string, access = scope) {
  return new Promise<string>((resolve, reject) => {
    const fail = () => reject(Error('Akses Google dibatalkan atau diblokir.'))
    window
      .google!.accounts.oauth2.initTokenClient({
        client_id: client.trim(),
        scope: access,
        include_granted_scopes: false,
        callback: (r) => (r.access_token ? resolve(r.access_token) : fail()),
        error_callback: fail,
      })
      .requestAccessToken()
  })
}
const root = 'https://www.googleapis.com/drive/v3/files'
const upload = 'https://www.googleapis.com/upload/drive/v3/files'
const pattern = /^kanemori-v1-[a-f0-9-]{36}\.json$/
type FileInfo = { id: string; name: string; version: string }
// Each installation writes only its own encrypted file. The vector clock makes
// concurrent offline edits explicit, even when device clocks disagree.
export class Drive implements SyncProvider {
  readonly pollIntervalMs = 60_000
  private cache = new Map<string, { version: string; snapshot: Snapshot }>()
  constructor(
    private token: string,
    private password: string,
  ) {}
  private async api(url: string, init: RequestInit = {}) {
    const res = await fetch(url, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
      headers: { ...init.headers, Authorization: 'Bearer ' + this.token },
    })
    if (!res.ok)
      throw Error(
        res.status === 401
          ? 'Sesi Google berakhir. Sambungkan kembali.'
          : 'Google Drive tidak dapat diakses (' + res.status + '). Coba lagi.',
      )
    return res.json()
  }
  async sync(local: Local): Promise<SyncResult> {
    if (local.mode !== 'personal') throw Error('Sinkronisasi hanya untuk data pribadi.')
    if (local.family) throw Error('Buku ini masih terhubung ke Drive keluarga.')
    const files: FileInfo[] = []
    let pageToken = ''
    do {
      const params = new URLSearchParams({
        spaces: 'appDataFolder',
        q: "trashed = false and name contains 'kanemori-v1-'",
        fields: 'nextPageToken,files(id,name,version)',
        pageSize: '100',
      })
      if (pageToken) params.set('pageToken', pageToken)
      const page = await this.api(root + '?' + params)
      files.push(...page.files.filter((f: FileInfo) => pattern.test(f.name)))
      pageToken = page.nextPageToken
    } while (pageToken)
    const versions: Snapshot[] = []
    for (const file of files) {
      let cached = this.cache.get(file.id)
      if (!cached || cached.version !== file.version) {
        const data = remoteSnapshot.parse(
          await unlock(
            await this.api(root + '/' + encodeURIComponent(file.id) + '?alt=media'),
            this.password,
          ),
        )
        cached = { version: file.version, snapshot: { ...data, book: validate(data.book) } }
        this.cache.set(file.id, cached)
      }
      versions.push(cached.snapshot)
    }
    const heads = latest([local, ...versions])
    if (heads.length > 1) return { conflict: heads }
    if (heads[0] !== local) return { adopt: heads[0] }
    if (!Object.keys(local.clock).length || versions.some((v) => covers(v.clock, local.clock)))
      return {}
    const { book, clock, updated } = local
    const body = JSON.stringify(await lock({ book, clock, updated }, this.password))
    const name = 'kanemori-v1-' + local.device + '.json'
    const existing = files.find((f) => f.name === name)
    if (existing) {
      await this.api(upload + '/' + encodeURIComponent(existing.id) + '?uploadType=media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    } else {
      const boundary = 'kanemori-' + crypto.randomUUID()
      const meta = JSON.stringify({
        name,
        parents: ['appDataFolder'],
        mimeType: 'application/json',
      })
      const part = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'
      await this.api(upload + '?uploadType=multipart', {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body: part + meta + '\r\n' + part + body + '\r\n--' + boundary + '--\r\n',
      })
    }
    return {}
  }
}
