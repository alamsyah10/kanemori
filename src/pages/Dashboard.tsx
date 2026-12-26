import { Eye, EyeOff, Info, ArrowRight } from 'lucide-react'
import { type Book, type Report, type Range, fmt, yen } from '../domain'
import type { Navigation } from '../app/navigation'
import { AccountList } from '../accounts/AccountList'
import { EntryList } from '../transactions/EntryList'
import { Panel } from '../components/Panel'
import { BudgetPanel } from '../components/BudgetPanel'
import { SpendingChart } from '../components/SpendingChart'

type DashboardProps = {
  book: Book
  report: Report
  range: Range
  demo: boolean
  hidden: boolean
  onTogglePrivacy: () => void
  navigation: Navigation
}

export function Dashboard({
  book,
  report,
  range,
  demo,
  hidden,
  onTogglePrivacy,
  navigation,
}: DashboardProps) {
  const { edit, open, visit } = navigation
  return (
    <>
      <div className="grid">
        <section className="hero">
          <div className="scene">
            <div className="heroLabel">
              Dana bebas
              <button
                aria-label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                onClick={onTogglePrivacy}
              >
                {hidden ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <strong>{hidden ? '••••••' : yen(report.free)}</strong>
            <div className="subtitle">Proyeksi hingga {fmt(range.end, true)}</div>
            {report.expected > 0 && (
              <div className="expected">
                Termasuk {hidden ? '••••' : yen(report.expected)} rencana masuk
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
                ['Total saldo', report.balance],
                ['Tagihan', report.bills],
                ['Sisa alokasi', report.allocationLeft],
                ['Tabungan', report.savings],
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
          <AccountList
            report={report}
            onEdit={(item) => open({ kind: 'account', item })}
            onShowAll={() => open({ kind: 'accounts' })}
          />
        </Panel>
        <BudgetPanel
          key={range.start}
          report={report}
          range={range}
          edit={edit}
          home
          hidden={hidden}
        />
        <Panel
          title="Rencana terdekat"
          link="Lihat semua"
          action={() => visit('transactions', 'planned')}
        >
          <EntryList rows={report.plans.slice(0, 4)} book={book} edit={edit} agenda />
        </Panel>
        <Panel title="Pengeluaran" link="Laporan" action={() => visit('reports')}>
          <SpendingChart report={report} />
        </Panel>
        <Panel
          cls="wide"
          title="Transaksi terbaru"
          link="Lihat semua"
          action={() => visit('transactions')}
        >
          <EntryList
            rows={report.rows
              .filter((x) => x.done)
              .reverse()
              .sort((first, second) => second.date.localeCompare(first.date))
              .slice(0, 5)}
            book={book}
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
          <button className="secondary" onClick={() => open({ kind: 'tools' })}>
            Mulai atau impor <ArrowRight />
          </button>
        </div>
      )}
    </>
  )
}
