import { useEffect, useState, useRef } from 'react'
import { Family, familyScope, type Result } from './family'
import { pickDocument } from './picker'
import { Drive, authorize, prepareGoogle } from './drive'
import { type Local, type Snapshot, covers, commit, read, download, lock, unlock } from './storage'
import { type Book, validate, today } from './domain'
import {
  Cloud,
  CloudOff,
  FileSpreadsheet,
  Download,
  Upload,
  RefreshCw,
  LockKeyhole,
} from 'lucide-react'

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Terjadi kesalahan.')
const clientKey = 'kanemori.client'
export function useSync(local: Local, update: (l: Local) => void, paused: boolean) {
  const [drive, connect] = useState<Drive | Family>(),
    [status, say] = useState('Lokal'),
    [conflicts, setConflict] = useState<Snapshot[]>([])
  const [cycle, setCycle] = useState(0)
  const rerun = useRef(false)
  const busy = useRef(false),
    latest = useRef(local),
    active = useRef(drive),
    stop = useRef(paused)
  latest.current = local
  active.current = drive
  stop.current = paused
  const disconnect = () => {
    active.current = undefined
    connect(undefined)
    say('Lokal')
    setConflict([])
  }
  async function sync() {
    if (!drive || local.mode === 'demo' || paused || conflicts.length) return
    if (busy.current) {
      rerun.current = true
      return
    }
    if (!navigator.onLine) {
      say('Offline')
      return
    }
    busy.current = true
    say('Menyinkronkan…')
    try {
      // A tab must still own the current revision when it starts syncing.
      if (active.current !== drive || latest.current !== local || stop.current) return
      const actual = await read('personal')
      if (actual.rev !== local.rev) throw Error('Data berubah di tab lain. Muat ulang.')
      const { adopt, conflict, merge }: Result = await drive.sync(local)
      if (active.current !== drive || latest.current !== local || stop.current) return
      if (conflict) {
        setConflict(conflict)
        say('Konflik data')
        return
      }
      if (merge && local.family) {
        const family = { ...local.family, base: merge.other }
        update(await commit({ ...local, family }, merge.book, undefined, [merge.other.clock]))
        say('Menyinkronkan…')
        return
      }
      if (adopt) {
        const linked = local.family ? { ...local, family: { ...local.family, base: adopt } } : local
        update(await commit(linked, adopt.book, adopt))
      }
      say(
        'Tersinkron ' +
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      )
    } catch (e) {
      if (active.current === drive) {
        say(message(e))
        if (message(e).includes('Sesi Google')) connect(undefined)
      }
    } finally {
      busy.current = false
      if (rerun.current) {
        rerun.current = false
        setCycle((c) => c + 1)
      }
    }
  }
  useEffect(() => {
    if (!drive || paused || conflicts.length) return
    const timeout = setTimeout(sync, 1000)
    const onFocus = () => {
      if (!document.hidden) sync()
    }
    const timer = setInterval(onFocus, drive instanceof Family ? 30000 : 60000)
    window.addEventListener('online', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearTimeout(timeout)
      clearInterval(timer)
      window.removeEventListener('online', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [drive, local, paused, conflicts, cycle])
  async function resolve(chosen: Snapshot) {
    if (
      !confirm('Gunakan versi ini di semua perangkat? Cadangkan versi lain dahulu jika diperlukan.')
    )
      return
    try {
      update(
        await commit(
          local,
          chosen.book,
          undefined,
          conflicts.map((c) => c.clock),
        ),
      )
      setConflict([])
    } catch (e) {
      say(message(e))
    }
  }
  async function attach(session: Family, data: Snapshot) {
    if (latest.current !== local || local.family || local.mode !== 'personal')
      throw Error('Data lokal berubah. Coba lagi.')
    const family = { documentId: session.documentId, base: data }
    update(await commit({ ...local, family }, data.book, data))
    connect(session)
    say('Menyinkronkan…')
  }
  async function detach() {
    if (drive || busy.current || !local.family) return
    if (
      !confirm(
        'Lepas tautan di perangkat ini? Data lokal tetap ada. Perubahan yang belum tersinkron tidak akan dikirim. Izin Google Drive tetap sama.',
      )
    )
      return
    update(await commit({ ...local, family: undefined }, local.book))
    say('Lokal')
  }
  const pending = drive && local.family && !covers(local.family.base.clock, local.clock)
  const displayed = pending && status.startsWith('Tersinkron') ? 'Menyinkronkan…' : status
  return { drive, status: displayed, connect, disconnect, sync, conflicts, resolve, attach, detach }
}
type Sync = ReturnType<typeof useSync>
export function Tools({
  local,
  apply,
  change,
  save,
  sync,
}: {
  local: Local
  apply: (b: Book) => Promise<void>
  change: () => void
  save: (b: Book) => Promise<boolean>
  sync: Sync
}) {
  const personal = local.mode === 'personal'
  const [password, setPassword] = useState(''),
    [client, setClient] = useState(
      localStorage.getItem(clientKey) || import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    ),
    [ready, prepared] = useState(!!window.google?.accounts)
  const [family, setFamily] = useState(!!local.family)
  const [key, setKey] = useState(
    localStorage.getItem('kanemori.picker') || import.meta.env.VITE_GOOGLE_PICKER_KEY || '',
  )
  const [project, setProject] = useState(
    localStorage.getItem('kanemori.project') || import.meta.env.VITE_GOOGLE_PROJECT_NUMBER || '',
  )
  const [join, setJoin] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const [err, report] = useState(''),
    [busy, progress] = useState(false),
    [day, setDay] = useState(local.book.payday)
  const [last, setLast] = useState(localStorage.getItem('kanemori.backup.' + local.mode))
  const [incoming, preview] = useState<Book>()
  async function action(fn: () => Promise<unknown>) {
    report('')
    progress(true)
    try {
      await fn()
    } catch (e) {
      report(message(e))
    } finally {
      progress(false)
    }
  }
  async function backup() {
    const data = password ? await lock(local.book, password) : local.book
    download(
      new Blob([JSON.stringify(data)], { type: 'application/json' }),
      'kanemori-' + local.mode + '-' + today() + (password ? '.locked' : '') + '.json',
    )
    localStorage.setItem('kanemori.backup.' + local.mode, today())
    setLast(today())
  }
  async function load(file: File) {
    preview(undefined)
    if (file.size > 12e6) throw Error('Ukuran maksimum berkas 12 MB.')
    if (file.name.toLowerCase().endsWith('.xlsx')) {
      preview(await (await import('./excel')).fromExcel(file))
      return
    }
    const obj = JSON.parse(await file.text())
    preview(validate(obj.format ? await unlock(obj, password) : obj))
  }
  async function start() {
    if (!client.trim().endsWith('.apps.googleusercontent.com'))
      throw Error('Masukkan OAuth client ID untuk aplikasi web.')
    if (password.length < 12) throw Error('Masukkan frasa sandi Drive minimal 12 karakter di atas.')
    if (!ready) {
      await prepareGoogle()
      prepared(true)
      return
    }
    const create = family && !local.family && !join
    const picking = family && !local.family && join
    if (picking && (!key.trim() || !/^\d+$/.test(project.trim())))
      throw Error('Isi API key Google Picker dan Project number dari proyek Google yang sama.')
    if (
      create &&
      !confirm(
        'Buat satu dokumen keluarga terenkripsi dari seluruh buku pribadi perangkat ini? Bagikan hanya kepada pasangan yang kamu percaya.',
      )
    )
      return
    const token = await authorize(client, family ? familyScope : undefined)
    if (!mounted.current) return
    localStorage.setItem(clientKey, client.trim())
    if (!family) sync.connect(new Drive(token, password))
    else if (local.family) sync.connect(Family.reconnect(token, password, local.family.documentId))
    else {
      let linked
      if (create) linked = await Family.create(token, password, local)
      else {
        const documentId = await pickDocument(token, key.trim(), project.trim())
        if (!documentId || !mounted.current) return
        linked = await Family.join(token, password, documentId)
        if (!mounted.current) return
        const book = linked.data.book
        if (
          !confirm(
            'Buka buku keluarga berisi ' +
              book.accounts.length +
              ' rekening dan ' +
              book.entries.length +
              ' catatan? Buku pribadi lokal akan digantikan. Cadangkan dahulu jika perlu.',
          )
        )
          return
        localStorage.setItem('kanemori.picker', key.trim())
        localStorage.setItem('kanemori.project', project.trim())
      }
      if (!mounted.current) return
      await sync.attach(linked.session, linked.data)
    }
    setPassword('')
  }
  const buttonLabel = !ready
    ? 'Muat login Google'
    : !family
      ? 'Hubungkan dan sinkronkan'
      : local.family
        ? 'Sambungkan kembali'
        : join
          ? 'Pilih buku di Drive'
          : 'Buat buku keluarga'
  return (
    <div className="tools">
      {err && (
        <div role="alert" className="notice">
          {err}
        </div>
      )}
      <h3>{local.family ? 'Buku keluarga' : personal ? 'Data pribadi' : 'Data contoh'}</h3>
      {local.family && !sync.drive && (
        <div className="notice">
          Perubahan hanya di perangkat ini. Isi frasa sandi, lalu sambungkan kembali di bagian
          Google Drive.
        </div>
      )}
      <p>
        {personal
          ? 'Catatan tersimpan di browser perangkat ini. Ekspor cadangan sebelum mengganti perangkat atau menghapus data situs.'
          : 'Kamu sedang mencoba buku terpisah dengan angka fiktif. Mulai buku pribadi kosong atau impor Excel di bawah.'}
      </p>
      <button className="secondary" onClick={change}>
        {personal ? 'Buka data contoh' : 'Buka data pribadi'}
      </button>
      <section className="rule">
        <h3>Siklus gaji</h3>
        <div className="row">
          <label>
            Tanggal gajian
            <select value={day} onChange={(e) => setDay(+e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={day === local.book.payday}
            onClick={() => save({ ...local.book, payday: day })}
          >
            Terapkan
          </button>
        </div>
      </section>
      <section className="rule">
        <h3>Cadangan dan impor</h3>
        <p>
          Ekspor JSON terakhir: {last || 'belum ada'}.{' '}
          {(!last || Date.now() - Date.parse(last) > 604800000) && 'Buat cadangan minggu ini.'}
        </p>
        <label>
          Frasa sandi untuk JSON atau Drive
          <input
            type="password"
            autoComplete="off"
            placeholder="Minimal 12 karakter untuk enkripsi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <p>
          Kosongkan untuk JSON biasa. Excel selalu tanpa enkripsi. Simpan frasa sandi sendiri,
          Kanemori tidak bisa memulihkannya.
        </p>
        <div className="actions">
          <button className="secondary" disabled={busy} onClick={() => action(backup)}>
            {password ? <LockKeyhole /> : <Download />}JSON
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              action(async () =>
                download(
                  await (await import('./excel')).toExcel(local.book),
                  'kanemori-' + today() + '.xlsx',
                ),
              )
            }
          >
            <FileSpreadsheet />
            Excel
          </button>
          <button
            className="primary"
            disabled={busy || !!sync.drive || !!local.family}
            onClick={() => document.getElementById('pick')?.click()}
          >
            <Upload />
            Impor
          </button>
        </div>
        <input
          id="pick"
          hidden
          type="file"
          accept=".xlsx,.json"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) action(() => load(f))
            e.target.value = ''
          }}
        />
        <p>
          {local.family
            ? 'Lepas tautan keluarga sebelum impor. '
            : sync.drive
              ? 'Putuskan Drive sebelum impor. '
              : ''}
          Menerima JSON Kanemori, Excel Kanemori, atau Kalender Keuangan v2. Impor mengganti seluruh
          buku pribadi di perangkat ini.
        </p>
        {incoming && (
          <div className="box">
            <b>Pratinjau impor</b>
            <p>
              {incoming.accounts.length} rekening, {incoming.entries.length} catatan. Hari gaji
              tanggal {incoming.payday}.
            </p>
            <button
              className="primary"
              disabled={busy || !!sync.drive || !!local.family}
              onClick={() => {
                if (
                  confirm(
                    'Ganti seluruh data pribadi lokal dengan berkas ini? Pastikan kamu sudah mencadangkan data lama.',
                  )
                )
                  action(() => apply(incoming))
              }}
            >
              Ganti data pribadi
            </button>
          </div>
        )}
      </section>
      {personal && (
        <section className="rule">
          <h3>Google Drive • opsional</h3>
          <p role="status">{sync.status}</p>
          {local.family && (
            <div className="box">
              <b>Kanemori • Keluarga</b>
              <p>
                Pemilik dapat membagikan dokumen ke Gmail pasangan sebagai Editor dengan akses umum
                Dibatasi. Jangan edit isi dokumen langsung.
              </p>
              <a
                href={
                  'https://docs.google.com/document/d/' +
                  encodeURIComponent(local.family.documentId) +
                  '/edit'
                }
                target="_blank"
                rel="noreferrer"
              >
                Buka dokumen untuk berbagi ↗
              </a>
            </div>
          )}
          {err && <div className="notice">{err}</div>}
          {sync.drive ? (
            <>
              <div className="actions">
                <button className="secondary" onClick={sync.sync}>
                  <RefreshCw />
                  Sinkronkan
                </button>
                <button className="secondary" onClick={sync.disconnect}>
                  <CloudOff />
                  Putuskan
                </button>
              </div>
              {sync.conflicts.length > 0 && (
                <div className="box">
                  <b>Pilih satu versi</b>
                  <p>
                    Pilihan ini berlaku untuk seluruh buku. Unduh JSON kedua versi sebelum memilih,
                    lalu catat ulang perubahan yang masih kurang. File unduhan ini tidak
                    terenkripsi.
                  </p>
                  {sync.conflicts.map((v, i) => (
                    <div key={i}>
                      <p>
                        {v === local
                          ? 'Perangkat ini'
                          : local.family
                            ? 'Drive keluarga'
                            : 'Versi ' + (i + 1)}{' '}
                        • {new Date(v.updated).toLocaleString('id-ID')} • {v.book.entries.length}{' '}
                        catatan
                      </p>
                      <div className="actions">
                        <button
                          className="secondary"
                          onClick={() =>
                            download(new Blob([JSON.stringify(v.book)]), 'versi-' + i + '.json')
                          }
                        >
                          Unduh
                        </button>
                        <button className="primary" onClick={() => sync.resolve(v)}>
                          Pilih versi ini
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="drive-options">
                {!local.family && (
                  <label>
                    Jenis sinkronisasi
                    <select
                      disabled={busy}
                      value={family ? (join ? 'join' : 'create') : 'private'}
                      onChange={(e) => {
                        setFamily(e.target.value !== 'private')
                        setJoin(e.target.value === 'join')
                        report('')
                      }}
                    >
                      <option value="private">Pribadi · satu akun Google</option>
                      <option value="create">Keluarga · buat buku baru</option>
                      <option value="join">Keluarga · gabung buku</option>
                    </select>
                  </label>
                )}
                <p>
                  {!family
                    ? 'Untuk perangkat dengan akun Google yang sama. Gunakan frasa sandi yang sama di tiap perangkat.'
                    : local.family
                      ? 'Gunakan akun Google yang diberi izin Editor dan frasa sandi keluarga.'
                      : join
                        ? 'Gunakan Gmail sendiri dan frasa sandi keluarga. Pilih dokumen yang sama di semua perangkat. Cadangkan data lokal sebelum bergabung.'
                        : 'Buat hanya sekali dari perangkat utama. Seluruh buku pribadi akan menjadi buku keluarga. Isi frasa sandi bersama di atas.'}
                </p>
                <label>
                  Google OAuth Client ID
                  <input
                    disabled={busy}
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    placeholder="….apps.googleusercontent.com"
                  />
                </label>
                {family && join && !local.family && (
                  <>
                    <label>
                      Project number
                      <input
                        inputMode="numeric"
                        disabled={busy}
                        value={project}
                        onChange={(e) => setProject(e.target.value)}
                        placeholder="Nomor proyek Google Cloud"
                      />
                    </label>
                    <label>
                      API key Google Picker
                      <input
                        autoComplete="off"
                        disabled={busy}
                        value={key}
                        onChange={(e) => setKey(e.target.value)}
                        placeholder="API key khusus browser"
                      />
                    </label>
                  </>
                )}
                <small>
                  Masukkan frasa sandi di bagian Cadangan dan impor. Jangan gunakan sandi Google
                  atau client secret.
                </small>
                <div className="actions">
                  <button
                    className="primary"
                    disabled={busy || !!incoming}
                    onClick={() => action(start)}
                  >
                    <Cloud />
                    {busy ? 'Memproses…' : buttonLabel}
                  </button>
                </div>
                {local.family && (
                  <details>
                    <summary>Pengaturan tautan</summary>
                    <p>
                      Untuk beralih buku, cadangkan JSON dan pastikan perubahan sudah tersinkron.
                    </p>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => action(sync.detach)}
                    >
                      Lepas tautan keluarga
                    </button>
                  </details>
                )}
              </div>
            </>
          )}
          <small>
            Drive menyimpan salinan terenkripsi. Sinkronisasi berjalan saat aplikasi terbuka dan
            sesi aktif. Setelah dimuat ulang atau sesi berakhir, hubungkan kembali.
          </small>
        </section>
      )}
    </div>
  )
}
