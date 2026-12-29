import { Repeat2, ChevronRight } from 'lucide-react'
import { type Entry, type Book, fmt, yen, today } from '../domain'
import { EmptyState } from '../components/Panel'
import { symbols } from './entryKinds'

type ListProps = { rows: Entry[]; book: Book; edit: (entry: Entry) => void; agenda?: boolean }
export function EntryList({ rows, book, edit, agenda }: ListProps) {
  if (!rows.length)
    return (
      <EmptyState>
        {agenda ? 'Tidak ada rencana yang menunggu.' : 'Tidak ada catatan untuk ditampilkan.'}
      </EmptyState>
    )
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
                {fmt(entry.date).split(' ')[1]}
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
                {account(entry.account) || entry.category}
                {entry.dueDate &&
                  entry.dueDate !== entry.date &&
                  ' · Jatuh tempo ' + fmt(entry.dueDate, true)}
                {transfer && ' → ' + account(entry.to)}
                {over ? ' · Lewat tempo' : ''}
                {entry.fee > 0 ? ' · Biaya ' + yen(entry.fee) : ''}
              </small>
            </span>
            <span className={'cash ' + entry.kind}>
              {entry.kind === 'income' ? '+' : !agenda && entry.kind === 'expense' ? '−' : ''}
              {yen(entry.amount)}
              {!agenda && (
                <small>
                  {entry.kind === 'budget' ? 'Alokasi' : entry.done ? 'Selesai' : 'Rencana'}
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
