import { yen } from '../i18n/formatters'

export function Amounts({ rows }: { rows: [string, number][] }) {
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
