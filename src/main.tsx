import { readInvitation } from './sync/invitation'
import { t, message } from './i18n'
import { errorMessage } from './errors'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { Landing } from './pages/Landing'
import { type Mode, read, savedMode } from './storage'
import './style.css'

const root = createRoot(document.getElementById('root')!)
const url = new URL(location.href)

async function openBook(mode: Mode) {
  if (!window.isSecureContext) throw Error('Gunakan localhost atau HTTPS untuk membuka Kanemori.')
  const local = await read(mode)
  if (localStorage.getItem('kanemori.mode') !== mode) localStorage.setItem('kanemori.mode', mode)
  if (url.searchParams.has('welcome')) {
    url.searchParams.delete('welcome')
    history.replaceState(null, '', url)
  }
  root.render(<App initial={local} />)
  window.scrollTo(0, 0)
}

async function start() {
  // The public page and its legal links must also work with storage blocked.
  const invited = !url.searchParams.has('welcome') && readInvitation(location.hash) !== undefined
  const previous = url.searchParams.has('welcome')
    ? undefined
    : await savedMode().catch(() => undefined)
  const mode = previous ?? (invited ? 'personal' : undefined)
  if (!mode) {
    root.render(<Landing openBook={openBook} />)
    return
  }
  try {
    await openBook(mode)
  } catch (e) {
    root.render(
      <main>
        <h1>{t('unavailable')}</h1>
        <p>{message(errorMessage(e))}</p>
        <p>{t('storageHint')}</p>
      </main>,
    )
  }
}
start()
