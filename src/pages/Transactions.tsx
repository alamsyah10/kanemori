import { t, label } from '../i18n'
import { useState } from 'react'
import { Search } from 'lucide-react'
import type { Entry, Book, Report } from '../domain'
import { Panel } from '../components/Panel'
import { EntryList } from '../transactions/EntryList'
import { kinds } from '../transactions/entryKinds'

export function Transactions({
  report,
  book,
  edit,
  initial,
}: {
  report: Report
  book: Book
  edit: (e: Entry) => void
  initial: string
}) {
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState(initial),
    [accountId, setAccountId] = useState('')
  const results = (filter === 'planned' ? report.plans : report.rows).filter(
    (e) =>
      (!accountId || e.account === accountId || e.to === accountId) &&
      (!filter || filter === 'planned' || filter === e.kind || (filter === 'done' && e.done)) &&
      [e.name, e.category, label(e.category), e.note]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  return (
    <Panel title={t('entries', { n: results.length })}>
      <div className="filters">
        <div>
          <Search size={17} />
          <input
            placeholder={t('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label={t('filterEntries')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">{t('allEntries')}</option>
          <option value="planned">{t('pending')}</option>
          <option value="done">{t('done')}</option>
          {Object.entries(kinds).map(([key, v]) => (
            <option key={key} value={key}>
              {label(v)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('filterAccounts')}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          <option value="">{t('allAccounts')}</option>
          {book.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      {filter === 'planned' && <p>{t('plansHint')}</p>}
      <EntryList rows={results} edit={edit} book={book} />
    </Panel>
  )
}
