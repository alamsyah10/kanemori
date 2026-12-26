import { useState, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  ArrowRightLeft,
  CalendarDays,
  ChartPie,
  Settings2,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Wallet,
  Landmark,
  CreditCard,
  Banknote,
  PiggyBank,
  EyeOff,
  Eye,
  Check,
  CalendarRange,
  Search,
  Info,
  ReceiptText,
  Cloud,
  FlaskConical,
  CloudAlert,
  TriangleAlert,
  ChevronDown,
  Repeat2,
  Pencil,
} from 'lucide-react'
import { type Local, read, commit, type Mode } from './storage'
import {
  type Entry,
  type Book,
  type Account,
  type Range,
  today,
  addDays,
  dailyBudget,
  period,
  fmt,
  yen,
  overview,
  blank,
  inside,
  outgoing,
  sum,
} from './domain'
import { Modal, AccountForm, EntryForm, kinds, symbols } from './forms'
import { Tools, useSync, message } from './sync'
import { useAppUpdate } from './updates'
import './style.css'

const nav = {
  home: ['Ringkasan', LayoutDashboard],
  transactions: ['Transaksi', ArrowRightLeft],
  calendar: ['Kalender', CalendarDays],
  reports: ['Laporan', ChartPie],
} as const
type Page = keyof typeof nav
type Screen =
  | { kind: 'account'; item?: Account }
  | { kind: 'entry'; item: Entry }
  | { kind: 'tools' | 'detail' | 'period' | 'accounts' }
type Report = ReturnType<typeof overview>
const palettes = [
  '#16886f',
  '#efaa50',
  '#7799e3',
  '#c483bb',
  '#e57961',
  '#87b9b6',
  '#bc9e6f',
  '#a4bc60',
  '#667690',
  '#8981be',
  '#5da5c2',
  '#d78199',
]
const label = (a: Account) =>
  a.type === 'Dompet digital'
    ? Wallet
    : a.type === 'Tunai'
      ? Banknote
      : a.type === 'Kartu kredit'
        ? CreditCard
        : a.type === 'Tabungan' || a.saveRest
          ? PiggyBank
          : Landmark
function Panel({
  title,
  link,
  action,
  children,
  cls = '',
}: {
  title: string
  link?: string
  action?: () => void
  children: ReactNode
  cls?: string
}) {
  return (
    <section className={'panel ' + cls}>
      <header>
        <h2>{title}</h2>
        {action && (
          <button className="link" onClick={action}>
            {link}
            <ArrowRight size={15} />
          </button>
        )}
      </header>
      {children}
    </section>
  )
}
function None({ children }: { children: ReactNode }) {
  return <div className="none">{children}</div>
}
function Amounts({ rows }: { rows: [string, number][] }) {
  return (
    <>
      {rows.map(([key, n]) => (
        <div key={key} className="amount">
          <span>{key}</span>
          <b className={n < 0 ? 'negative' : ''}>{yen(n)}</b>
        </div>
      ))}
    </>
  )
}
function Breakdown({ r }: { r: Report }) {
  return (
    <>
      <Amounts
        rows={[
          [r.expected ? 'Saldo tercatat' : 'Saldo', r.balance],
          ['Pemasukan terencana', r.expected],
          ['Tagihan dan biaya terencana', -r.bills],
          ['Sisa alokasi', -r.allocationLeft],
          ['Tabungan sisa rekening', -r.savings],
          ['Dana bebas', r.free],
        ]}
      />
      <p>
        Proyeksi sampai akhir periode mencakup semua rencana yang belum selesai, termasuk periode
        sebelumnya. Penghasilan terencana belum tentu sudah masuk.
      </p>
      {r.accounts.map((a) => (
        <div className="box" key={a.id}>
          <h3>{a.name}</h3>
          <Amounts
            rows={[
              ['Saldo tercatat', a.balance],
              ['Setelah rencana', a.ending],
              ['Disimpan otomatis', a.saved],
            ]}
          />
        </div>
      ))}
      <small>
        Rencana tanpa rekening hanya memengaruhi total. Pilih rekening pada setiap rencana untuk
        menghitung kebutuhan saldo per rekening.
      </small>
    </>
  )
}
function Chart({ r, details = false }: { r: Report; details?: boolean }) {
  if (!r.spent) return <None>Belum ada pengeluaran yang selesai.</None>
  const slices =
    details || r.groups.length <= 5
      ? r.groups
      : [
          ...r.groups.slice(0, 4),
          { label: 'Selebihnya', value: sum(r.groups.slice(4), (x) => x.value) },
        ]
  let pct = 0
  const gradient = slices
    .map((g, i) => {
      const from = pct
      pct += (g.value / r.spent) * 100
      return palettes[i] + ' ' + from + '% ' + pct + '%'
    })
    .join(',')
  return (
    <div className="chart">
      <div className="ring" style={{ background: 'conic-gradient(' + gradient + ')' }}>
        <div>
          <small>Total</small>
          <b>{yen(r.spent)}</b>
        </div>
      </div>
      <div className="legend">
        {slices.map((g, i) => (
          <div key={g.label}>
            <i style={{ background: palettes[i] }} />
            <span>{g.label}</span>
            <b>{yen(g.value)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
function AccountList({
  r,
  open,
  full = false,
}: {
  r: Report
  open: (x: Screen) => void
  full?: boolean
}) {
  return (
    <>
      {r.accounts.slice(0, full ? undefined : 3).map((a, i) => {
        const I = label(a)
        return (
          <button className="acc" key={a.id} onClick={() => open({ kind: 'account', item: a })}>
            <span className={'tile c' + (i % 4)}>
              <I size={20} />
            </span>
            <span className="fill">
              {a.name}
              <small>{a.saveRest ? 'Sisa ditabung' : a.type}</small>
            </span>
            <strong className={a.balance < 0 ? 'negative' : ''}>{yen(a.balance)}</strong>
            <ChevronRight size={16} />
          </button>
        )
      })}
      {(!r.accounts.length || full) && (
        <button className="secondary add" onClick={() => open({ kind: 'account' })}>
          <Plus />
          Tambah rekening
        </button>
      )}
      {r.accounts.length > 3 && !full && (
        <button className="link" onClick={() => open({ kind: 'accounts' })}>
          +{r.accounts.length - 3} rekening lainnya
        </button>
      )}
    </>
  )
}
type ListProps = { rows: Entry[]; b: Book; edit: (e: Entry) => void; agenda?: boolean }
function List({ rows, b, edit, agenda }: ListProps) {
  if (!rows.length)
    return (
      <None>
        {agenda ? 'Tidak ada rencana yang menunggu.' : 'Tidak ada catatan untuk ditampilkan.'}
      </None>
    )
  const account = (id: string) => b.accounts.find((a) => a.id === id)?.name
  return (
    <div>
      {rows.map((e) => {
        const Icon = symbols[e.kind],
          over = !e.done && e.kind !== 'budget' && e.date < today(),
          transfer = e.kind === 'transfer'
        return (
          <button className="item" key={e.id} onClick={() => edit(e)}>
            {agenda ? (
              <span className={'dateTile ' + (over ? 'over' : '')}>
                <b>{Number(e.date.slice(-2))}</b>
                {fmt(e.date).split(' ')[1]}
              </span>
            ) : (
              <span className={'tile ' + e.kind}>
                <Icon size={19} />
              </span>
            )}
            <span className="fill">
              {e.name}
              {e.series && <Repeat2 size={13} />}
              <small>
                {!agenda && fmt(e.date) + ' · '}
                {account(e.account) || e.category}
                {transfer && ' → ' + account(e.to)}
                {over ? ' · Lewat tempo' : ''}
                {e.fee > 0 ? ' · Biaya ' + yen(e.fee) : ''}
              </small>
            </span>
            <span className={'cash ' + e.kind}>
              {e.kind === 'income' ? '+' : !agenda && e.kind === 'expense' ? '−' : ''}
              {yen(e.amount)}
              {!agenda && (
                <small>{e.kind === 'budget' ? 'Alokasi' : e.done ? 'Selesai' : 'Rencana'}</small>
              )}
            </span>
            {agenda ? <ChevronRight size={16} /> : null}
          </button>
        )
      })}
    </div>
  )
}
function Calendar({ r, p, edit, b }: { r: Report; p: Range; edit: (e: Entry) => void; b: Book }) {
  const [picked, pick] = useState(today() >= p.start && today() <= p.end ? today() : p.start)
  const start = addDays(p.start, -((new Date(p.start).getUTCDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter(
    (_, i) => addDays(start, Math.floor(i / 7) * 7) <= p.end,
  )
  return (
    <div className="grid">
      <Panel title="Kalender gajian">
        <div className="week">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
            <b key={d}>{d}</b>
          ))}
        </div>
        <div className="calendar">
          {days.map((d) => {
            const items = r.rows.filter((e) => e.date === d)
            return (
              <button
                key={d}
                disabled={d < p.start || d > p.end}
                className={(d === picked ? 'picked ' : '') + (d === today() ? 'now' : '')}
                onClick={() => pick(d)}
              >
                {Number(d.slice(-2))}
                {(d.endsWith('01') || d === p.start) && ' ' + fmt(d).split(' ')[1]}
                <span>
                  {[...new Set(items.map((e) => e.kind))].map((k) => (
                    <i key={k} className={k} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        <div className="keys">
          {(Object.keys(kinds) as Entry['kind'][]).map((k) => (
            <span key={k}>
              <i className={k} />
              {kinds[k]}
            </span>
          ))}
        </div>
      </Panel>
      <Panel title={fmt(picked, true)} link="Catat" action={() => edit(blank(picked))}>
        <List rows={r.rows.filter((e) => e.date === picked)} edit={edit} b={b} />
      </Panel>
    </div>
  )
}
function Transactions({
  r,
  b,
  edit,
  initial,
}: {
  r: Report
  b: Book
  edit: (e: Entry) => void
  initial: string
}) {
  const [q, query] = useState(''),
    [filter, set] = useState(initial),
    [acc, select] = useState('')
  const results = (filter === 'planned' ? r.plans : r.rows).filter(
    (e) =>
      (!acc || e.account === acc || e.to === acc) &&
      (!filter || filter === 'planned' || filter === e.kind || (filter === 'done' && e.done)) &&
      [e.name, e.category, e.note].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <Panel title={results.length + ' catatan'}>
      <div className="filters">
        <div>
          <Search size={17} />
          <input
            placeholder="Cari nama atau kategori"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </div>
        <select aria-label="Filter transaksi" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">Semua transaksi</option>
          <option value="planned">Belum selesai</option>
          <option value="done">Selesai</option>
          {Object.entries(kinds).map(([key, v]) => (
            <option key={key} value={key}>
              {v}
            </option>
          ))}
        </select>
        <select aria-label="Filter rekening" value={acc} onChange={(e) => select(e.target.value)}>
          <option value="">Semua rekening</option>
          {b.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      {filter === 'planned' && (
        <p>Semua rencana terbuka hingga akhir periode, termasuk yang lewat tempo.</p>
      )}
      <List rows={results} edit={edit} b={b} />
    </Panel>
  )
}
function BudgetPanel({
  r,
  p,
  edit,
  home = false,
  hidden = false,
}: {
  r: Report
  p: Range
  edit: (entry: Entry) => void
  home?: boolean
  hidden?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const now = today()
  const current = r.budgets.filter((e) => inside(e, p))
  const carried = r.budgets.filter((e) => e.date < p.start && e.left > 0)
  const budgets = [...current, ...carried]
  const compact = home && budgets.length > 3
  const visible = compact && !expanded ? budgets.slice(0, 3) : budgets
  const money = (n: number) => (hidden ? '•••••' : yen(n))
  return (
    <Panel
      cls={home ? 'budget-panel wide' : 'budget-panel'}
      title="Alokasi dana"
      link="Buat alokasi"
      action={() => edit(blank(p.start, 'budget'))}
    >
      {!budgets.length && (
        <p className="budget-empty">
          Belum ada alokasi. Sisihkan anggaran untuk belanja atau biaya hidup.
        </p>
      )}
      {visible.map((e) => {
        const account = r.accounts.find((a) => a.id === e.account)
        const carry = e.date < p.start
        const pace = dailyBudget(e.left, e.date, p, now)
        const over = e.used > e.amount
        const canSpend =
          !carry && p.start <= now && now <= p.end && e.date <= now && r.accounts.length > 0
        const paidWidth = e.amount ? Math.min(100, (100 * e.paid) / e.amount) : 0
        const usedWidth = e.amount ? Math.min(100, (100 * e.used) / e.amount) : 0
        return (
          <div className={'allocation' + (over ? ' exceeded' : '')} key={e.id}>
            <button
              className="budget-edit"
              aria-label={'Ubah alokasi ' + e.name}
              onClick={() => edit(e)}
            >
              <span className="tile budget">
                <PiggyBank size={20} />
              </span>
              <span>
                <b>
                  {e.name} <Pencil size={12} />
                </b>
                <small>{carry ? 'Dari ' + fmt(e.date, true) : account?.name || e.category}</small>
              </span>
            </button>
            <div className="budget-stats">
              <div className="budget-figures">
                <span>
                  Terpakai <b>{money(e.paid)}</b>
                </span>
                {e.planned > 0 && (
                  <span>
                    Rencana <b>{money(e.planned)}</b>
                  </span>
                )}
                <span>
                  Anggaran <b>{money(e.amount)}</b>
                </span>
              </div>
              <div className="budget-meter" aria-hidden="true">
                {!hidden && (
                  <>
                    <span style={{ width: paidWidth + '%' }} />
                    <span style={{ width: usedWidth - paidWidth + '%' }} />
                  </>
                )}
              </div>
            </div>
            <strong className="budget-left">
              {over ? 'Melebihi ' : 'Sisa '}
              {money(over ? e.used - e.amount : e.left)}
            </strong>
            <small className="budget-daily">
              {carry ? (
                'Tetap disisihkan'
              ) : now > p.end ? (
                'Periode selesai'
              ) : e.date > now ? (
                'Mulai ' + fmt(e.date)
              ) : pace ? (
                <>
                  {money(pace.perDay)}/hari · {pace.days} hari
                </>
              ) : over ? (
                'Di atas anggaran'
              ) : (
                'Alokasi habis'
              )}
            </small>
            {canSpend && (
              <button
                className="budget-spend"
                aria-label={'Catat pengeluaran dari ' + e.name}
                onClick={() =>
                  edit({ ...blank(now), budgetId: e.id, account: e.account, category: e.category })
                }
              >
                <Plus size={16} /> Catat
              </button>
            )}
          </div>
        )
      })}
      {compact && (
        <button
          className="link more-budgets"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? 'Tampilkan lebih sedikit'
            : 'Lihat ' + (budgets.length - 3) + ' alokasi lainnya'}{' '}
          <ChevronDown size={16} />
        </button>
      )}
    </Panel>
  )
}
function Reports({ r, b, p, edit }: { r: Report; p: Range; b: Book; edit: (e: Entry) => void }) {
  return (
    <div className="grid">
      <Panel title="Pengeluaran per kategori">
        <Chart r={r} details />
        <Amounts
          rows={[
            ['Pemasukan selesai', r.income],
            ['Pengeluaran selesai', r.spent],
            ['Arus kas bersih', r.income - r.spent],
          ]}
        />
      </Panel>
      <BudgetPanel r={r} p={p} edit={edit} />
      <Panel cls="wide" title="Proyeksi enam periode">
        <p>
          Estimasi mengikuti rencana yang sudah kamu catat. Sisa positif rekening tabungan dihitung
          pada akhir setiap periode.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                {['Periode mulai', 'Masuk', 'Keluar + biaya', 'Sisa tabungan', 'Dana bebas'].map(
                  (l) => (
                    <th key={l}>{l}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }, (_, n) => {
                const cycle = period(p.start, b.payday, n),
                  v = overview(b, cycle)
                return (
                  <tr key={n}>
                    <td>{fmt(cycle.start, true)}</td>
                    <td>{yen(sum(v.rows, (x) => (x.kind === 'income' ? x.amount : 0)))}</td>
                    <td>{yen(sum(v.rows, outgoing))}</td>
                    <td>{yen(v.savings)}</td>
                    <td className={v.free < 0 ? 'negative' : ''}>{yen(v.free)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Perhitungan dana bebas" cls="wide">
        <Breakdown r={r} />
      </Panel>
    </div>
  )
}
function App({ initial }: { initial: Local }) {
  const [local, update] = useState(initial),
    [page, setPage] = useState<Page>('home'),
    [screen, open] = useState<Screen>(),
    [anchor, go] = useState(today()),
    [filter, setFilter] = useState(''),
    [error, warn] = useState(''),
    [toast, show] = useState(''),
    [hidden, hide] = useState(false)
  const sync = useSync(local, update, !!screen && screen.kind !== 'tools')
  const b = local.book,
    p = period(anchor, b.payday),
    r = overview(b, p),
    demo = local.mode === 'demo'
  const close = () => {
    warn('')
    open(undefined)
  }
  function visit(x: Page, f = '') {
    setPage(x)
    setFilter(f)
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
      warn(message(e))
    }
  }
  async function apply(book: Book) {
    const target = demo ? await read('personal') : local
    if (target.family) throw Error('Lepas tautan keluarga sebelum mengimpor buku lain.')
    const result = await commit(target, book)
    localStorage.setItem('kanemori.mode', 'personal')
    update(result)
    go(today())
    visit('home')
    close()
    show('Data pribadi berhasil diimpor')
  }
  async function save(book: Book) {
    try {
      if (sync.conflicts.length)
        throw Error('Selesaikan konflik di pengaturan Drive terlebih dahulu.')
      const next = await commit(local, book)
      update(next)
      close()
      show(demo ? 'Tersimpan di buku contoh' : 'Tersimpan di perangkat ini')
      return true
    } catch (e) {
      warn(message(e))
      return false
    }
  }
  function edit(item: Entry) {
    open({ kind: 'entry', item })
  }
  const add = () => {
    if (!b.accounts.length) {
      open({ kind: 'account' })
      return
    }
    edit(blank(p.start <= today() && today() <= p.end ? today() : p.start))
  }
  const step = (n: number) => go(period(p.start, b.payday, n).start)
  const hasConflict = sync.conflicts.length > 0
  // Reloading ends the in-memory Google session. Let connected users choose when.
  const updateReady = useAppUpdate(!!screen || hidden || !!sync.drive || hasConflict || !!toast)
  const problem =
    hasConflict ||
    (!demo &&
      !['Lokal', 'Offline', 'Menyinkronkan…'].includes(sync.status) &&
      !sync.status.startsWith('Tersinkron'))
  const dates = fmt(p.start, p.start.slice(0, 4) !== p.end.slice(0, 4)) + ' – ' + fmt(p.end, true)
  const personalStart = !demo && !b.accounts.length
  const modalTitle =
    screen?.kind === 'tools'
      ? 'Pengaturan dan data'
      : screen?.kind === 'period'
        ? 'Pilih periode'
        : screen?.kind === 'account'
          ? screen.item
            ? 'Edit rekening'
            : 'Tambah rekening'
          : screen?.kind === 'entry'
            ? b.entries.some((x) => x.id === screen.item.id)
              ? 'Edit transaksi'
              : 'Catat transaksi'
            : screen?.kind === 'accounts'
              ? 'Semua rekening'
              : 'Perhitungan dana bebas'
  const shortcuts = (Object.keys(nav) as Page[]).map((key) => {
    const [text, Icon] = nav[key]
    return (
      <button key={key} className={page === key ? 'active' : ''} onClick={() => visit(key)}>
        <Icon />
        {text}
      </button>
    )
  })
  return (
    <>
      <div className="top">
        <div className="wrap bar">
          <button className="brand" onClick={() => visit('home')}>
            <img src="./icon.svg" alt="" />
            Kanemori
          </button>
          <nav>{shortcuts}</nav>
          <div className="toolsbar">
            <button className={'mode ' + (problem ? 'over' : '')} onClick={tools}>
              {demo ? (
                <FlaskConical />
              ) : problem ? (
                <CloudAlert />
              ) : sync.drive ? (
                <Cloud />
              ) : (
                <Wallet />
              )}
              {demo
                ? 'Data contoh'
                : problem
                  ? 'Cek Drive'
                  : local.family
                    ? sync.drive
                      ? 'Keluarga'
                      : 'Lokal'
                    : sync.drive
                      ? 'Drive'
                      : 'Pribadi'}
              <ChevronDown />
            </button>
            <button className="icon" aria-label="Pengaturan" onClick={tools}>
              <Settings2 />
            </button>
          </div>
        </div>
      </div>
      <main className={'wrap ' + (hidden && page === 'home' ? 'private' : '')}>
        <div className="titlebar">
          <h1>{page === 'home' ? 'Ringkasan keuangan' : nav[page][0]}</h1>
          <div className="controls">
            <div className="period">
              <button aria-label="Periode sebelumnya" onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button onClick={() => open({ kind: 'period' })}>
                <CalendarRange />
                {dates}
              </button>
              <button aria-label="Periode berikutnya" onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
            <button className="primary mainadd" onClick={add}>
              <Plus />
              {personalStart ? 'Tambah rekening' : 'Catat transaksi'}
            </button>
          </div>
        </div>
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
        {r.accounts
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
          <>
            <div className="grid">
              <section className="hero">
                <div className="scene">
                  <div className="heroLabel">
                    Dana bebas
                    <button
                      aria-label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                      onClick={() => hide(!hidden)}
                    >
                      {hidden ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                  <strong>{hidden ? '••••••' : yen(r.free)}</strong>
                  <div className="subtitle">Proyeksi hingga {fmt(p.end, true)}</div>
                  {r.expected > 0 && (
                    <div className="expected">
                      Termasuk {hidden ? '••••' : yen(r.expected)} rencana masuk
                    </div>
                  )}
                  <button className="explain" onClick={() => open({ kind: 'detail' })}>
                    <Info />
                    Rincian saldo
                  </button>
                </div>
                <div className="summary">
                  {(
                    [
                      ['Total saldo', r.balance],
                      ['Tagihan', r.bills],
                      ['Sisa alokasi', r.allocationLeft],
                      ['Tabungan', r.savings],
                    ] as [string, number][]
                  ).map(([n, v]) => (
                    <div key={n}>
                      <span>{n}</span>
                      <b>{hidden ? '•••••' : yen(v)}</b>
                    </div>
                  ))}
                </div>
              </section>
              <Panel
                title="Rekening saya"
                cls="accounts"
                link="Kelola"
                action={() => open({ kind: 'accounts' })}
              >
                <AccountList r={r} open={open} />
              </Panel>
              <BudgetPanel key={p.start} r={r} p={p} edit={edit} home hidden={hidden} />
              <Panel
                title="Rencana terdekat"
                link="Lihat semua"
                action={() => visit('transactions', 'planned')}
              >
                <List rows={r.plans.slice(0, 4)} b={b} edit={edit} agenda />
              </Panel>
              <Panel title="Pengeluaran" link="Laporan" action={() => visit('reports')}>
                <Chart r={r} />
              </Panel>
              <Panel
                cls="wide"
                title="Transaksi terbaru"
                link="Lihat semua"
                action={() => visit('transactions')}
              >
                <List
                  rows={r.rows
                    .filter((x) => x.done)
                    .reverse()
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 5)}
                  b={b}
                  edit={edit}
                />
              </Panel>
            </div>
            {demo && (
              <div className="welcome">
                <div>
                  <h3>Ini buku contoh</h3>
                  <p>Coba fitur di sini atau mulai dengan data pribadimu.</p>
                </div>
                <button className="secondary" onClick={tools}>
                  Mulai atau impor <ArrowRight />
                </button>
              </div>
            )}
          </>
        )}
        {page === 'calendar' && <Calendar key={p.start} {...{ r, p, edit, b }} />}
        {page === 'transactions' && <Transactions {...{ r, b, edit }} initial={filter} />}
        {page === 'reports' && <Reports {...{ r, b, p, edit }} />}
        <div className="foot">
          <ReceiptText /> {demo ? 'Buku contoh' : local.family ? 'Buku keluarga' : 'Buku pribadi'} ·{' '}
          {sync.status} · JPY
        </div>
      </main>
      <nav className="dock">
        {shortcuts.slice(0, 2)}
        <button className="plus" aria-label="Catat" onClick={add}>
          <Plus />
        </button>
        {shortcuts.slice(2)}
      </nav>
      {screen && (
        <Modal title={modalTitle} close={close}>
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          {screen.kind === 'entry' && (
            <EntryForm
              value={screen.item}
              {...{ b, save }}
              onAccount={() => open({ kind: 'account' })}
            />
          )}
          {screen.kind === 'account' && <AccountForm value={screen.item} {...{ b, save }} />}
          {screen.kind === 'accounts' && <AccountList {...{ r, open }} full />}
          {screen.kind === 'detail' && <Breakdown r={r} />}
          {screen.kind === 'tools' && (
            <Tools {...{ local, sync, apply, save }} change={switchMode} />
          )}
          {screen.kind === 'period' && (
            <>
              <p>Pilih tanggal dalam periode yang ingin kamu lihat.</p>
              <label>
                Tanggal
                <input
                  type="date"
                  defaultValue={anchor}
                  min="1901-01-01"
                  max="9998-12-31"
                  onChange={(e) => {
                    if (e.target.value && e.target.validity.valid) go(e.target.value)
                  }}
                />
              </label>
              <footer>
                <button
                  className="link"
                  onClick={() => {
                    go(today())
                    close()
                  }}
                >
                  Periode saat ini
                </button>
                <button className="primary" onClick={close}>
                  <Check />
                  Pilih
                </button>
              </footer>
            </>
          )}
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
async function start() {
  const root = createRoot(document.getElementById('root')!)
  try {
    if (!window.isSecureContext) throw Error('Gunakan localhost atau HTTPS untuk membuka Kanemori.')
    const mode: Mode = localStorage.getItem('kanemori.mode') === 'personal' ? 'personal' : 'demo'
    const local = await read(mode)
    root.render(<App initial={local} />)
  } catch (e) {
    root.render(
      <main>
        <h1>Kanemori tidak bisa dibuka</h1>
        <p>{message(e)}</p>
        <p>Pastikan penyimpanan situs aktif dan buka melalui HTTPS atau localhost.</p>
      </main>,
    )
  }
}
start()
