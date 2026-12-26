import { errorMessage } from '../errors'
import { useState, useEffect } from 'react'
import { Check, TriangleAlert } from 'lucide-react'
import { type Book, type Entry, blank, today, period, fmt, overview } from '../domain'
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
import { Modal } from '../components/Modal'
import { Settings } from '../settings/Settings'
import { dialogTitle, PeriodPicker } from './dialogs'
import type { Page, Screen } from './navigation'

export function App({ initial }: { initial: Local }) {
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
  const tools = () => open({ kind: 'tools' })
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => show(''), 2800)
      return () => clearTimeout(timer)
    }
  }, [toast])
  useEffect(() => {
    warn('')
  }, [screen])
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
    show('Data pribadi berhasil diimpor')
  }
  async function save(edited: Book) {
    try {
      if (sync.conflicts.length)
        throw Error('Selesaikan konflik di pengaturan Drive terlebih dahulu.')
      const next = await commit(local, edited)
      update(next)
      close()
      show(demo ? 'Tersimpan di buku contoh' : 'Tersimpan di perangkat ini')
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
  const personalStart = !demo && !book.accounts.length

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
              <span>Versi baru siap. Setelah memuat ulang, sambungkan kembali Google Drive.</span>
              <button className="secondary" onClick={() => window.location.reload()}>
                Muat ulang
              </button>
            </div>
          ) : (
            <div className="notice" role="status">
              Versi baru siap. Selesaikan sinkronisasi Drive sebelum memuat ulang.
            </div>
          ))}
        {error && !screen && <div className="notice">{error}</div>}
        {local.family && !sync.drive && !problem && (
          <button className="notice" onClick={tools}>
            Buku keluarga tersimpan lokal · Sambungkan Drive
          </button>
        )}
        {problem && (
          <button className="notice" onClick={tools}>
            Drive • {sync.status} — Buka pengaturan
          </button>
        )}
        {report.accounts
          .filter((a) => a.short || a.ending < 0)
          .map((a) => (
            <div className="notice" key={a.id}>
              <TriangleAlert size={18} />
              {a.name} berpotensi kekurangan saldo{' '}
              {a.short ? 'pada ' + fmt(a.short, true) : 'setelah alokasi'}. Periksa rencana
              pembayaran.
            </div>
          ))}
        {personalStart && (
          <div className="welcome">
            <div>
              <h2>Mulai catatan pribadimu</h2>
              <p>Tambahkan saldo awal, impor Excel atau sambungkan Drive dari perangkat lain.</p>
            </div>
            <button className="secondary" onClick={tools}>
              Impor atau hubungkan
            </button>
          </div>
        )}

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
              {error}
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
            <Settings {...{ local, sync, apply, save }} change={switchMode} />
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
