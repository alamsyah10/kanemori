import { useState } from 'react'
import { type Account, type Book, id } from '../domain'
import { FormActions } from '../components/FormActions'

export function AccountForm({
  value,
  book,
  save,
}: {
  value?: Account
  book: Book
  save: (book: Book) => Promise<boolean>
}) {
  const [account, set] = useState<Account>(
    value ?? { id: id(), name: '', initial: 0, type: 'Bank', saveRest: false },
  )
  const update = (x: Partial<Account>) => set({ ...account, ...x })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save({
          ...book,
          accounts: value
            ? book.accounts.map((x) => (x.id === account.id ? account : x))
            : [...book.accounts, account],
        })
      }}
    >
      <label>
        Nama rekening
        <input
          autoFocus
          required
          maxLength={70}
          value={account.name}
          placeholder="Misalnya Bank Utama"
          onChange={(e) => update({ name: e.target.value })}
        />
      </label>
      <label>
        Jenis rekening
        <select
          value={account.type}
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
          defaultValue={account.initial}
          onChange={(e) => update({ initial: Number(e.target.value) })}
        />
      </label>
      <small>
        Saldo sebelum transaksi pertama di aplikasi. Untuk utang kartu, gunakan angka negatif.
      </small>
      <label className="check">
        <input
          type="checkbox"
          checked={account.saveRest}
          onChange={(e) => update({ saveRest: e.target.checked })}
        />
        Simpan sisa sebagai tabungan pribadi
      </label>
      <small>
        Sisa positif setelah rencana dan alokasi rekening ini dikeluarkan dari dana bebas.
      </small>
      <FormActions
        remove={
          value
            ? () => {
                if (book.entries.some((e) => [e.account, e.to].includes(account.id)))
                  return alert(
                    'Rekening masih terhubung ke transaksi. Ubah transaksi terkait dahulu.',
                  )
                if (confirm('Hapus rekening ini?'))
                  save({ ...book, accounts: book.accounts.filter((x) => x.id !== account.id) })
              }
            : undefined
        }
      />
    </form>
  )
}
