import { Landmark, Wallet, Banknote, CreditCard, PiggyBank, ChevronRight, Plus } from 'lucide-react'
import { type Account, type Report, yen } from '../domain'

const accountIcon = (a: Account) =>
  a.type === 'Dompet digital'
    ? Wallet
    : a.type === 'Tunai'
      ? Banknote
      : a.type === 'Kartu kredit'
        ? CreditCard
        : a.type === 'Tabungan' || a.saveRest
          ? PiggyBank
          : Landmark
export function AccountList({
  report,
  onEdit,
  onShowAll,
  full = false,
}: {
  report: Report
  onEdit: (account?: Account) => void
  onShowAll?: () => void
  full?: boolean
}) {
  return (
    <>
      {report.accounts.slice(0, full ? undefined : 3).map((a, i) => {
        const Icon = accountIcon(a)
        return (
          <button className="acc" key={a.id} onClick={() => onEdit(a)}>
            <span className={'tile c' + (i % 4)}>
              <Icon size={20} />
            </span>
            <span className="fill">
              {a.name}
              <small>{a.saveRest ? 'Sisa ditabung' : a.type}</small>
            </span>
            <strong className={a.balance < 0 ? 'negative' : ''}>{yen(a.balance)}</strong>
            <ChevronRight size={16} />
          </button>
        )
      })}
      {(!report.accounts.length || full) && (
        <button className="secondary add" onClick={() => onEdit()}>
          <Plus />
          Tambah rekening
        </button>
      )}
      {report.accounts.length > 3 && !full && (
        <button className="link" onClick={onShowAll}>
          +{report.accounts.length - 3} rekening lainnya
        </button>
      )}
    </>
  )
}
