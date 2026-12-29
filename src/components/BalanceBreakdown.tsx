import { t } from '../i18n'
import type { Report } from '../domain'
import { Amounts } from './Amounts'

export function BalanceBreakdown({ report }: { report: Report }) {
  return (
    <>
      <Amounts
        rows={[
          [report.expected ? t('posted') : t('balance'), report.balance],
          [t('expected'), report.expected],
          [t('billsFees'), -report.bills],
          [t('remaining'), -report.allocationLeft],
          [t('savedAccounts'), -report.savings],
          [t('free'), report.free],
        ]}
      />
      <p>{t('projectionHint')}</p>
      {report.accounts.map((a) => (
        <div className="box" key={a.id}>
          <h3>{a.name}</h3>
          <Amounts
            rows={[
              [t('posted'), a.balance],
              [t('projected'), a.ending],
              [t('automatic'), a.saved],
            ]}
          />
        </div>
      ))}
      <small>{t('unassigned')}</small>
    </>
  )
}
