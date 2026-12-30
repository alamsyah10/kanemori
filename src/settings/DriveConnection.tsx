import type { FamilySetup } from '../app/navigation'
import { message, t } from '../i18n'
import { useState, useEffect, useRef } from 'react'
import { Cloud, Eye, EyeOff } from 'lucide-react'
import { type Local } from '../storage'
import type { Sync } from '../sync/useSync'
import { Drive, authorize, prepareGoogle } from '../sync/drive'
import { Family, familyScope } from '../sync/family'
import { pickDocument } from '../sync/picker'
import type { SettingsAction } from './Settings'
import { driveDefaults, validClient, validProject } from './driveConfig'

const defaults = driveDefaults({
  VITE_GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID,
  VITE_GOOGLE_PROJECT_NUMBER: import.meta.env.VITE_GOOGLE_PROJECT_NUMBER,
  VITE_GOOGLE_PICKER_KEY: import.meta.env.VITE_GOOGLE_PICKER_KEY,
})
export type ConnectionProps = {
  setup?: FamilySetup
  invitedId?: string
  local: Local
  sync: Sync
  busy: boolean
  runAction: SettingsAction
  hasImport: boolean
}

export function DriveConnection({
  local,
  sync,
  busy,
  runAction,
  hasImport,
  setup,
  invitedId,
}: ConnectionProps) {
  const [client, setClient] = useState(
    () => defaults.client || localStorage.getItem('kanemori.client') || '',
  )
  const [key, setKey] = useState(
    () => defaults.key || localStorage.getItem('kanemori.picker') || '',
  )
  const [project, setProject] = useState(
    () => defaults.project || localStorage.getItem('kanemori.project') || '',
  )
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [choice, setChoice] = useState('private')
  const mode = local.family ? 'reconnect' : (setup ?? choice)
  const join = mode === 'join'
  const manual = !defaults.client || (join && (!defaults.key || !defaults.project))
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function start() {
    setError('')
    if (!validClient(client)) throw Error('Masukkan OAuth client ID untuk aplikasi web.')
    if (join && (!key.trim() || !validProject(project)))
      throw Error('Isi API key Google Picker dan Project number dari proyek Google yang sama.')
    if (password.length < 12) throw Error('Gunakan frasa sandi Drive minimal 12 karakter.')

    // Load Google only after an explicit request. Slow connections can outlast
    // the browser's permission to open a popup from the original click.
    if (mode === 'create' && !confirm(t('confirmFamily'))) return
    if (!window.google?.accounts?.oauth2) {
      await prepareGoogle()
      if (!mounted.current) return
      if (!navigator.userActivation?.isActive) {
        setError('Google siap. Tekan tombol sekali lagi untuk melanjutkan.')
        return
      }
    }
    const token = await authorize(client, mode === 'private' ? undefined : familyScope)
    if (!mounted.current) return
    if (!defaults.client) localStorage.setItem('kanemori.client', client.trim())
    if (mode === 'private') sync.connect(new Drive(token, password))
    else if (local.family) sync.connect(Family.reconnect(token, password, local.family.documentId))
    else {
      let linked
      if (mode === 'create') linked = await Family.create(token, password, local)
      else {
        const documentId = await pickDocument(token, key.trim(), project.trim(), invitedId)
        if (!documentId || !mounted.current) return
        linked = await Family.join(token, password, documentId)
        if (!mounted.current) return
        const book = linked.data.book
        if (
          !confirm(
            t('confirmJoin', {
              accounts: book.accounts.length,
              entries: book.entries.length,
              localAccounts: local.book.accounts.length,
              localEntries: local.book.entries.length,
            }),
          )
        )
          return
        if (!defaults.key) localStorage.setItem('kanemori.picker', key.trim())
        if (!defaults.project) localStorage.setItem('kanemori.project', project.trim())
      }
      if (!mounted.current) return
      await sync.attach(linked.session, linked.data)
    }
    setPassword('')
  }
  const buttonLabel = local.family
    ? t('reconnect')
    : join
      ? invitedId
        ? t('acceptInvite')
        : t('pickBook')
      : mode === 'create'
        ? t('createBook')
        : t('connect')
  return (
    <div className="drive-options">
      {!local.family && !setup && (
        <label>
          {t('syncMode')}
          <select
            disabled={busy}
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value)
              setPassword('')
              setVisible(false)
              setError('')
            }}
          >
            <option value="private">{t('privateMode')}</option>
            <option value="create">{t('createMode')}</option>
            <option value="join">{t('joinMode')}</option>
          </select>
        </label>
      )}
      {join || mode === 'create' ? (
        <div className="family-guide">
          <ol>
            <li>{join ? t('joinHint') : t('createHint')}</li>
            <li>
              {invitedId ? t('invitationStep') : join ? t('pickOriginal') : t('inviteAfterSync')}
            </li>
          </ol>
          <p>{join ? t('joinWarning') : t('createWarning')}</p>
        </div>
      ) : (
        <p>{local.family ? t('familyHint') : t('privateHint')}</p>
      )}
      {manual && (
        <fieldset className="drive-manual">
          <legend>{t('manualDrive')}</legend>
          <small>{t('secretHint')}</small>
          {!defaults.client && (
            <label>
              {t('clientID')}
              <input
                disabled={busy}
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="….apps.googleusercontent.com"
              />
            </label>
          )}
          {join && !defaults.project && (
            <label>
              {t('project')}
              <input
                inputMode="numeric"
                disabled={busy}
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder={t('projectHint')}
              />
            </label>
          )}
          {join && !defaults.key && (
            <label>
              {t('pickerKey')}
              <input
                autoComplete="off"
                disabled={busy}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={t('keyHint')}
              />
            </label>
          )}
        </fieldset>
      )}
      <label htmlFor="drive-pass">{t('drivePass')}</label>
      <div className="drive-pass">
        <input
          id="drive-pass"
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          disabled={busy}
          value={password}
          placeholder={t('passHint')}
          aria-describedby="drive-hint"
          onChange={(e) => {
            setPassword(e.target.value)
            setError('')
          }}
        />
        <button
          type="button"
          aria-label={visible ? t('hidePass') : t('showPass')}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      <small id="drive-hint">{t('drivePassHint')}</small>
      {error && (
        <div role="alert" className="notice">
          {message(error)}
        </div>
      )}
      <button
        className="primary"
        disabled={busy || hasImport}
        onClick={() => runAction(start, setError)}
      >
        <Cloud />
        {busy ? t('busy') : buttonLabel}
      </button>
      {local.family && !setup && (
        <details>
          <summary>{t('linkSettings')}</summary>
          <p>{t('switchHint')}</p>
          <button className="secondary" disabled={busy} onClick={() => runAction(sync.detach)}>
            {t('unlink')}
          </button>
        </details>
      )}
    </div>
  )
}
