import { yen } from '../i18n/formatters'
import { t, label } from '../i18n'
import { type Report, sum } from '../domain'
import { EmptyState } from './Panel'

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
export function SpendingChart({ report, details = false }: { report: Report; details?: boolean }) {
  if (!report.spent) return <EmptyState>{t('noSpending')}</EmptyState>
  const slices =
    details || report.groups.length <= 5
      ? report.groups
      : [
          ...report.groups.slice(0, 4),
          { label: t('others'), value: sum(report.groups.slice(4), (x) => x.value) },
        ]
  let pct = 0
  const gradient = slices
    .map((g, i) => {
      const from = pct
      pct += (g.value / report.spent) * 100
      return palettes[i] + ' ' + from + '% ' + pct + '%'
    })
    .join(',')
  return (
    <div className="chart">
      <div className="ring" style={{ background: 'conic-gradient(' + gradient + ')' }}>
        <div>
          <small>{t('total')}</small>
          <b>{yen(report.spent)}</b>
        </div>
      </div>
      <div className="legend">
        {slices.map((g, i) => (
          <div key={g.label}>
            <i style={{ background: palettes[i] }} />
            <span>{label(g.label)}</span>
            <b>{yen(g.value)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
