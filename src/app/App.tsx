import { readInvitation } from '../sync/invitation'
import { fmt } from '../i18n/formatters'
import { useTranslation } from 'react-i18next'
import { t, message } from '../i18n'
import { errorMessage } from '../errors'
import { useState, useEffect } from 'react'
import { Check, TriangleAlert } from 'lucide-react'
import { type Book, type Entry, blank, today, period, overview } from '../domain'
import { type Local, read, commit } from '../storage'
import { useAppUpdate } from '../updates'
import { useSync } from '../sync/useSync'
import { Calendar } from '../pages/Calendar'
import { Dashboard } from '../pages/Dashboard'
import { Reports } from '../pages/Reports'
import { Transactions } from '../pages/Transactions'
import { AppShell } from './AppShell'
import { AccountForm } from '../accounts/AccountForm'
import { AccountList } from '../accounts/AccountList'
import { EntryForm } from '../transactions/EntryForm'
import { BalanceBreakdown } from '../components/BalanceBreakdown'
import { GettingStarted } from '../components/GettingStarted'
import { Modal } from '../components/Modal'
import { Settings } from '../settings/Settings'
import { dialogTitle, PeriodPicker } from './dialogs'
import type { Page, Screen } from './navigation'

export function App({ initial }: { initial: Local }) {
  useTranslation()
  const [local, update] = useState(initial),
    [page, setPage] = useState<Page>('home'),
    [screen, open] = useState<Screen>(),
    [anchor, go] = useState(today()),
    [filter, setFilter] = useState(''),
    [error, warn] = useState(''),
    [toast, show] = useState(''),
    [hidden, hide] = useState(false)
  const sync = useSync(local, update, !!screen && screen.kind !== 'tools')
  const book = local.book,
    range = period(anchor, book.payday),
    report = overview(book, range),
    demo = local.mode === 'demo'
  const close = () => {
    warn('')
    open(undefined)
  }
  function visit(destination: Page, initialFilter = '') {
    setPage(destination)
    setFilter(initialFilter)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    warn('')
  }, [screen])
  const tools = () => open({ kind: 'tools' })
  useEffect(() => {
    function followInvitation() {
      const invitedId = readInvitation(location.hash)
      if (invitedId === undefined) return
      history.replaceState(history.state, '', location.pathname + location.search)
      if (!invitedId) return warn(t('badInvitation'))
      if (screen || demo || (sync.drive && !local.family)) return warn(t('inviteBusy'))
      if (local.family) {
        if (local.family.documentId !== invitedId) return warn(t('otherFamily'))
        return open({ kind: 'tools' })
      }
      open({ kind: 'tools', setup: 'join', invitedId })
    }
    followInvitation()
    window.addEventListener('hashchange', followInvitation)
    return () => window.removeEventListener('hashchange', followInvitation)
  }, [screen, demo, local.family, sync.drive])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => show(''), 2800)
      return () => clearTimeout(timer)
    }
  }, [toast])
  async function switchMode() {
    try {
      const next = await read(demo ? 'personal' : 'demo')
      sync.disconnect()
      localStorage.setItem('kanemori.mode', next.mode)
      update(next)
      go(today())
      visit('home')
      close()
    } catch (e) {
      warn(errorMessage(e))
    }
  }
  async function apply(imported: Book) {
    const target = demo ? await read('personal') : local
    if (target.family) throw Error('Lepas tautan keluarga sebelum mengimpor buku lain.')
    const result = await commit(target, imported)
    localStorage.setItem('kanemori.mode', 'personal')
    update(result)
    go(today())
    visit('home')
    close()
    show(t('imported'))
  }
  async function save(edited: Book) {
    try {
      if (sync.conflicts.length)
        throw Error('Selesaikan konflik di pengaturan Drive terlebih dahulu.')
      const next = await commit(local, edited)
      update(next)
      close()
      show(demo ? t('demoSaved') : t('savedHere'))
      return true
    } catch (e) {
      warn(errorMessage(e))
      return false
    }
  }
  function edit(item: Entry) {
    open({ kind: 'entry', item })
  }
  const add = () => {
    if (!book.accounts.length) {
      open({ kind: 'account' })
      return
    }
    edit(blank(range.start <= today() && today() <= range.end ? today() : range.start))
  }
  const step = (n: number) => go(period(range.start, book.payday, n).start)
  const hasConflict = sync.conflicts.length > 0
  // Reloading ends the in-memory Google session. Let connected users choose when.
  const updateReady = useAppUpdate(!!screen || hidden || !!sync.drive || hasConflict || !!toast)
  const problem =
    hasConflict ||
    (!demo &&
      !['Lokal', 'Offline', 'Menyinkronkan…'].includes(sync.status) &&
      !sync.status.startsWith('Tersinkron'))
  const personalStart =
    page === 'home' &&
    !demo &&
    !local.family &&
    !sync.drive &&
    !book.accounts.length &&
    !book.entries.length

  const navigation = { visit, open, edit }
  return (
    <>
      <AppShell {...{ page, range, local, sync, hidden, problem, navigation, add, step }}>
        {updateReady &&
          sync.drive &&
          !screen &&
          !toast &&
          (sync.status.startsWith('Tersinkron') && !hasConflict ? (
            <div className="notice" role="status" style={{ flexWrap: 'wrap' }}>
              <span>{t('updated')}</span>
              <button className="secondary" onClick={() => window.location.reload()}>
                {t('reload')}
              </button>
            </div>
          ) : (
            <div className="notice" role="status">
              {t('updateWait')}
            </div>
          ))}
        {error && !screen && <div className="notice">{message(error)}</div>}
        {local.family && !sync.drive && !problem && (
          <button className="notice" onClick={tools}>
            {t('offlineFamily')}
          </button>
        )}
        {problem && (
          <button className="notice" onClick={tools}>
            {t('driveAlert', { status: message(sync.status) })}
          </button>
        )}
        {report.accounts
          .filter((a) => a.short || a.ending < 0)
          .map((a) => (
            <div className="notice" key={a.id}>
              <TriangleAlert size={18} />
              {a.short
                ? t('shortDate', { name: a.name, date: fmt(a.short, true) })
                : t('shortBudget', { name: a.name })}
            </div>
          ))}
        {personalStart && <GettingStarted open={open} />}

        {page === 'home' && (
          <Dashboard
            {...{ book, report, range, demo, hidden, navigation }}
            onTogglePrivacy={() => hide(!hidden)}
          />
        )}
        {page === 'calendar' && <Calendar key={range.start} {...{ report, range, edit, book }} />}
        {page === 'transactions' && <Transactions {...{ report, book, edit }} initial={filter} />}
        {page === 'reports' && <Reports {...{ report, book, range, edit }} />}
      </AppShell>
      {screen && (
        <Modal title={dialogTitle(screen, book)} close={close}>
          {error && (
            <div className="notice" role="alert">
              {message(error)}
            </div>
          )}
          {screen.kind === 'entry' && (
            <EntryForm
              value={screen.item}
              {...{ book, save }}
              onAccount={() => open({ kind: 'account' })}
            />
          )}
          {screen.kind === 'account' && <AccountForm value={screen.item} {...{ book, save }} />}
          {screen.kind === 'accounts' && (
            <AccountList report={report} onEdit={(item) => open({ kind: 'account', item })} full />
          )}
          {screen.kind === 'detail' && <BalanceBreakdown report={report} />}
          {screen.kind === 'tools' && (
            <Settings
              {...{ local, sync, apply, save, close }}
              setup={screen.setup}
              invitedId={screen.invitedId}
              change={switchMode}
            />
          )}
          {screen.kind === 'period' && <PeriodPicker {...{ anchor, go, close }} />}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  )
}
