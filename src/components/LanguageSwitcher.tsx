import { useTranslation } from 'react-i18next'
import { languages, setLanguage, t } from '../i18n'

export function LanguageSelect() {
  const { i18n } = useTranslation()
  return (
    <select
      aria-label={t('language')}
      value={i18n.language}
      onChange={(e) => setLanguage(e.target.value)}
    >
      {Object.entries(languages).map(([code, name]) => (
        <option key={code} lang={code} value={code}>
          {name}
        </option>
      ))}
    </select>
  )
}

export function LanguageSwitcher() {
  useTranslation()
  return (
    <div>
      <label>
        {t('language')}
        <LanguageSelect />
      </label>
      <small>{t('languageHint')}</small>
    </div>
  )
}
