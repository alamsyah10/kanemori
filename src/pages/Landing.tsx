import { readInvitation } from '../sync/invitation'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  ChartPie,
  CalendarDays,
  ChevronDown,
  CirclePlay,
  Cloud,
  Globe2,
  HardDrive,
  PiggyBank,
  ReceiptText,
  Wallet,
  WifiOff,
} from 'lucide-react'
import { LanguageSelect } from '../components/LanguageSwitcher'
import { message, t } from '../i18n'
import { yen } from '../i18n/formatters'
import { errorMessage } from '../errors'
import type { Mode } from '../storage'
import { useAppUpdate } from '../updates'

// A fixed illustration, independent of private records and the editable demo.
const example = [
  ['totalBalance', Wallet, 250000],
  ['bills', ReceiptText, -80000],
  ['remaining', ChartPie, -35000],
  ['savings', PiggyBank, -50000],
] as const

function Preview() {
  return (
    <figure className="landing-preview">
      <figcaption>
        <span>{t('demo')}</span>
        {t('free')}
        <strong>{yen(example.reduce((sum, [, , value]) => sum + value, 0))}</strong>
      </figcaption>
      <dl>
        {example.map(([label, Icon, value]) => (
          <div key={label}>
            <dt>
              <Icon aria-hidden="true" />
              {t(label)}
            </dt>
            <dd>{yen(value)}</dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

export function Landing({ openBook }: { openBook: (mode: Mode) => Promise<void> }) {
  const { i18n } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useAppUpdate(busy)
  useEffect(() => {
    function followLink() {
      if (readInvitation(location.hash) !== undefined && !busy) {
        const link = new URL(location.href)
        link.searchParams.delete('welcome')
        history.replaceState(history.state, '', link)
        location.reload()
      }
    }
    window.addEventListener('hashchange', followLink)
    return () => window.removeEventListener('hashchange', followLink)
  }, [busy])

  async function enter(mode: Mode) {
    setBusy(true)
    try {
      await openBook(mode)
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="landing">
      <header>
        <div className="brand">
          <img src="./icon.svg" alt="" />
          Kanemori
        </div>
        <div className="landing-language">
          <Globe2 aria-hidden="true" />
          <LanguageSelect />
          <ChevronDown aria-hidden="true" />
        </div>
      </header>
      <main>
        <div className="landing-hero">
          <div>
            <div className="landing-kicker">
              <CalendarDays size={17} aria-hidden="true" />
              {t('landingCategory')}
            </div>
            <h1>
              {t('landingTitle')} <span>{t('landingPayday')}</span>
            </h1>
            <p>{t('landingIntro')}</p>
            <div className="landing-actions">
              <button className="primary" disabled={busy} onClick={() => enter('personal')}>
                {t('landingStart')}
                <ArrowRight aria-hidden="true" />
              </button>
              <button className="secondary" disabled={busy} onClick={() => enter('demo')}>
                <CirclePlay aria-hidden="true" />
                {t('landingDemo')}
              </button>
            </div>
            {error && (
              <p role="alert">
                {message(error)} {t('storageHint')}
              </p>
            )}
          </div>
          <Preview />
        </div>
        <div className="landing-features">
          {(
            [
              [WifiOff, 'landingOffline', 'landingOfflineText'],
              [HardDrive, 'landingLocal', 'landingLocalText'],
              [Cloud, 'driveOptional', 'landingDriveText'],
            ] as const
          ).map(([Icon, title, detail]) => (
            <section key={title}>
              <Icon aria-hidden="true" />
              <h2>{t(title)}</h2>
              <p>{t(detail)}</p>
            </section>
          ))}
        </div>
      </main>
      <footer>
        <b>Kanemori</b>
        <a href={'./privacy.html#' + i18n.language}>{t('privacyPolicy')}</a>
        <a href={'./terms.html#' + i18n.language}>{t('termsOfService')}</a>
      </footer>
    </div>
  )
}
