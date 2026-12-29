import { fmt, yen } from '../i18n/formatters'
import { t } from '../i18n'
import { Eye, EyeOff, Info, ArrowRight } from 'lucide-react'
import { type Book, type Report, type Range } from '../domain'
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
              {t('free')}
              <button aria-label={hidden ? t('show') : t('hide')} onClick={onTogglePrivacy}>
                {hidden ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <strong>{hidden ? '••••••' : yen(report.free)}</strong>
            <div className="subtitle">{t('until', { date: fmt(range.end, true) })}</div>
            {report.expected > 0 && (
              <div className="expected">
                {t('includes', { amount: hidden ? '••••' : yen(report.expected) })}
              </div>
            )}
            <button className="explain" onClick={() => open({ kind: 'detail' })}>
              <Info />
              {t('breakdown')}
            </button>
          </div>
          <div className="summary">
            {(
              [
                [t('totalBalance'), report.balance],
                [t('bills'), report.bills],
                [t('remaining'), report.allocationLeft],
                [t('savings'), report.savings],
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
          title={t('accounts')}
          cls="accounts"
          link={t('manage')}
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
          title={t('upcoming')}
          link={t('viewAll')}
          action={() => visit('transactions', 'planned')}
        >
          <EntryList rows={report.plans.slice(0, 4)} book={book} edit={edit} agenda />
        </Panel>
        <Panel title={t('spending')} link={t('reports')} action={() => visit('reports')}>
          <SpendingChart report={report} />
        </Panel>
        <Panel
          cls="wide"
          title={t('recent')}
          link={t('viewAll')}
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
            <h3>{t('demoTitle')}</h3>
            <p>{t('demoHint')}</p>
          </div>
          <button className="secondary" onClick={() => open({ kind: 'tools' })}>
            {t('startImport')} <ArrowRight />
          </button>
        </div>
      )}
    </>
  )
}
