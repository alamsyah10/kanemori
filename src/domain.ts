import { z } from 'zod'

export const id = () => crypto.randomUUID()
export const today = () => {
  const d = new Date()
  return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const addDays = (date: string, n: number) => iso(Date.parse(date) + n * 86400000)
export function month(date: string, n: number, day = 1) {
  const d = new Date(date),
    m = d.getUTCMonth() + n,
    y = d.getUTCFullYear()
  return iso(Date.UTC(y, m, Math.min(day, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())))
}
export function period(anchor: string, payday: number, offset = 0) {
  const start = month(anchor, offset - (anchor < month(anchor, 0, payday) ? 1 : 0), payday)
  return { start, end: addDays(month(start, 1, payday), -1) }
}
export function fmt(d: string, year = false) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
  }).format(new Date(d))
}
export const yen = (v: number) => (v < 0 ? '−' : '') + '¥' + Math.abs(v).toLocaleString('id-ID')
export const categories = [
  'Makanan',
  'Belanja',
  'Tempat tinggal',
  'Transportasi',
  'Tagihan',
  'Keluarga',
  'Kesehatan',
  'Hiburan',
  'Tabungan',
  'Gaji',
  'Biaya admin',
  'Lainnya',
]
const text = z.string().trim().min(1).max(120)
const money = z.number().int().min(0).max(100_000_000_000)
const account = z.object({
  id: text,
  name: text,
  type: z.enum(['Bank', 'Dompet digital', 'Tunai', 'Kartu kredit', 'Tabungan']),
  initial: z.number().int().min(-1e11).max(1e11),
  saveRest: z.boolean(),
})
const entry = z.object({
  id: text,
  date: z.iso.date(),
  // For a settled bill date is the posting date. Older entries have no due date.
  dueDate: z.iso.date().optional(),
  name: text,
  kind: z.enum(['expense', 'income', 'transfer', 'budget']),
  amount: money,
  account: z.string(),
  to: z.string(),
  fee: money,
  category: text,
  done: z.boolean(),
  note: z.string().max(1000),
  budgetId: z.string(),
  series: z.string(),
})
const schema = z.object({
  version: z.literal(1),
  payday: z.number().int().min(1).max(31),
  accounts: z.array(account).max(200),
  entries: z.array(entry).max(50000),
})
export type Account = z.infer<typeof account>
export type Entry = z.infer<typeof entry>
export type Book = z.infer<typeof schema>
export type Range = ReturnType<typeof period>
export const empty = (): Book => ({ version: 1, payday: 25, accounts: [], entries: [] })
export const blank = (date = today(), kind: Entry['kind'] = 'expense'): Entry => ({
  id: id(),
  date,
  name: '',
  kind,
  amount: 0,
  account: '',
  to: '',
  fee: 0,
  category: kind === 'income' ? 'Gaji' : 'Lainnya',
  done: kind !== 'budget' && date <= today(),
  note: '',
  budgetId: '',
  series: '',
})
export const inside = (e: Entry, p: Range) => e.date >= p.start && e.date <= p.end
export function validate(input: unknown): Book {
  const parsed = schema.safeParse(input)
  if (!parsed.success)
    throw Error(
      'Periksa nama, format tanggal dan nominal yen bulat. Gunakan data Kanemori versi 1.',
    )
  const b = parsed.data,
    accounts = new Set(b.accounts.map((a) => a.id)),
    items = new Map(b.entries.map((e) => [e.id, e]))
  if (
    accounts.size !== b.accounts.length ||
    items.size !== b.entries.length ||
    new Set(b.accounts.map((a) => a.name.toLowerCase())).size !== b.accounts.length
  )
    throw Error('Rekening atau ID duplikat.')
  for (const e of b.entries) {
    if ((e.account && !accounts.has(e.account)) || (e.done && !e.account))
      throw Error('Pilih rekening untuk transaksi yang sudah dibayar.')
    if (e.kind === 'transfer' && (!e.account || !accounts.has(e.to) || e.to === e.account))
      throw Error('Pilih dua rekening berbeda.')
    if (e.kind !== 'transfer' && (e.fee || e.to))
      throw Error('Biaya transfer hanya berlaku untuk transfer.')
    if (e.kind === 'budget' && e.done) throw Error('Catat pemakaian alokasi sebagai pengeluaran.')
    if (e.dueDate && (e.kind !== 'expense' || !e.done))
      throw Error('Tanggal jatuh tempo hanya berlaku untuk tagihan yang sudah dibayar.')
    if (e.budgetId) {
      const target = items.get(e.budgetId)
      if (
        !target ||
        target.kind !== 'budget' ||
        e.kind !== 'expense' ||
        !inside({ ...e, date: e.dueDate ?? e.date }, period(target.date, b.payday)) ||
        e.date < period(target.date, b.payday).start
      )
        throw Error(
          'Pilih alokasi dari periode jatuh tempo. Pembayaran tidak boleh mendahului periode alokasi.',
        )
    }
  }
  return b
}
export function series(e: Entry, n: number): Entry[] {
  if (n < 2) return [e]
  return Array.from({ length: n }, (_, i) => ({
    ...e,
    id: i ? id() : e.id,
    date: month(e.date, i, Number(e.date.slice(-2))),
    series: e.id,
    done: i === 0 && e.done,
    budgetId: i ? '' : e.budgetId,
  }))
}
export const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)
export const outgoing = (e: Entry) =>
  e.kind === 'expense' ? e.amount : e.kind === 'transfer' ? e.fee : 0
export const cash = (e: Entry) => (e.kind === 'income' ? e.amount : -outgoing(e))
// Each transfer has two legs. Only its fee leaves the household.
export function delta(e: Entry, account: string) {
  if (e.kind === 'transfer')
    return e.account === account ? -e.amount - e.fee : e.to === account ? e.amount : 0
  return e.account === account ? cash(e) : 0
}
// The current day and the last day of the pay period both count.
export function dailyBudget(left: number, start: string, p: Range, now: string) {
  if (start < p.start || start > p.end || now > p.end || left <= 0) return
  const from = now > start ? now : start
  const days = 1 + (Date.parse(p.end) - Date.parse(from)) / 86_400_000
  return { days, perDay: Math.floor(left / days) }
}
export type Report = ReturnType<typeof overview>
export function overview(b: Book, p: Range) {
  const all = b.entries.filter((e) => e.date <= p.end)
  const rows = all.filter((e) => inside(e, p)).sort((a, b) => b.date.localeCompare(a.date))
  const posted = all.filter((e) => e.done)
  // For an earlier report, keep the bill reserved until cash actually leaves.
  // These historical reservations must not appear as actionable unpaid bills.
  const settledLater = b.entries.filter((e) => e.dueDate && e.dueDate <= p.end && e.date > p.end)
  const plans = all
    .filter((e) => !e.done && e.kind !== 'budget')
    .sort((a, b) => a.date.localeCompare(b.date))
  const commitments = [...plans, ...settledLater].sort((a, b) =>
    (a.dueDate ?? a.date).localeCompare(b.dueDate ?? b.date),
  )
  // Linked purchases release the same amount from their envelope. Unspent allocations carry forward until edited.
  const linked = new Map<string, { paid: number; planned: number }>()
  for (const e of [...all, ...settledLater]) {
    if (!e.budgetId) continue
    const totals = linked.get(e.budgetId) ?? { paid: 0, planned: 0 }
    if (e.done && e.date <= p.end) totals.paid += e.amount
    else totals.planned += e.amount
    linked.set(e.budgetId, totals)
  }
  const budgets = all
    .filter((e) => e.kind === 'budget')
    .map((e) => {
      const { paid, planned } = linked.get(e.id) ?? { paid: 0, planned: 0 }
      const used = paid + planned
      return { ...e, paid, planned, used, left: Math.max(0, e.amount - used) }
    })
  const accounts = b.accounts.map((a) => {
    const balance = a.initial + sum(posted, (e) => delta(e, a.id))
    const pending =
      sum(commitments, (e) => delta(e, a.id)) -
      sum(budgets, (e) => (e.account === a.id ? e.left : 0))
    const ending = balance + pending
    let running = balance,
      short = ''
    for (const e of commitments) {
      running += delta(e, a.id)
      if (running < 0 && !short && delta(e, a.id) < 0) short = e.dueDate ?? e.date
    }
    return { ...a, balance, ending, short, saved: a.saveRest ? Math.max(0, ending) : 0 }
  })
  const balance = sum(accounts, (a) => a.balance)
  const expected = sum(plans, (e) => (e.kind === 'income' ? e.amount : 0))
  const bills = sum(commitments, outgoing)
  const allocationLeft = sum(budgets, (e) => e.left)
  const reserved = bills + allocationLeft
  const savings = sum(accounts, (a) => a.saved)
  const free = balance + expected - reserved - savings
  const spent = sum(
    rows.filter((e) => e.done),
    outgoing,
  )
  const income = sum(
    rows.filter((e) => e.done && e.kind === 'income'),
    (e) => e.amount,
  )
  const groups = categories
    .map((label) => ({
      label,
      value: sum(
        rows.filter(
          (e) =>
            e.done &&
            (e.kind === 'transfer'
              ? 'Biaya admin'
              : categories.includes(e.category)
                ? e.category
                : 'Lainnya') === label,
        ),
        outgoing,
      ),
    }))
    .filter((x) => x.value)
    .sort((a, b) => b.value - a.value)
  return {
    rows,
    plans,
    budgets,
    accounts,
    balance,
    expected,
    reserved,
    bills,
    allocationLeft,
    savings,
    free,
    spent,
    income,
    groups,
  }
}
export function sample(): Book {
  const now = today(),
    p = period(now, 25)
  const b = empty()
  b.accounts = [
    { name: 'Bank Sakura', type: 'Bank', initial: 65000, saveRest: false, id: 'bank' },
    { name: 'Bank Midori', type: 'Bank', initial: 18000, saveRest: true, id: 'save' },
    { name: 'PayPay', type: 'Dompet digital', initial: 8400, saveRest: false, id: 'wallet' },
  ]
  const add = (
    name: string,
    amount: number,
    category: string,
    account: string,
    day: number,
    kind: Entry['kind'] = 'expense',
    done = true,
  ) => {
    const date = done ? [now, addDays(p.start, day)].sort()[0] : addDays(now, day)
    b.entries.push({ ...blank(date, kind), name, amount, category, account, done })
  }
  add('Gaji bulanan', 360000, 'Gaji', 'bank', 0, 'income')
  b.entries.push({
    ...blank(p.start, 'transfer'),
    name: 'Transfer tabungan',
    amount: 90000,
    account: 'bank',
    to: 'save',
    fee: 110,
  })
  add('Kartu kredit', 62000, 'Tagihan', 'bank', 0)
  add('Kereta dan bus', 9500, 'Transportasi', 'bank', 1)
  add('Belanja bulanan', 18600, 'Belanja', 'bank', 2)
  add('Supermarket', 12500, 'Makanan', 'bank', 3)
  add('Kedai kopi', 680, 'Makanan', 'wallet', 4)
  add('Biaya hidup', 45000, 'Makanan', '', 0, 'budget', false)
  add('Sewa apartemen', 65000, 'Tempat tinggal', 'save', 0, 'expense', false)
  add('Internet rumah', 4800, 'Tagihan', 'bank', 1, 'expense', false)
  add('Tagihan gas', 3600, 'Tagihan', 'bank', 2, 'expense', false)
  add('Paket seluler', 5900, 'Tagihan', 'bank', 3, 'expense', false)
  return b
}
