import { useState } from 'react'
import { Check } from 'lucide-react'
import {
  type Book,
  type Entry,
  blank,
  period,
  inside,
  today,
  yen,
  categories,
  fmt,
} from '../domain'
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
      alert('Gunakan tanggal pembayaran aktual atau pilih Rencana.')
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
              {kinds[k]}
            </button>
          )
        })}
      </div>
      {transfer && book.accounts.length < 2 ? (
        <>
          <p>Transfer membutuhkan dua rekening berbeda.</p>
          <button className="secondary" type="button" onClick={onAccount}>
            Tambah rekening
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
              Tandai selesai hari ini
            </button>
          )}
          <label>
            Nominal (¥)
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
            Nama transaksi
            <input
              required={!transfer}
              maxLength={120}
              value={draft.name}
              onChange={(x) => patch({ name: x.target.value })}
              placeholder={
                transfer
                  ? 'Transfer'
                  : budget
                    ? 'Misalnya biaya hidup'
                    : 'Misalnya belanja mingguan'
              }
            />
          </label>
          <div className="pair">
            <label>
              {draft.dueDate ? 'Tanggal pembayaran' : 'Tanggal'}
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
                Status
                <select
                  value={draft.done ? 'yes' : 'no'}
                  onChange={(x) =>
                    setDraft(changeStatus(draft, original, x.target.value === 'yes'))
                  }
                >
                  <option value="no">Rencana</option>
                  <option value="yes">Selesai</option>
                </select>
              </label>
            ) : (
              <label>
                Jenis
                <select disabled>
                  <option>Alokasi dana</option>
                </select>
              </label>
            )}
          </div>
          <div className="pair">
            <label>
              {transfer ? 'Dari' : 'Rekening'}
              <select
                value={draft.account}
                required={draft.done || transfer}
                onChange={(x) => patch({ account: x.target.value })}
              >
                <option value="">
                  {draft.done || transfer ? 'Pilih rekening' : 'Belum ditentukan'}
                </option>
                {options}
              </select>
            </label>
            {transfer ? (
              <label>
                Tujuan
                <select required value={draft.to} onChange={(x) => patch({ to: x.target.value })}>
                  <option value="">Pilih tujuan</option>
                  {options}
                </select>
              </label>
            ) : (
              <label>
                Kategori
                <select
                  value={draft.category}
                  onChange={(x) => patch({ category: x.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {transfer && (
            <label>
              Biaya transfer (¥)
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
              Gunakan alokasi
              <select value={draft.budgetId} onChange={(x) => patch({ budgetId: x.target.value })}>
                <option value="">Tanpa alokasi</option>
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
              <b>Jatuh tempo {fmt(draft.dueDate, true)}</b>
              {draft.date && <p>Pembayaran dicatat pada {fmt(draft.date, true)}.</p>}
              {funding && (
                <small>
                  {funding.name} · {fmt(funding.date, true)} ·{' '}
                  {remaining < 0 ? 'Melebihi ' : 'Sisa '}
                  {yen(Math.abs(remaining))}
                </small>
              )}
            </div>
          )}
          {budget && (
            <small>
              Alokasi menyisihkan dana. Saat mencatat pengeluaran, pilih alokasi ini agar saldo
              bebas tidak berkurang dua kali. Sisa alokasi terus dicadangkan sampai kamu
              mengubahnya.
            </small>
          )}
          {!original && !draft.budgetId && (
            <label>
              Pengulangan
              <select value={months} onChange={(x) => setMonths(Number(x.target.value))}>
                {[1, 3, 6, 12, 24].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'Sekali saja' : 'Bulanan, ' + n + ' kali termasuk ini'}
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
              Terapkan juga ke rencana berikutnya dalam seri ini (tanggal dan status tetap)
            </label>
          )}
          <label>
            Catatan
            <input
              maxLength={1000}
              placeholder="Opsional"
              value={draft.note}
              onChange={(x) => patch({ note: x.target.value })}
            />
          </label>
          <FormActions
            remove={
              original
                ? () => {
                    const question = includeFuture
                      ? 'Hapus transaksi ini dan rencana berikutnya dalam seri?'
                      : 'Hapus transaksi ini?'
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
