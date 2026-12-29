import { expect, it } from 'vitest'
import id from '../src/i18n/locales/id.json'
import en from '../src/i18n/locales/en.json'
import ja from '../src/i18n/locales/ja.json'
import { supported, label, setLanguage, message } from '../src/i18n'
import { categories } from '../src/domain'
const placeholders = (value: string) => (value.match(/{{\w+}}/g) || []).sort()
it('includes every key and interpolation variable in all languages', () => {
  for (const translation of [en, ja]) {
    expect(Object.keys(translation).sort()).toEqual(Object.keys(id).sort())
    for (const key of Object.keys(id) as (keyof typeof id)[]) {
      expect(translation[key].trim()).not.toBe('')
      expect(placeholders(translation[key])).toEqual(placeholders(id[key]))
    }
  }
})
it('falls back to Indonesian and displays translated labels for stable ledger values', () => {
  expect(supported(null)).toBe('id')
  expect(supported('invalid')).toBe('id')
  setLanguage('ja')
  try {
    for (const category of categories) expect(label(category)).not.toEqual(category)
    expect(label('My category')).toEqual('My category')
    expect(message('Tersinkron 12:30')).toBe('同期済み 12:30')
  } finally {
    setLanguage('id')
  }
})
