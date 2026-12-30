import type { FamilySetup } from '../app/navigation'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { t, message } from '../i18n'
import { errorMessage } from '../errors'
import { useState } from 'react'
import type { Local } from '../storage'
import type { Book } from '../domain'
import { type Sync } from '../sync/useSync'
import { BackupSettings } from './BackupSettings'
import { DriveSettings } from './DriveSettings'

export type SettingsAction = (
  fn: () => Promise<unknown>,
  onError?: (message: string) => void,
) => Promise<void>
export function Settings({
  local,
  apply,
  change,
  save,
  sync,
  setup,
  invitedId,
  close,
}: {
  setup?: FamilySetup
  invitedId?: string
  close: () => void
  local: Local
  apply: (b: Book) => Promise<void>
  change: () => void
  save: (b: Book) => Promise<boolean>
  sync: Sync
}) {
  const personal = local.mode === 'personal'
  const [incoming, setIncoming] = useState<Book>()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [day, setDay] = useState(local.book.payday)
  async function runAction(
    fn: () => Promise<unknown>,
    onError: (message: string) => void = setError,
  ) {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      onError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const drive = personal && (
    <DriveSettings {...{ local, sync, busy, runAction, setup, invitedId }} hasImport={!!incoming} />
  )
  if (setup) {
    return (
      <div className="tools">
        {drive}
        {local.family && (
          <button className="primary" onClick={close}>
            {t('done')}
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="tools">
      <LanguageSwitcher />
      {error && (
        <div role="alert" className="notice">
          {message(error)}
        </div>
      )}
      <h3>{local.family ? t('familyBook') : personal ? t('personalData') : t('demo')}</h3>
      {local.family && !sync.drive && <div className="notice">{t('localOnly')}</div>}
      <p>{personal ? t('personalHint') : t('demoHelp')}</p>
      <button className="secondary" onClick={change}>
        {personal ? t('openDemo') : t('openPersonal')}
      </button>
      <section className="rule">
        <h3>{t('cycle')}</h3>
        <div className="row">
          <label>
            {t('payday')}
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
            {t('apply')}
          </button>
        </div>
      </section>

      <BackupSettings
        {...{ local, apply, incoming, setIncoming, busy, runAction }}
        connected={!!sync.drive}
      />
      {drive}
      <section className="rule">
        <p>
          <a href="./?welcome" target="_blank" rel="noopener noreferrer">
            {t('aboutKanemori')}
          </a>
          {' · '}
          <a href="./privacy.html" target="_blank" rel="noopener noreferrer">
            Privacy Policy / Privasi / プライバシー
          </a>
          {' · '}
          <a href="./terms.html" target="_blank" rel="noopener noreferrer">
            Terms / Ketentuan / 利用規約
          </a>
        </p>
      </section>
    </div>
  )
}
