import { t } from '../i18n'
import { Check, Trash2 } from 'lucide-react'

export function FormActions({ remove }: { remove?: () => void }) {
  return (
    <footer>
      {remove && (
        <button type="button" className="danger" onClick={remove}>
          <Trash2 size={17} />
          {t('delete')}
        </button>
      )}
      <button className="primary" type="submit">
        <Check size={17} />
        {t('save')}
      </button>
    </footer>
  )
}
