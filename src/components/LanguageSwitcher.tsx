import { useTranslation } from 'react-i18next'
import { languages, setLanguage, t } from '../i18n'

export function LanguageSwitcher() {
  const { i18n } = useTranslation()
  return (
    <div>
      <label>
        {t('language')}
        <select value={i18n.language} onChange={(e) => setLanguage(e.target.value)}>
          {Object.entries(languages).map(([code, name]) => (
            <option key={code} lang={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <small>{t('languageHint')}</small>
    </div>
  )
}
