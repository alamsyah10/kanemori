import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  PiggyBank,
  Trash2,
  X,
  Check,
} from 'lucide-react'
import {
  type Book,
  type Entry,
  type Account,
  blank,
  categories,
  period,
  inside,
  series,
  id,
  today,
  yen,
} from './domain'

export const kinds = { expense: 'Keluar', income: 'Masuk', transfer: 'Transfer', budget: 'Alokasi' }
export const symbols = {
  expense: ArrowUpRight,
  income: ArrowDownLeft,
  transfer: ArrowLeftRight,
  budget: PiggyBank,
}
type Save = (b: Book) => Promise<boolean>
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="Tutup" className="icon" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}
function Actions({ remove }: { remove?: () => void }) {
  return (
    <footer>
      {remove && (
        <button type="button" className="danger" onClick={remove}>
          <Trash2 size={17} />
          Hapus
        </button>
      )}
      <button className="primary" type="submit">
        <Check size={17} />
        Simpan
      </button>
    </footer>
  )
}
export function AccountForm({ value, b, save }: { value?: Account; b: Book; save: Save }) {
  const [a, set] = useState<Account>(
    value ?? { id: id(), name: '', initial: 0, type: 'Bank', saveRest: false },
  )
  const update = (x: Partial<Account>) => set({ ...a, ...x })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save({
          ...b,
          accounts: value ? b.accounts.map((x) => (x.id === a.id ? a : x)) : [...b.accounts, a],
        })
      }}
    >
      <label>
        Nama rekening
        <input
          autoFocus
          required
          maxLength={70}
          value={a.name}
          placeholder="Misalnya Bank Utama"
          onChange={(e) => update({ name: e.target.value })}
        />
      </label>
      <label>
        Jenis rekening
        <select
          value={a.type}
          onChange={(e) => update({ type: e.target.value as Account['type'] })}
        >
          {['Bank', 'Dompet digital', 'Tunai', 'Tabungan', 'Kartu kredit'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Saldo awal (¥)
        <input
          required
          type="number"
          step="1"
          defaultValue={a.initial}
          onChange={(e) => update({ initial: Number(e.target.value) })}
        />
      </label>
      <small>
        Saldo sebelum transaksi pertama di aplikasi. Untuk utang kartu, gunakan angka negatif.
      </small>
      <label className="check">
        <input
          type="checkbox"
          checked={a.saveRest}
          onChange={(e) => update({ saveRest: e.target.checked })}
        />
        Simpan sisa sebagai tabungan pribadi
      </label>
      <small>
        Sisa positif setelah rencana dan alokasi rekening ini dikeluarkan dari dana bebas.
      </small>
      <Actions
        remove={
          value
            ? () => {
                if (b.entries.some((e) => [e.account, e.to].includes(a.id)))
                  return alert(
                    'Rekening masih terhubung ke transaksi. Ubah transaksi terkait dahulu.',
                  )
                if (confirm('Hapus rekening ini?'))
                  save({ ...b, accounts: b.accounts.filter((x) => x.id !== a.id) })
              }
            : undefined
        }
      />
    </form>
  )
}
export function EntryForm({
  value,
  b,
  save,
  onAccount,
}: {
  value: Entry
  b: Book
  save: Save
  onAccount: () => void
}) {
  const original = b.entries.find((e) => e.id === value.id)
  const [e, set] = useState(value),
    [months, repeat] = useState(1)
  const [future, changeFuture] = useState(false)
  const patch = (x: Partial<Entry>) => set((prev) => ({ ...prev, ...x }))
  const transfer = e.kind === 'transfer',
    budget = e.kind === 'budget'
  const p = period(e.date || today(), b.payday)
  const plans = b.entries.filter((t) => t.kind === 'budget' && inside(t, p) && t.id !== e.id)
  const options = b.accounts.map((a) => (
    <option key={a.id} value={a.id}>
      {a.name}
    </option>
  ))
  const affects = (x: Entry) =>
    future && x.series && x.series === original?.series && !x.done && x.date > original!.date
  function submit() {
    if (e.done && e.date > today()) {
      alert('Gunakan tanggal pembayaran aktual atau pilih Rencana.')
      return
    }
    const entry = { ...e, name: e.name.trim() || (transfer ? 'Transfer' : '') }
    let entries = original
      ? b.entries.map((x) =>
          x.id === e.id
            ? entry
            : affects(x)
              ? {
                  ...x,
                  amount: e.amount,
                  name: entry.name,
                  fee: e.fee,
                  account: e.account,
                  to: e.to,
                  category: e.category,
                  note: e.note,
                }
              : x,
        )
      : [...b.entries, ...series(entry, months)]
    save({ ...b, entries })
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
          const I = symbols[k]
          return (
            <button
              type="button"
              key={k}
              disabled={!!original?.series && k !== original.kind}
              className={e.kind === k ? 'on' : ''}
              onClick={() => {
                if (k !== e.kind) {
                  patch({
                    ...blank(e.date, k),
                    id: e.id,
                    account: e.account,
                    name: e.name,
                    amount: e.amount,
                    note: e.note,
                  })
                  repeat(1)
                }
              }}
            >
              <I size={16} />
              {kinds[k]}
            </button>
          )
        })}
      </div>
      {transfer && b.accounts.length < 2 ? (
        <>
          <p>Transfer membutuhkan dua rekening berbeda.</p>
          <button className="secondary" type="button" onClick={onAccount}>
            Tambah rekening
          </button>
        </>
      ) : (
        <>
          {original && !original.done && !budget && !e.done && (
            <button
              className="secondary"
              type="button"
              onClick={() =>
                patch({
                  done: true,
                  date: today(),
                  budgetId: inside({ ...e, date: today() }, p) ? e.budgetId : '',
                })
              }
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
              value={e.amount || ''}
              onChange={(x) => patch({ amount: Number(x.target.value) })}
            />
          </label>
          <label>
            Nama transaksi
            <input
              required={!transfer}
              maxLength={120}
              value={e.name}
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
              Tanggal
              <input
                type="date"
                required
                min="1901-01-01"
                max="9998-12-31"
                value={e.date}
                onChange={(x) =>
                  patch({
                    date: x.target.value,
                    done: e.done && x.target.value <= today(),
                    budgetId:
                      x.target.value >= p.start && x.target.value <= p.end ? e.budgetId : '',
                  })
                }
              />
            </label>
            {!budget ? (
              <label>
                Status
                <select
                  value={e.done ? 'yes' : 'no'}
                  onChange={(x) => patch({ done: x.target.value === 'yes' })}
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
                value={e.account}
                required={e.done || transfer}
                onChange={(x) => patch({ account: x.target.value })}
              >
                <option value="">
                  {e.done || transfer ? 'Pilih rekening' : 'Belum ditentukan'}
                </option>
                {options}
              </select>
            </label>
            {transfer ? (
              <label>
                Tujuan
                <select required value={e.to} onChange={(x) => patch({ to: x.target.value })}>
                  <option value="">Pilih tujuan</option>
                  {options}
                </select>
              </label>
            ) : (
              <label>
                Kategori
                <select value={e.category} onChange={(x) => patch({ category: x.target.value })}>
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
                value={e.fee || ''}
                onChange={(x) => patch({ fee: Number(x.target.value) })}
              />
            </label>
          )}
          {e.kind === 'expense' && plans.length > 0 && (
            <label>
              Gunakan alokasi
              <select value={e.budgetId} onChange={(x) => patch({ budgetId: x.target.value })}>
                <option value="">Tanpa alokasi</option>
                {plans.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({yen(t.amount)})
                  </option>
                ))}
              </select>
            </label>
          )}
          {budget && (
            <small>
              Alokasi menyisihkan dana. Saat mencatat pengeluaran, pilih alokasi ini agar saldo
              bebas tidak berkurang dua kali. Sisa alokasi terus dicadangkan sampai kamu
              mengubahnya.
            </small>
          )}
          {!original && !e.budgetId && (
            <label>
              Pengulangan
              <select value={months} onChange={(x) => repeat(Number(x.target.value))}>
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
                checked={future}
                onChange={(x) => changeFuture(x.target.checked)}
              />
              Terapkan juga ke rencana berikutnya dalam seri ini (tanggal dan status tetap)
            </label>
          )}
          <label>
            Catatan
            <input
              maxLength={1000}
              placeholder="Opsional"
              value={e.note}
              onChange={(x) => patch({ note: x.target.value })}
            />
          </label>
          <Actions
            remove={
              original
                ? () => {
                    if (
                      confirm(
                        future
                          ? 'Hapus transaksi ini dan rencana berikutnya dalam seri?'
                          : 'Hapus transaksi ini?',
                      )
                    )
                      save({ ...b, entries: b.entries.filter((x) => x.id !== e.id && !affects(x)) })
                  }
                : undefined
            }
          />
        </>
      )}
    </form>
  )
}
