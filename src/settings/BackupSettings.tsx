import { fmt } from '../i18n/formatters'
import { t } from '../i18n'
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
      <h3>{t('backup')}</h3>
      <p>
        {t('latestJson', { date: last ? fmt(last, true) : t('none') })}{' '}
        {(!last || Date.now() - Date.parse(last) > 604800000) && t('backupWeek')}
      </p>
      <label>
        {t('passphrase')}
        <input
          type="password"
          autoComplete="off"
          placeholder={t('passHint')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <p>{t('passwordHint')}</p>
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
          {t('import')}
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
        {local.family ? t('unlinkImport') + ' ' : connected ? t('disconnectImport') + ' ' : ''}
        {t('importHelp')}
      </p>
      {incoming && (
        <div className="box">
          <b>{t('preview')}</b>
          <p>
            {t('importSummary', {
              accounts: incoming.accounts.length,
              entries: incoming.entries.length,
              day: incoming.payday,
            })}
          </p>
          <button
            className="primary"
            disabled={busy || connected || !!local.family}
            onClick={() => {
              if (confirm(t('confirmImport'))) runAction(() => apply(incoming))
            }}
          >
            {t('replaceData')}
          </button>
        </div>
      )}
    </section>
  )
}
