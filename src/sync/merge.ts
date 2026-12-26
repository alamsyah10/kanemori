import { type Book, validate } from '../domain'

// Three-way merge by stable ID. A missing record is a deletion. Treat each
// transaction as a unit so concurrent changes cannot invent a new transaction.
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
function pick<T>(base: T, ours: T, theirs: T): T {
  if (equal(ours, theirs) || equal(base, theirs)) return ours
  if (equal(base, ours)) return theirs
  throw Error('Dua perubahan pada catatan yang sama.')
}
function records<T extends { id: string }>(before: T[], local: T[], other: T[]) {
  const index = (list: T[]) => new Map(list.map((item) => [item.id, item]))
  const b = index(before),
    a = index(local),
    c = index(other)
  const result: T[] = []
  for (const key of new Set([...c.keys(), ...a.keys()])) {
    const item = pick(b.get(key), a.get(key), c.get(key))
    if (item) result.push(item)
  }
  return result
}

export function mergeBooks(base: Book, local: Book, remote: Book): Book | undefined {
  try {
    return validate({
      version: 1,
      payday: pick(base.payday, local.payday, remote.payday),
      accounts: records(base.accounts, local.accounts, remote.accounts),
      entries: records(base.entries, local.entries, remote.entries),
    })
  } catch {
    // Includes broken references, for example deleting an account while the
    // other device adds a payment to it. Leave both versions untouched.
    return undefined
  }
}
