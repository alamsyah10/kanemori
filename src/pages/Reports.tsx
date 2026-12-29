import { fmt, yen } from '../i18n/formatters'
import { t } from '../i18n'
import {
  type Entry,
  type Report,
  type Range,
  type Book,
  period,
  overview,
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
      <Panel title={t('byCategory')}>
        <SpendingChart report={report} details />
        <Amounts
          rows={[
            [t('incomePosted'), report.income],
            [t('expensesPosted'), report.spent],
            [t('net'), report.income - report.spent],
          ]}
        />
      </Panel>
      <BudgetPanel report={report} range={range} edit={edit} />
      <Panel cls="wide" title={t('forecast')}>
        <p>{t('forecastHint')}</p>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[t('starts'), t('income'), t('outFees'), t('savedBalance'), t('free')].map((l) => (
                  <th key={l}>{l}</th>
                ))}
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
      <Panel title={t('detail')} cls="wide">
        <BalanceBreakdown report={report} />
      </Panel>
    </div>
  )
}
