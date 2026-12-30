import { LayoutDashboard, ArrowRightLeft, CalendarDays, ChartPie } from 'lucide-react'
import type { Account, Entry } from '../domain'

export const nav = {
  home: ['Ringkasan', LayoutDashboard],
  transactions: ['Transaksi', ArrowRightLeft],
  calendar: ['Kalender', CalendarDays],
  reports: ['Laporan', ChartPie],
} as const
export type Page = keyof typeof nav
export type FamilySetup = 'create' | 'join'
export type Screen =
  | { kind: 'account'; item?: Account }
  | { kind: 'entry'; item: Entry }
  | { kind: 'tools'; setup?: FamilySetup; invitedId?: string }
  | { kind: 'detail' | 'period' | 'accounts' }

export type Navigation = {
  visit: (page: Page, filter?: string) => void
  open: (screen: Screen) => void
  edit: (entry: Entry) => void
}
