import { expect, it } from 'vitest'
import {
  blank,
  empty,
  period,
  dailyBudget,
  overview,
  series,
  validate,
  type Book,
  type Entry,
} from '../src/domain'
import { latest, combine, lock, unlock, type Snapshot } from '../src/storage'
const p = period('2026-12-31', 25)
function book(): Book {
  return {
    ...empty(),
    accounts: [
      { id: 'a', name: 'Utama', initial: 200000, type: 'Bank', saveRest: false },
      { id: 'b', name: 'Tagihan', initial: 8000, type: 'Bank', saveRest: true },
    ],
  }
}
function row(kind: Entry['kind'], amount: number, opts: Partial<Entry> = {}): Entry {
  return {
    ...blank('2026-12-30', kind),
    name: 'Test',
    account: 'a',
    amount,
    done: kind !== 'budget',
    ...opts,
  }
}
it('keeps payday periods contiguous across leap days and year boundaries', () => {
  expect(p).toEqual({ start: '2026-12-25', end: '2027-01-24' })
  expect(period('2028-02-28', 31)).toEqual({ start: '2028-01-31', end: '2028-02-28' })
  expect(period('2028-02-29', 31)).toEqual({ start: '2028-02-29', end: '2028-03-30' })
  expect(period('2028-03-30', 31, 1).start).toBe('2028-03-31')
})
it('preserves day 31, marking only the first item as paid', () => {
  const list = series(row('expense', 100, { date: '2027-01-31' }), 3)
  expect(list.map((x) => x.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
  expect(list.map((x) => x.done)).toEqual([true, false, false])
})
it('charges a transfer fee once and protects the remainder after bills', () => {
  const b = book()
  b.entries = [
    row('transfer', 92000, { to: 'b', fee: 150 }),
    row('expense', 70000, { account: 'b', done: false }),
  ]
  const r = overview(validate(b), p)
  expect(r.accounts.map((x) => x.balance)).toEqual([107850, 100000])
  expect(r).toMatchObject({ balance: 207850, spent: 150, savings: 30000, free: 107850 })
  b.entries[1].done = true
  expect(overview(b, p)).toMatchObject({ balance: 137850, savings: 30000, free: 107850 })
})
it('reserves allocations once and accounts for overspending', () => {
  const b = book(),
    budget = row('budget', 30000)
  b.entries = [budget, row('expense', 12000, { budgetId: budget.id })]
  expect(overview(validate(b), p).free).toBe(170000)
  b.entries.push(row('expense', 20000, { budgetId: budget.id, done: false }))
  expect(overview(b, p).free).toBe(168000)
  expect(overview(b, p).budgets[0].left).toBe(0)
  expect(() => validate({ ...b, entries: b.entries.slice(1) })).toThrow()
})
it('excludes next payday and does not count planned income as cash', () => {
  const b = book()
  b.entries = [
    row('income', 90000, { done: false }),
    row('expense', 14000, { date: '2027-01-25', done: false }),
  ]
  expect(overview(b, p)).toMatchObject({
    balance: 208000,
    free: 290000,
    expected: 90000,
    reserved: 0,
  })
  expect(overview(b, period('2027-01-25', 25)).free).toBe(276000)
})
it('rejects invalid accounts, fractional yen and malformed dates', () => {
  for (const e of [
    row('transfer', 20, { to: 'a' }),
    row('expense', 0.5),
    row('expense', 1, { date: '2026-02-31' }),
    row('expense', 9, { account: 'x' }),
  ])
    expect(() => validate({ ...book(), entries: [e] })).toThrow()
})
it('warns about overdrafts without making savings negative', () => {
  const b = book()
  b.entries = [row('expense', 12000, { account: 'b', done: false })]
  expect(overview(b, p).accounts[1]).toMatchObject({ saved: 0, ending: -4000, short: '2026-12-30' })
})
it('keeps concurrent versions and recognizes a resolution', () => {
  const a: Snapshot = { book: book(), updated: '', clock: { a: 2 } }
  const b: Snapshot = { ...a, clock: { a: 1, b: 1 } }
  expect(latest([a, b])).toHaveLength(2)
  const c = { ...a, clock: { ...combine([a.clock, b.clock]), a: 3 } }
  expect(latest([a, c, b, c])).toEqual([c])
})
it('accepts only the right passphrase', async () => {
  const enc = await lock(book(), 'long test password')
  expect(await unlock(enc, 'long test password')).toEqual(book())
  await expect(unlock(enc, 'other password')).rejects.toThrow()
})

it('separates planned costs, unused allocations and savings without counting a linked plan twice', () => {
  const b = book(),
    budget = row('budget', 60000)
  const planned = row('expense', 4000, { done: false, budgetId: budget.id })
  b.entries = [
    budget,
    row('expense', 8500, { done: false }),
    row('expense', 6000, { budgetId: budget.id }),
    planned,
    row('transfer', 1000, { to: 'b', fee: 100, done: false }),
  ]
  const before = overview(validate(b), p)
  expect(before.budgets[0]).toMatchObject({ paid: 6000, planned: 4000, used: 10000, left: 50000 })
  expect(before).toMatchObject({
    balance: 202000,
    bills: 12600,
    allocationLeft: 50000,
    reserved: 62600,
    savings: 9000,
    free: 130400,
  })
  planned.done = true
  const after = overview(validate(b), p)
  expect(after.budgets[0]).toMatchObject({ paid: 10000, planned: 0, left: 50000 })
  expect(after).toMatchObject({
    balance: 198000,
    bills: 8600,
    allocationLeft: 50000,
    free: before.free,
  })
  expect(overview(b, period(p.start, 25, 1)).allocationLeft).toBe(50000)
})
it('calculates a whole-yen daily guide only for the applicable days', () => {
  expect(dailyBudget(60000, p.start, p, p.start)).toEqual({ perDay: 1935, days: 31 })
  expect(dailyBudget(987, p.start, p, p.end)).toEqual({ perDay: 987, days: 1 })
  expect(dailyBudget(8000, '2027-01-21', p, p.start)).toEqual({ perDay: 2000, days: 4 })
  expect(dailyBudget(30000, '2026-11-25', p, p.start)).toBeUndefined()
  expect(dailyBudget(30000, p.start, p, '2027-01-25')).toBeUndefined()
  expect(dailyBudget(0, p.start, p, p.start)).toBeUndefined()
})
