import { expect, it } from 'vitest'
import { blank, empty, overview, period, validate } from '../src/domain'
import { changeStatus, removeEntry, saveEntry } from '../src/transactions/editEntries'
import { mergeBooks } from '../src/sync/merge'

const due = '2026-12-24',
  payday = '2026-12-25'
const allocation = { ...blank('2026-12-01', 'budget'), name: 'Home', amount: 60000, account: 'a' }
const spent = {
  ...blank('2026-12-10'),
  name: 'Shopping',
  account: 'a',
  amount: 50000,
  budgetId: allocation.id,
  done: true,
}
const plan = { ...spent, id: 'bill', name: 'Bill', date: due, amount: 3000, done: false }
const book = validate({
  ...empty(),
  accounts: [{ id: 'a', name: 'Cash', initial: 100000, type: 'Tunai', saveRest: false }],
  entries: [allocation, spent, plan],
})
const settle = (date: string) => changeStatus(plan, plan, true, date)
const save = (e: typeof plan) =>
  validate({ ...book, entries: saveEntry(book.entries, e, { months: 1, includeFuture: false }) })
const next = period(payday, 25),
  prior = period(due, 25)

it.each([due, payday, '2027-02-01'])(
  'charges the account once on %s without releasing the allocation',
  (date) => {
    const payment = settle(date)
    expect(payment).toMatchObject({ id: 'bill', date, dueDate: due, budgetId: allocation.id })
    const b = save(payment)
    const report = overview(b, period(date, 25))
    expect(report).toMatchObject({
      balance: 47000,
      bills: 0,
      allocationLeft: 7000,
      free: 40000,
      spent: date === due ? 53000 : 3000,
    })
    expect(report.budgets[0]).toMatchObject({ paid: 53000, planned: 0 })
    if (date > due) {
      expect(overview(b, prior)).toMatchObject({
        balance: 50000,
        bills: 3000,
        allocationLeft: 7000,
        free: 40000,
        spent: 50000,
        plans: [],
      })
      expect(overview(b, prior).rows.map((e) => e.id)).not.toContain(plan.id)
    }
    expect(validate(JSON.parse(JSON.stringify(b)))).toEqual(b)
    expect(mergeBooks(book, b, book)).toEqual(b)
  },
)

it('edits, reopens and removes a payment without duplicating it', () => {
  const edited = { ...settle(payday), amount: 4000, date: '2026-12-27' }
  const b = save(edited)
  expect(overview(b, next)).toMatchObject({
    balance: 46000,
    allocationLeft: 6000,
    free: 40000,
    spent: 4000,
  })
  const reopened = changeStatus(edited, edited, false)
  expect(reopened).toEqual({ ...plan, amount: 4000 })
  expect(overview(save(reopened), next)).toMatchObject({ bills: 4000, balance: 50000, free: 40000 })
  expect(overview({ ...b, entries: removeEntry(b.entries, edited, false) }, next)).toMatchObject({
    bills: 0,
    balance: 50000,
    allocationLeft: 10000,
  })
})

it('rejects unrelated allocations, invalid dates and missing references', () => {
  expect(() => save({ ...settle(payday), dueDate: payday })).toThrow()
  expect(() => save({ ...settle(payday), dueDate: '2026-02-31' })).toThrow()
  expect(() => save({ ...settle(payday), budgetId: 'missing' })).toThrow()
  expect(() => save({ ...plan, dueDate: due })).toThrow()
})
