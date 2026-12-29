import { yen, fmt } from '../i18n/formatters'
import { t, label } from '../i18n'
import { useState } from 'react'
import { Check } from 'lucide-react'
import { type Book, type Entry, blank, period, inside, today, categories } from '../domain'
import { FormActions } from '../components/FormActions'
import { kinds, symbols } from './entryKinds'
import { removeEntry, saveEntry, changeStatus } from './editEntries'

export function EntryForm({
  value,
  book,
  save,
  onAccount,
}: {
  value: Entry
  book: Book
  save: (book: Book) => Promise<boolean>
  onAccount: () => void
}) {
  const original = book.entries.find((entry) => entry.id === value.id)
  const [draft, setDraft] = useState(value),
    [months, setMonths] = useState(1)
  const [includeFuture, setIncludeFuture] = useState(false)
  const patch = (x: Partial<Entry>) => setDraft((prev) => ({ ...prev, ...x }))
  const transfer = draft.kind === 'transfer',
    budget = draft.kind === 'budget'
  const range = period(draft.dueDate || draft.date || today(), book.payday)
  const allocations = book.entries.filter(
    (t) => t.kind === 'budget' && inside(t, range) && t.id !== draft.id,
  )
  const funding = book.entries.find((e) => e.kind === 'budget' && e.id === draft.budgetId)
  if (funding && !allocations.includes(funding)) allocations.push(funding)
  const remaining = funding
    ? funding.amount -
      book.entries.reduce(
        (total, e) => (e.budgetId === funding.id && e.id !== draft.id ? total + e.amount : total),
        0,
      ) -
      draft.amount
    : 0
  const options = book.accounts.map((a) => (
    <option key={a.id} value={a.id}>
      {a.name}
    </option>
  ))
  function submit() {
    if (draft.done && draft.date > today()) {
      alert(t('futureDate'))
      return
    }
    const entries = saveEntry(book.entries, draft, { months, includeFuture })
    save({ ...book, entries })
  }
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault()
        submit()
      }}
    >
      <div className="switches">
        {(Object.keys(kinds) as Entry['kind'][]).map((k) => {
          const Icon = symbols[k]
          return (
            <button
              type="button"
              key={k}
              disabled={!!original?.series && k !== original.kind}
              className={draft.kind === k ? 'on' : ''}
              onClick={() => {
                if (k !== draft.kind) {
                  setDraft({
                    ...blank(draft.date, k),
                    id: draft.id,
                    account: draft.account,
                    name: draft.name,
                    amount: draft.amount,
                    note: draft.note,
                  })
                  setMonths(1)
                }
              }}
            >
              <Icon size={16} />
              {label(kinds[k])}
            </button>
          )
        })}
      </div>
      {transfer && book.accounts.length < 2 ? (
        <>
          <p>{t('needTwo')}</p>
          <button className="secondary" type="button" onClick={onAccount}>
            {t('addAccount')}
          </button>
        </>
      ) : (
        <>
          {original && !original.done && !budget && !draft.done && (
            <button
              className="secondary"
              type="button"
              onClick={() => setDraft(changeStatus(draft, original, true, today()))}
            >
              <Check />
              {t('payToday')}
            </button>
          )}
          <label>
            {t('amount')}
            <input
              autoFocus
              required
              inputMode="numeric"
              placeholder="0"
              type="number"
              min={1}
              max={1e11}
              step="1"
              value={draft.amount || ''}
              onChange={(x) => patch({ amount: Number(x.target.value) })}
            />
          </label>
          <label>
            {t('entryName')}
            <input
              required={!transfer}
              maxLength={120}
              value={draft.name}
              onChange={(x) => patch({ name: x.target.value })}
              placeholder={
                transfer ? t('transfer') : budget ? t('exampleBudget') : t('exampleExpense')
              }
            />
          </label>
          <div className="pair">
            <label>
              {draft.dueDate ? t('paidOn') : t('date')}
              <input
                type="date"
                required
                min="1901-01-01"
                max="9998-12-31"
                value={draft.date}
                onChange={(x) =>
                  patch({
                    date: x.target.value,
                    done: draft.done && (!!draft.dueDate || x.target.value <= today()),
                  })
                }
              />
            </label>
            {!budget ? (
              <label>
                {t('status')}
                <select
                  value={draft.done ? 'yes' : 'no'}
                  onChange={(x) =>
                    setDraft(changeStatus(draft, original, x.target.value === 'yes'))
                  }
                >
                  <option value="no">{t('planned')}</option>
                  <option value="yes">{t('done')}</option>
                </select>
              </label>
            ) : (
              <label>
                {t('type')}
                <select disabled>
                  <option>{t('budgets')}</option>
                </select>
              </label>
            )}
          </div>
          <div className="pair">
            <label>
              {transfer ? t('from') : t('account')}
              <select
                value={draft.account}
                required={draft.done || transfer}
                onChange={(x) => patch({ account: x.target.value })}
              >
                <option value="">
                  {draft.done || transfer ? t('chooseAccount') : t('unassignedAccount')}
                </option>
                {options}
              </select>
            </label>
            {transfer ? (
              <label>
                {t('destination')}
                <select required value={draft.to} onChange={(x) => patch({ to: x.target.value })}>
                  <option value="">{t('chooseTarget')}</option>
                  {options}
                </select>
              </label>
            ) : (
              <label>
                {t('category')}
                <select
                  value={draft.category}
                  onChange={(x) => patch({ category: x.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {label(c)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {transfer && (
            <label>
              {t('transferFee')}
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={draft.fee || ''}
                onChange={(x) => patch({ fee: Number(x.target.value) })}
              />
            </label>
          )}
          {draft.kind === 'expense' && allocations.length > 0 && (
            <label>
              {t('useBudget')}
              <select value={draft.budgetId} onChange={(x) => patch({ budgetId: x.target.value })}>
                <option value="">{t('noBudget')}</option>
                {allocations.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({yen(t.amount)})
                  </option>
                ))}
              </select>
            </label>
          )}
          {draft.dueDate && (
            <div className="box" role="status">
              <b>{t('due', { date: fmt(draft.dueDate, true) })}</b>
              {draft.date && <p>{t('posting', { date: fmt(draft.date, true) })}</p>}
              {funding && (
                <small>
                  {funding.name} · {fmt(funding.date, true)} ·{' '}
                  {remaining < 0 ? t('over') + ' ' : t('left') + ' '}
                  {yen(Math.abs(remaining))}
                </small>
              )}
            </div>
          )}
          {budget && <small>{t('budgetHint')}</small>}
          {!original && !draft.budgetId && (
            <label>
              {t('recurring')}
              <select value={months} onChange={(x) => setMonths(Number(x.target.value))}>
                {[1, 3, 6, 12, 24].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? t('once') : t('monthly', { n })}
                  </option>
                ))}
              </select>
            </label>
          )}
          {original?.series && (
            <label className="check">
              <input
                type="checkbox"
                checked={includeFuture}
                onChange={(x) => setIncludeFuture(x.target.checked)}
              />
              {t('following')}
            </label>
          )}
          <label>
            {t('note')}
            <input
              maxLength={1000}
              placeholder={t('optional')}
              value={draft.note}
              onChange={(x) => patch({ note: x.target.value })}
            />
          </label>
          <FormActions
            remove={
              original
                ? () => {
                    const question = includeFuture ? t('deleteFuture') : t('deleteEntry')
                    if (confirm(question))
                      save({ ...book, entries: removeEntry(book.entries, original, includeFuture) })
                  }
                : undefined
            }
          />
        </>
      )}
    </form>
  )
}
