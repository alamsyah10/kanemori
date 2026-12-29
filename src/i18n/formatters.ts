import { locale } from './index'
export function fmt(d: string, year = false) {
  return new Intl.DateTimeFormat(locale(), {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
  }).format(new Date(d))
}
export const yen = (v: number) => (v < 0 ? '−' : '') + '¥' + Math.abs(v).toLocaleString(locale())

export const shortMonth = (d: string) =>
  new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' }).format(new Date(d))
export function weekdays() {
  const formatter = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' })
  // Monday first, matching the calendar grid.
  return Array.from({ length: 7 }, (_, i) => formatter.format(Date.UTC(2026, 0, 5 + i)))
}
