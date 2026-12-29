import { fmt, yen, shortMonth } from '../i18n/formatters'
import { t, label } from '../i18n'
import { Repeat2, ChevronRight } from 'lucide-react'
import { type Entry, type Book, today } from '../domain'
import { EmptyState } from '../components/Panel'
import { symbols } from './entryKinds'

type ListProps = { rows: Entry[]; book: Book; edit: (entry: Entry) => void; agenda?: boolean }
export function EntryList({ rows, book, edit, agenda }: ListProps) {
  if (!rows.length) return <EmptyState>{agenda ? t('emptyPlans') : t('emptyEntries')}</EmptyState>
  const account = (id: string) => book.accounts.find((a) => a.id === id)?.name
  return (
    <div>
      {rows.map((entry) => {
        const Icon = symbols[entry.kind],
          over = !entry.done && entry.kind !== 'budget' && entry.date < today(),
          transfer = entry.kind === 'transfer'
        return (
          <button className="item" key={entry.id} onClick={() => edit(entry)}>
            {agenda ? (
              <span className={'dateTile ' + (over ? 'over' : '')}>
                <b>{Number(entry.date.slice(-2))}</b>
                {shortMonth(entry.date)}
              </span>
            ) : (
              <span className={'tile ' + entry.kind}>
                <Icon size={19} />
              </span>
            )}
            <span className="fill">
              {entry.name}
              {entry.series && <Repeat2 size={13} />}
              <small>
                {!agenda && fmt(entry.date) + ' · '}
                {account(entry.account) || label(entry.category)}
                {entry.dueDate &&
                  entry.dueDate !== entry.date &&
                  ' · ' + t('due', { date: fmt(entry.dueDate, true) })}
                {transfer && ' → ' + account(entry.to)}
                {over ? ' · ' + t('overdue') : ''}
                {entry.fee > 0 ? ' · ' + t('fee') + ' ' + yen(entry.fee) : ''}
              </small>
            </span>
            <span className={'cash ' + entry.kind}>
              {entry.kind === 'income' ? '+' : !agenda && entry.kind === 'expense' ? '−' : ''}
              {yen(entry.amount)}
              {!agenda && (
                <small>
                  {entry.kind === 'budget' ? t('budget') : entry.done ? t('done') : t('planned')}
                </small>
              )}
            </span>
            {agenda ? <ChevronRight size={16} /> : null}
          </button>
        )
      })}
    </div>
  )
}
