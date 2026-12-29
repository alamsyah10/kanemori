import { fmt, shortMonth, weekdays } from '../i18n/formatters'
import { t, label } from '../i18n'
import { useState } from 'react'
import { type Entry, type Report, type Range, type Book, addDays, blank, today } from '../domain'
import { Panel } from '../components/Panel'
import { EntryList } from '../transactions/EntryList'
import { kinds } from '../transactions/entryKinds'

export function Calendar({
  report,
  range,
  edit,
  book,
}: {
  report: Report
  range: Range
  edit: (e: Entry) => void
  book: Book
}) {
  const [picked, pick] = useState(
    today() >= range.start && today() <= range.end ? today() : range.start,
  )
  const start = addDays(range.start, -((new Date(range.start).getUTCDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter(
    (_, i) => addDays(start, Math.floor(i / 7) * 7) <= range.end,
  )
  return (
    <div className="grid">
      <Panel title={t('periodCalendar')}>
        <div className="week">
          {weekdays().map((d) => (
            <b key={d}>{d}</b>
          ))}
        </div>
        <div className="calendar">
          {days.map((d) => {
            const items = report.rows.filter((e) => e.date === d)
            return (
              <button
                key={d}
                disabled={d < range.start || d > range.end}
                className={(d === picked ? 'picked ' : '') + (d === today() ? 'now' : '')}
                onClick={() => pick(d)}
              >
                {Number(d.slice(-2))}
                {(d.endsWith('01') || d === range.start) && ' ' + shortMonth(d)}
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
              {label(kinds[k])}
            </span>
          ))}
        </div>
      </Panel>
      <Panel title={fmt(picked, true)} link={t('record')} action={() => edit(blank(picked))}>
        <EntryList rows={report.rows.filter((e) => e.date === picked)} edit={edit} book={book} />
      </Panel>
    </div>
  )
}
