import { useEffect, useState, useRef } from 'react'
import { Drive, authorize, prepareGoogle } from './drive'
import { type Local, type Snapshot, commit, read, download, lock, unlock } from './storage'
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
  const [drive, connect] = useState<Drive>(),
    [status, say] = useState('Lokal'),
    [conflicts, setConflict] = useState<Snapshot[]>([])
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
    if (!drive || local.mode === 'demo' || busy.current || paused || conflicts.length) return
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
      const { adopt, conflict } = await drive.sync(local)
      if (active.current !== drive || latest.current !== local || stop.current) return
      if (conflict) {
        setConflict(conflict)
        say('Konflik data')
        return
      }
      if (adopt) update(await commit(local, adopt.book, adopt))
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
    }
  }
  useEffect(() => {
    if (!drive || paused || conflicts.length) return
    const timeout = setTimeout(sync, 1000)
    const onFocus = () => {
      if (!document.hidden) sync()
    }
    const timer = setInterval(onFocus, 60000)
    window.addEventListener('online', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearTimeout(timeout)
      clearInterval(timer)
      window.removeEventListener('online', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [drive, local, paused, conflicts])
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
  return { drive, status, connect, disconnect, sync, conflicts, resolve }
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
    const token = await authorize(client)
    localStorage.setItem(clientKey, client.trim())
    sync.connect(new Drive(token, password))
    setPassword('')
  }
  return (
    <div className="tools">
      {err && (
        <div role="alert" className="notice">
          {err}
        </div>
      )}
      <h3>{personal ? 'Data pribadi' : 'Data contoh'}</h3>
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
            disabled={busy || !!sync.drive}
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
          {sync.drive ? 'Putuskan Drive sebelum impor. ' : ''}Menerima JSON Kanemori, Excel
          Kanemori, atau Kalender Keuangan v2. Impor mengganti seluruh buku pribadi di perangkat
          ini.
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
              disabled={busy || !!sync.drive}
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
          <p>{sync.status}</p>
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
                    Ada perubahan terpisah. Unduh salinan JSON tiap versi sebelum memilih. Salinan
                    ini tidak terenkripsi.
                  </p>
                  {sync.conflicts.map((v, i) => (
                    <div key={i}>
                      <p>
                        {v === local ? 'Perangkat ini' : 'Versi ' + (i + 1)} •{' '}
                        {new Date(v.updated).toLocaleString('id-ID')} • {v.book.entries.length}{' '}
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
              <label>
                Google OAuth Client ID
                <input
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  placeholder="….apps.googleusercontent.com"
                />
              </label>
              <p>
                Gunakan proyek Google, akun dan frasa sandi yang sama di dua perangkat. Isi frasa
                sandi di atas. Hubungkan perangkat kedua dari buku pribadi kosong. Lihat README
                untuk penyiapan.
              </p>
              <button
                className="secondary"
                disabled={busy || !!incoming}
                onClick={() => action(start)}
              >
                <Cloud />
                {ready ? 'Hubungkan dan sinkronkan' : 'Muat login Google'}
              </button>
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
