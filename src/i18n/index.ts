import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import id from './locales/id.json'
import en from './locales/en.json'
import ja from './locales/ja.json'

export const languages = { id: 'Bahasa Indonesia', en: 'English', ja: '日本語' } as const
type Language = keyof typeof languages
type Message = keyof typeof id
const key = 'kanemori.language'
export function supported(value: string | null): Language {
  return value === 'en' || value === 'ja' ? value : 'id'
}
function preference() {
  try {
    return supported(localStorage.getItem(key))
  } catch {
    return 'id'
  }
}
export const i18n = i18next.createInstance()
void i18n.use(initReactI18next).init({
  lng: preference(),
  fallbackLng: 'id',
  initAsync: false,
  resources: { id: { translation: id }, en: { translation: en }, ja: { translation: ja } },
  interpolation: { escapeValue: false },
})
export const t = (key: Message, values?: Record<string, string | number>) =>
  i18n.t(key, values ?? {})
export const locale = () => ({ id: 'id-ID', en: 'en-US', ja: 'ja-JP' })[supported(i18n.language)]
function updateDocument() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = i18n.language
  document.title = t('title')
}
updateDocument()
i18n.on('languageChanged', updateDocument)
export function setLanguage(value: string) {
  const language = supported(value)
  try {
    localStorage.setItem(key, language)
  } catch {
    /* Keep the session usable without storage. */
  }
  void i18n.changeLanguage(language)
}

// Ledger values and provider messages are stable across languages and shared devices.
const displayKeys = [
  'bank',
  'cash',
  'savings',
  'card',
  'wallet',
  'income',
  'expense',
  'budget',
  'transfer',
  'home',
  'transactions',
  'calendar',
  'reports',
  'food',
  'shopping',
  'housing',
  'transport',
  'bills',
  'family',
  'health',
  'leisure',
  'salary',
  'adminFee',
  'other',
] as const satisfies readonly Message[]
const labels = new Map<string, Message>(displayKeys.map((k) => [id[k], k]))
const original = new Map((Object.keys(id) as Message[]).map((k) => [id[k], k]))
export function label(value: string) {
  const key = labels.get(value)
  return key ? t(key) : value
}
export function message(value: string) {
  if (value.startsWith('Tersinkron ')) return t('synced') + value.slice('Tersinkron'.length)
  const status = /^Google (Docs|Drive) tidak dapat diakses \((\d+)\)/.exec(value)
  if (status) return t('googleError', { service: status[1], code: status[2] })
  const key = original.get(value)
  return key ? t(key) : value
}
