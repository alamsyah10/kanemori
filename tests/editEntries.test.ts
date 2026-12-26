import { expect, it } from 'vitest'
import { blank, series } from '../src/domain'
import { saveEntry, removeEntry } from '../src/transactions/editEntries'

const options = { months: 1, includeFuture: false }
const rent = { ...blank('2026-01-31'), name: 'Rent', amount: 1100, account: 'bank', done: true }

it('adds a recurring transaction without mutating the existing ledger', () => {
  const previous = [rent]
  const next = saveEntry(
    previous,
    {
      ...blank('2026-01-31', 'transfer'),
      name: ' ',
      account: 'bank',
      to: 'cash',
      amount: 100,
      fee: 5,
      done: true,
    },
    { ...options, months: 3 },
  )
  expect(previous).toEqual([rent])
  expect(next.slice(1).map((item) => [item.name, item.date, item.done])).toEqual([
    ['Transfer', '2026-01-31', true],
    ['Transfer', '2026-02-28', false],
    ['Transfer', '2026-03-31', false],
  ])
})

it('changes only the selected occurrence by default', () => {
  const entries = series(rent, 3)
  const updated = saveEntry(entries, { ...entries[1], name: '  New rent  ' }, options)
  expect(updated[1].name).toBe('New rent')
  expect(entries[1].name).toBe('Rent')
  expect(updated[2]).toBe(entries[2])
  expect(removeEntry(entries, entries[1], false)).toEqual([entries[0], entries[2]])
})

it('edits only later unpaid occurrences using the original schedule', () => {
  const [first, second, third, fourth] = series(rent, 4)
  const settled = { ...fourth, done: true }
  const independent = { ...blank('2026-05-01'), name: 'Food' }
  const before = [first, second, third, settled, independent]
  const revision = {
    ...second,
    date: '2026-04-02',
    amount: 1500,
    account: 'other',
    note: 'New rate',
  }
  const updated = saveEntry(before, revision, { ...options, includeFuture: true })
  expect(updated).toEqual([
    first,
    revision,
    { ...third, amount: 1500, account: 'other', note: 'New rate' },
    settled,
    independent,
  ])
  expect(third.amount).toBe(1100)
  expect(removeEntry(before, second, true)).toEqual([first, settled, independent])
})
