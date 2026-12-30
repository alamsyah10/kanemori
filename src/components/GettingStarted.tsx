import { ChevronRight, Mail, Users, Wallet } from 'lucide-react'
import type { Navigation } from '../app/navigation'
import { t } from '../i18n'

export function GettingStarted({ open }: Pick<Navigation, 'open'>) {
  const paths = [
    [Wallet, 'startPersonal', 'startHint', { kind: 'account' }],
    [Users, 'createBook', 'startCreateHint', { kind: 'tools', setup: 'create' }],
    [Mail, 'joinBook', 'startJoinHint', { kind: 'tools', setup: 'join' }],
  ] as const
  return (
    <section className="welcome getting-started" aria-labelledby="start-title">
      <h2 id="start-title">{t('start')}</h2>
      <div className="start-paths">
        {paths.map(([Icon, title, hint, screen]) => (
          <button
            key={title}
            onClick={() => open(screen)}
            aria-labelledby={title}
            aria-describedby={hint}
          >
            <Icon aria-hidden="true" />
            <span>
              <b id={title}>{t(title)}</b>
              <small id={hint}>{t(hint)}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
      </div>
      <button className="link" onClick={() => open({ kind: 'tools' })}>
        {t('importConnect')}
      </button>
    </section>
  )
}
