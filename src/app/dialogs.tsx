import { t } from '../i18n'
import { Check } from 'lucide-react'
import { type Book, today } from '../domain'
import type { Screen } from './navigation'

export function dialogTitle(screen: Screen, book: Book) {
  switch (screen.kind) {
    case 'account':
      return screen.item ? t('editAccount') : t('addAccount')
    case 'accounts':
      return t('allAccounts')
    case 'entry':
      return book.entries.some((entry) => entry.id === screen.item.id)
        ? t('editEntry')
        : t('addEntry')
    case 'period':
      return t('selectPeriod')
    case 'tools':
      return screen.setup ? t('familyBook') : t('tools')
    case 'detail':
      return t('detail')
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
      <p>{t('pickDate')}</p>
      <label>
        {t('date')}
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
          {t('currentPeriod')}
        </button>
        <button className="primary" onClick={close}>
          <Check />
          {t('choose')}
        </button>
      </footer>
    </>
  )
}
