import { useEffect, useState } from 'react'

const interval = 5 * 60_000

export function useAppUpdate(paused: boolean) {
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const workers = navigator.serviceWorker
    const build = document.querySelector<HTMLMetaElement>('meta[name="kanemori-build"]')?.content
    // The controller can change before React mounts, or while another tab is open.
    // Comparing builds also avoids a reload on first installation.
    const compare = () => workers.controller?.postMessage('KANEMORI_BUILD')
    const receive = (event: MessageEvent) => {
      if (event.source === workers.controller && event.data?.type === 'KANEMORI_BUILD' && build)
        setPending(event.data.version !== build)
    }
    let registration: ServiceWorkerRegistration | undefined
    let checking = false
    async function check() {
      if (document.hidden || !navigator.onLine || checking) return
      checking = true
      try {
        registration ??= await workers.register('./sw.js', { updateViaCache: 'none' })
        if (registration.active && !registration.installing) await registration.update()
      } catch (error) {
        // A failed install leaves the previous release available offline. Retry later.
        console.warn('Pembaruan Kanemori tertunda', error)
      } finally {
        checking = false
      }
    }
    let lastResume = 0
    function resume() {
      if (document.hidden) return
      compare()
      // Changing tabs often fires both visibilitychange and focus.
      if (Date.now() - lastResume < 5000) return
      lastResume = Date.now()
      void check()
    }
    workers.addEventListener('message', receive)
    workers.addEventListener('controllerchange', compare)
    window.addEventListener('online', check)
    window.addEventListener('focus', resume)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    const timer = window.setInterval(check, interval)
    compare()
    void check()
    return () => {
      clearInterval(timer)
      workers.removeEventListener('message', receive)
      workers.removeEventListener('controllerchange', compare)
      window.removeEventListener('online', check)
      window.removeEventListener('focus', resume)
      window.removeEventListener('pageshow', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])

  useEffect(() => {
    if (!pending || paused) return
    const reload = () => {
      if (!document.hidden && !document.querySelector('dialog[open], input:focus, textarea:focus'))
        window.location.reload()
    }
    let timer: number
    function schedule() {
      window.clearTimeout(timer)
      timer = window.setTimeout(reload, 500)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    document.addEventListener('focusout', schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
      document.removeEventListener('focusout', schedule)
    }
  }, [paused, pending])
  return pending
}
