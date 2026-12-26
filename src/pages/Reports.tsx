import {
  type Entry,
  type Report,
  type Range,
  type Book,
  period,
  overview,
  fmt,
  yen,
  sum,
  outgoing,
} from '../domain'
import { Panel } from '../components/Panel'
import { SpendingChart } from '../components/SpendingChart'
import { Amounts } from '../components/Amounts'
import { BalanceBreakdown } from '../components/BalanceBreakdown'
import { BudgetPanel } from '../components/BudgetPanel'

export function Reports({
  report,
  book,
  range,
  edit,
}: {
  report: Report
  range: Range
  book: Book
  edit: (e: Entry) => void
}) {
  return (
    <div className="grid">
      <Panel title="Pengeluaran per kategori">
        <SpendingChart report={report} details />
        <Amounts
          rows={[
            ['Pemasukan selesai', report.income],
            ['Pengeluaran selesai', report.spent],
            ['Arus kas bersih', report.income - report.spent],
          ]}
        />
      </Panel>
      <BudgetPanel report={report} range={range} edit={edit} />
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
                const cycle = period(range.start, book.payday, n),
                  v = overview(book, cycle)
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
        <BalanceBreakdown report={report} />
      </Panel>
    </div>
  )
}
