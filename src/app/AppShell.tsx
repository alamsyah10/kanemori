import { fmt } from '../i18n/formatters'
import { t, label as translateLabel, message } from '../i18n'
import type { ReactNode } from 'react'
import {
  Settings2,
  ChevronDown,
  ChevronLeft,
  CalendarRange,
  ChevronRight,
  Plus,
  Cloud,
  CloudAlert,
  Wallet,
  FlaskConical,
  ReceiptText,
} from 'lucide-react'
import { type Range } from '../domain'
import type { Local } from '../storage'
import type { Sync } from '../sync/useSync'
import { nav, type Navigation, type Page } from './navigation'

type ShellProps = {
  children: ReactNode
  page: Page
  range: Range
  local: Local
  sync: Pick<Sync, 'drive' | 'status'>
  hidden: boolean
  problem: boolean
  navigation: Navigation
  add: () => void
  step: (offset: number) => void
}

function bookStatus(local: Local, connected: boolean, problem: boolean) {
  if (local.mode === 'demo') return { icon: FlaskConical, label: t('demo') }
  if (problem) return { icon: CloudAlert, label: t('checkDrive') }
  if (connected) return { icon: Cloud, label: local.family ? t('family') : t('drive') }
  return { icon: Wallet, label: local.family ? t('local') : t('personal') }
}

export function AppShell({
  children,
  page,
  range,
  local,
  sync,
  hidden,
  problem,
  navigation,
  add,
  step,
}: ShellProps) {
  const { icon: StatusIcon, label } = bookStatus(local, !!sync.drive, problem)
  const { visit, open } = navigation
  const tools = () => open({ kind: 'tools' })
  const demo = local.mode === 'demo'
  const personalStart = !demo && !local.book.accounts.length
  const dates =
    fmt(range.start, range.start.slice(0, 4) !== range.end.slice(0, 4)) +
    ' – ' +
    fmt(range.end, true)
  const shortcuts = (Object.keys(nav) as Page[]).map((key) => {
    const [text, Icon] = nav[key]
    return (
      <button key={key} className={page === key ? 'active' : ''} onClick={() => visit(key)}>
        <Icon />
        {translateLabel(text)}
      </button>
    )
  })
  return (
    <>
      <div className="top">
        <div className="wrap bar">
          <button className="brand" onClick={() => visit('home')}>
            <img src="./icon.svg" alt="" />
            Kanemori
          </button>
          <nav>{shortcuts}</nav>
          <div className="toolsbar">
            <button className={'mode ' + (problem ? 'over' : '')} onClick={tools}>
              <StatusIcon />
              {label}
              <ChevronDown />
            </button>
            <button className="icon" aria-label={t('settings')} onClick={tools}>
              <Settings2 />
            </button>
          </div>
        </div>
      </div>
      <main className={'wrap ' + (hidden && page === 'home' ? 'private' : '')}>
        <div className="titlebar">
          <h1>{page === 'home' ? t('overviewTitle') : translateLabel(nav[page][0])}</h1>
          <div className="controls">
            <div className="period">
              <button aria-label={t('prev')} onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button onClick={() => open({ kind: 'period' })}>
                <CalendarRange />
                {dates}
              </button>
              <button aria-label={t('next')} onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
            <button className="primary mainadd" onClick={add}>
              <Plus />
              {personalStart ? t('addAccount') : t('addEntry')}
            </button>
          </div>
        </div>
        {children}
        <div className="foot">
          <ReceiptText />{' '}
          {demo ? t('demoBook') : local.family ? t('familyBook') : t('personalBook')} ·{' '}
          {message(sync.status)} · JPY
        </div>
      </main>
      <nav className="dock">
        {shortcuts.slice(0, 2)}
        <button className="plus" aria-label={t('record')} onClick={add}>
          <Plus />
        </button>
        {shortcuts.slice(2)}
      </nav>
    </>
  )
}
