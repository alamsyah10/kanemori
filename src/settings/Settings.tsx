import { errorMessage } from '../errors'
import { useState } from 'react'
import type { Local } from '../storage'
import type { Book } from '../domain'
import { type Sync } from '../sync/useSync'
import { BackupSettings } from './BackupSettings'
import { DriveSettings } from './DriveSettings'

export type SettingsAction = (fn: () => Promise<unknown>) => Promise<void>
export function Settings({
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
  const [password, setPassword] = useState('')
  const [incoming, setIncoming] = useState<Book>()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [day, setDay] = useState(local.book.payday)
  async function runAction(fn: () => Promise<unknown>) {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="tools">
      {error && (
        <div role="alert" className="notice">
          {error}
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

      <BackupSettings
        {...{ local, apply, password, setPassword, incoming, setIncoming, busy, runAction }}
        connected={!!sync.drive}
      />
      {personal && (
        <DriveSettings
          {...{ local, sync, password, setPassword, busy, runAction, error, setError }}
          hasImport={!!incoming}
        />
      )}
    </div>
  )
}
