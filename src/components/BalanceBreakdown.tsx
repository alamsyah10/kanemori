import type { Report } from '../domain'
import { Amounts } from './Amounts'

export function BalanceBreakdown({ report }: { report: Report }) {
  return (
    <>
      <Amounts
        rows={[
          [report.expected ? 'Saldo tercatat' : 'Saldo', report.balance],
          ['Pemasukan terencana', report.expected],
          ['Tagihan dan biaya terencana', -report.bills],
          ['Sisa alokasi', -report.allocationLeft],
          ['Tabungan sisa rekening', -report.savings],
          ['Dana bebas', report.free],
        ]}
      />
      <p>
        Proyeksi sampai akhir periode mencakup semua rencana yang belum selesai, termasuk periode
        sebelumnya. Penghasilan terencana belum tentu sudah masuk.
      </p>
      {report.accounts.map((a) => (
        <div className="box" key={a.id}>
          <h3>{a.name}</h3>
          <Amounts
            rows={[
              ['Saldo tercatat', a.balance],
              ['Setelah rencana', a.ending],
              ['Disimpan otomatis', a.saved],
            ]}
          />
        </div>
      ))}
      <small>
        Rencana tanpa rekening hanya memengaruhi total. Pilih rekening pada setiap rencana untuk
        menghitung kebutuhan saldo per rekening.
      </small>
    </>
  )
}
