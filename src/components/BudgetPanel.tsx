import { yen, fmt } from '../i18n/formatters'
import { t, label } from '../i18n'
import { useState } from 'react'
import { PiggyBank, Pencil, Plus, ChevronDown } from 'lucide-react'
import { type Entry, type Report, type Range, inside, today, dailyBudget, blank } from '../domain'
import { Panel } from './Panel'

export function BudgetPanel({
  report,
  range,
  edit,
  home = false,
  hidden = false,
}: {
  report: Report
  range: Range
  edit: (entry: Entry) => void
  home?: boolean
  hidden?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const now = today()
  const current = report.budgets.filter((budget) => inside(budget, range))
  const carried = report.budgets.filter((budget) => budget.date < range.start && budget.left > 0)
  const budgets = [...current, ...carried]
  const compact = home && budgets.length > 3
  const visible = compact && !expanded ? budgets.slice(0, 3) : budgets
  const money = (n: number) => (hidden ? '•••••' : yen(n))
  return (
    <Panel
      cls={home ? 'budget-panel wide' : 'budget-panel'}
      title={t('budgets')}
      link={t('addBudget')}
      action={() => edit(blank(range.start, 'budget'))}
    >
      {!budgets.length && <p className="budget-empty">{t('noBudgets')}</p>}
      {visible.map((budget) => {
        const account = report.accounts.find((a) => a.id === budget.account)
        const carry = budget.date < range.start
        const pace = dailyBudget(budget.left, budget.date, range, now)
        const over = budget.used > budget.amount
        const canSpend =
          !carry &&
          range.start <= now &&
          now <= range.end &&
          budget.date <= now &&
          report.accounts.length > 0
        const paidWidth = budget.amount ? Math.min(100, (100 * budget.paid) / budget.amount) : 0
        const usedWidth = budget.amount ? Math.min(100, (100 * budget.used) / budget.amount) : 0
        return (
          <div className={'allocation' + (over ? ' exceeded' : '')} key={budget.id}>
            <button
              className="budget-edit"
              aria-label={t('editBudget', { name: budget.name })}
              onClick={() => edit(budget)}
            >
              <span className="tile budget">
                <PiggyBank size={20} />
              </span>
              <span>
                <b>
                  {budget.name} <Pencil size={12} />
                </b>
                <small>
                  {carry
                    ? t('carried', { date: fmt(budget.date, true) })
                    : account?.name || label(budget.category)}
                </small>
              </span>
            </button>
            <div className="budget-stats">
              <div className="budget-figures">
                <span>
                  {t('used')} <b>{money(budget.paid)}</b>
                </span>
                {budget.planned > 0 && (
                  <span>
                    {t('planned')} <b>{money(budget.planned)}</b>
                  </span>
                )}
                <span>
                  {t('budgetTotal')} <b>{money(budget.amount)}</b>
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
              {over ? t('over') + ' ' : t('left') + ' '}
              {money(over ? budget.used - budget.amount : budget.left)}
            </strong>
            <small className="budget-daily">
              {carry
                ? t('reserved')
                : now > range.end
                  ? t('ended')
                  : budget.date > now
                    ? t('startDate', { date: fmt(budget.date) })
                    : pace
                      ? t(pace.days === 1 ? 'lastDay' : 'daily', {
                          money: money(pace.perDay),
                          days: pace.days,
                        })
                      : over
                        ? t('exceeded')
                        : t('exhausted')}
            </small>
            {canSpend && (
              <button
                className="budget-spend"
                aria-label={t('spendFrom', { name: budget.name })}
                onClick={() =>
                  edit({
                    ...blank(now),
                    budgetId: budget.id,
                    account: budget.account,
                    category: budget.category,
                  })
                }
              >
                <Plus size={16} /> {t('record')}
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
          {expanded ? t('less') : t('moreBudgets', { n: budgets.length - 3 })}{' '}
          <ChevronDown size={16} />
        </button>
      )}
    </Panel>
  )
}
