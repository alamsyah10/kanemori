import { useState } from 'react'
import { FileSpreadsheet, Download, Upload, LockKeyhole } from 'lucide-react'
import { type Book, today, validate } from '../domain'
import { type Local, lock, unlock, download } from '../storage'
import type { SettingsAction } from './Settings'

type BackupProps = {
  local: Local
  apply: (book: Book) => Promise<void>
  password: string
  setPassword: (password: string) => void
  incoming?: Book
  setIncoming: (book?: Book) => void
  busy: boolean
  runAction: SettingsAction
  connected: boolean
}

export function BackupSettings({
  local,
  apply,
  password,
  setPassword,
  incoming,
  setIncoming,
  busy,
  runAction,
  connected,
}: BackupProps) {
  const [last, setLast] = useState(localStorage.getItem('kanemori.backup.' + local.mode))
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
    setIncoming(undefined)
    if (file.size > 12e6) throw Error('Ukuran maksimum berkas 12 MB.')
    if (file.name.toLowerCase().endsWith('.xlsx')) {
      setIncoming(await (await import('../excel')).fromExcel(file))
      return
    }
    const obj = JSON.parse(await file.text())
    setIncoming(validate(obj.format ? await unlock(obj, password) : obj))
  }
  return (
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
        <button className="secondary" disabled={busy} onClick={() => runAction(backup)}>
          {password ? <LockKeyhole /> : <Download />}JSON
        </button>
        <button
          className="secondary"
          disabled={busy}
          onClick={() =>
            runAction(async () =>
              download(
                await (await import('../excel')).toExcel(local.book),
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
          disabled={busy || connected || !!local.family}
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
          if (f) runAction(() => load(f))
          e.target.value = ''
        }}
      />
      <p>
        {local.family
          ? 'Lepas tautan keluarga sebelum impor. '
          : connected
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
            disabled={busy || connected || !!local.family}
            onClick={() => {
              if (
                confirm(
                  'Ganti seluruh data pribadi lokal dengan berkas ini? Pastikan kamu sudah mencadangkan data lama.',
                )
              )
                runAction(() => apply(incoming))
            }}
          >
            Ganti data pribadi
          </button>
        </div>
      )}
    </section>
  )
}
