import { MemberList } from './MemberList'
import { invitationURL } from '../sync/invitation'
import { useEffect, useRef, useState } from 'react'
import { Link2, UserPlus, RefreshCw } from 'lucide-react'
import { t } from '../i18n'
import { type FamilySharing, type Member, SharingError } from '../sync/familySharing'

type Props = { sharing: FamilySharing; ready: boolean }

function InvitationLink({ documentId }: { documentId: string }) {
  const [state, setState] = useState<'copied' | 'manual'>()
  const link = invitationURL(location.href, documentId)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setState('copied')
    } catch {
      setState('manual')
    }
  }
  return (
    <>
      <button type="button" className="secondary" onClick={copy}>
        <Link2 aria-hidden="true" />
        {t('copyJoin')}
      </button>
      {state === 'manual' && (
        <label>
          {t('copyManually')}
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <small aria-live="polite">{state === 'copied' ? t('copiedJoin') : t('linkHint')}</small>
    </>
  )
}

export function FamilyAccess({ sharing, ready }: Props) {
  const [members, setMembers] = useState<Member[] | null>()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const current = useRef<AbortController | null>(null)

  async function refresh(change?: (signal: AbortSignal) => Promise<string>) {
    if (current.current) return
    const task = new AbortController()
    current.current = task
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      if (change) {
        const result = await change(task.signal)
        if (task.signal.aborted) return
        setFeedback(result)
      }
      const list = await sharing.access(task.signal)
      if (!task.signal.aborted) setMembers(list)
    } catch (e) {
      if (!task.signal.aborted) {
        setError(t(e instanceof SharingError ? e.key : 'sharingFailed'))
        if (!(e instanceof SharingError && ['invalidEmail', 'existingAccess'].includes(e.key)))
          setMembers(undefined)
      }
    } finally {
      if (current.current === task) {
        current.current = null
        setBusy(false)
      }
    }
  }
  useEffect(() => {
    void refresh()
    return () => {
      current.current?.abort()
      current.current = null
    }
  }, [sharing])

  function invite() {
    const address = email.trim()
    if (!address || !ready || busy || !members) return
    if (!confirm(t('confirmInvite', { email: address }))) return
    void refresh(async (signal) => {
      await sharing.invite(address, signal)
      if (!signal.aborted) setEmail('')
      return t('invitedEditor', { email: address })
    })
  }

  function revoke(member: Member) {
    if (!ready || busy || !members || !member.emailAddress) return
    const email = member.emailAddress
    if (!confirm(t('confirmRevoke', { email }))) return
    void refresh(async (signal) => {
      await sharing.revoke(member, signal)
      return t('revokedEditor', { email })
    })
  }

  return (
    <div className="family-access" aria-busy={busy}>
      {members && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            invite()
          }}
        >
          <h3>
            <UserPlus size={17} aria-hidden="true" />
            {t('inviteFamily')}
          </h3>
          <label>
            {t('familyEmail')}
            <input
              type="email"
              required
              maxLength={254}
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="off"
              placeholder="name@example.com"
              value={email}
              disabled={busy}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <small>
            {t('inviteHint')} {t('sharePhrase')}
          </small>
          <button className="primary" disabled={busy || !ready || !email.trim()}>
            {t('sendInvite')}
          </button>
        </form>
      )}
      {members === null && <small>{t('ownerOnly')}</small>}
      {busy && <small aria-live="polite">{t('busy')}</small>}
      {feedback && (
        <div className="invite-success" aria-live="polite">
          {feedback}
        </div>
      )}
      {members && (
        <>
          <InvitationLink documentId={sharing.documentId} />
          <MemberList members={members} disabled={busy || !ready} revoke={revoke} />
        </>
      )}
      {error && <div role="alert">{error}</div>}
      {members !== null && (
        <>
          <button className="secondary" disabled={busy} onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" />
            {t('reloadAccess')}
          </button>
          <a
            href={
              'https://docs.google.com/document/d/' +
              encodeURIComponent(sharing.documentId) +
              '/edit'
            }
            target="_blank"
            rel="noreferrer"
          >
            {t('openDoc')}
          </a>
        </>
      )}
    </div>
  )
}
