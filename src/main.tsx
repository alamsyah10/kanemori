import { errorMessage } from './errors'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { type Mode, read } from './storage'
import './style.css'

async function start() {
  const root = createRoot(document.getElementById('root')!)
  try {
    if (!window.isSecureContext) throw Error('Gunakan localhost atau HTTPS untuk membuka Kanemori.')
    const mode: Mode = localStorage.getItem('kanemori.mode') === 'personal' ? 'personal' : 'demo'
    const local = await read(mode)
    root.render(<App initial={local} />)
  } catch (e) {
    root.render(
      <main>
        <h1>Kanemori tidak bisa dibuka</h1>
        <p>{errorMessage(e)}</p>
        <p>Pastikan penyimpanan situs aktif dan buka melalui HTTPS atau localhost.</p>
      </main>,
    )
  }
}
start()
