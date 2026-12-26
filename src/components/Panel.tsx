import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'

export function Panel({
  title,
  link,
  action,
  children,
  cls = '',
}: {
  title: string
  link?: string
  action?: () => void
  children: ReactNode
  cls?: string
}) {
  return (
    <section className={'panel ' + cls}>
      <header>
        <h2>{title}</h2>
        {action && (
          <button className="link" onClick={action}>
            {link}
            <ArrowRight size={15} />
          </button>
        )}
      </header>
      {children}
    </section>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="none">{children}</div>
}
