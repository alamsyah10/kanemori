import { type Entry, series } from '../domain'

function follows(original: Entry, candidate: Entry) {
  return (
    !!original.series &&
    candidate.series === original.series &&
    !candidate.done &&
    candidate.date > original.date
  )
}

type EditOptions = { months: number; includeFuture: boolean }

export function saveEntry(entries: Entry[], draft: Entry, options: EditOptions): Entry[] {
  const original = entries.find((item) => item.id === draft.id)
  const name = draft.name.trim() || (draft.kind === 'transfer' ? 'Transfer' : '')
  const entry = { ...draft, name }
  if (!original) return [...entries, ...series(entry, options.months)]

  // Match against the original date even if this occurrence has been rescheduled.
  return entries.map((item) => {
    if (item.id === original.id) return entry
    if (!options.includeFuture || !follows(original, item)) return item
    const { amount, fee, account, to, category, note } = entry
    return { ...item, amount, name, fee, account, to, category, note }
  })
}

export function removeEntry(entries: Entry[], original: Entry, includeFuture: boolean): Entry[] {
  return entries.filter(
    (item) => item.id !== original.id && !(includeFuture && follows(original, item)),
  )
}
