import { Check } from 'lucide-react'
import { type Book, today } from '../domain'
import type { Screen } from './navigation'

export function dialogTitle(screen: Screen, book: Book) {
  switch (screen.kind) {
    case 'account':
      return screen.item ? 'Edit rekening' : 'Tambah rekening'
    case 'accounts':
      return 'Semua rekening'
    case 'entry':
      return book.entries.some((entry) => entry.id === screen.item.id)
        ? 'Edit transaksi'
        : 'Catat transaksi'
    case 'period':
      return 'Pilih periode'
    case 'tools':
      return 'Pengaturan dan data'
    case 'detail':
      return 'Perhitungan dana bebas'
  }
}

export function PeriodPicker({
  anchor,
  go,
  close,
}: {
  anchor: string
  go: (day: string) => void
  close: () => void
}) {
  return (
    <>
      <p>Pilih tanggal dalam periode yang ingin kamu lihat.</p>
      <label>
        Tanggal
        <input
          type="date"
          defaultValue={anchor}
          min="1901-01-01"
          max="9998-12-31"
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) go(e.target.value)
          }}
        />
      </label>
      <footer>
        <button
          className="link"
          onClick={() => {
            go(today())
            close()
          }}
        >
          Periode saat ini
        </button>
        <button className="primary" onClick={close}>
          <Check />
          Pilih
        </button>
      </footer>
    </>
  )
}
