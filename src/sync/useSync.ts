import { errorMessage } from '../errors'
import { useEffect, useState, useRef } from 'react'
import type { SyncProvider } from './provider'
import { type Local, type Snapshot, covers, commit, read } from '../storage'

export function useSync(local: Local, update: (l: Local) => void, paused: boolean) {
  const [drive, connect] = useState<SyncProvider>(),
    [status, setStatus] = useState('Lokal'),
    [conflicts, setConflicts] = useState<Snapshot[]>([])
  const [cycle, setCycle] = useState(0)
  const retryRequested = useRef(false)
  const busy = useRef(false),
    latest = useRef(local),
    active = useRef(drive),
    pausedRef = useRef(paused)
  latest.current = local
  active.current = drive
  pausedRef.current = paused
  const disconnect = () => {
    active.current = undefined
    connect(undefined)
    setStatus('Lokal')
    setConflicts([])
  }
  async function sync() {
    if (!drive || local.mode === 'demo' || paused || conflicts.length) return
    if (busy.current) {
      retryRequested.current = true
      return
    }
    if (!navigator.onLine) {
      setStatus('Offline')
      return
    }
    busy.current = true
    setStatus('Menyinkronkan…')
    try {
      // A tab must still own the current revision when it starts syncing.
      if (active.current !== drive || latest.current !== local || pausedRef.current) return
      const actual = await read('personal')
      if (actual.rev !== local.rev) throw Error('Data berubah di tab lain. Muat ulang.')
      const { adopt, conflict, merge } = await drive.sync(local)
      if (active.current !== drive || latest.current !== local || pausedRef.current) return
      if (conflict) {
        setConflicts(conflict)
        setStatus('Konflik data')
        return
      }
      if (merge && local.family) {
        const family = { ...local.family, base: merge.other }
        update(await commit({ ...local, family }, merge.book, undefined, [merge.other.clock]))
        setStatus('Menyinkronkan…')
        return
      }
      if (adopt) {
        const linked = local.family ? { ...local, family: { ...local.family, base: adopt } } : local
        update(await commit(linked, adopt.book, adopt))
      }
      setStatus(
        'Tersinkron ' +
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      )
    } catch (e) {
      if (active.current === drive) {
        setStatus(errorMessage(e))
        if (errorMessage(e).includes('Sesi Google')) connect(undefined)
      }
    } finally {
      busy.current = false
      if (retryRequested.current) {
        retryRequested.current = false
        setCycle((c) => c + 1)
      }
    }
  }
  useEffect(() => {
    if (!drive || paused || conflicts.length) return
    const timeout = setTimeout(sync, 1000)
    const onFocus = () => {
      if (!document.hidden) sync()
    }
    const timer = setInterval(onFocus, drive.pollIntervalMs)
    window.addEventListener('online', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearTimeout(timeout)
      clearInterval(timer)
      window.removeEventListener('online', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [drive, local, paused, conflicts, cycle])
  async function resolve(chosen: Snapshot) {
    if (
      !confirm('Gunakan versi ini di semua perangkat? Cadangkan versi lain dahulu jika diperlukan.')
    )
      return
    try {
      update(
        await commit(
          local,
          chosen.book,
          undefined,
          conflicts.map((c) => c.clock),
        ),
      )
      setConflicts([])
    } catch (e) {
      setStatus(errorMessage(e))
    }
  }
  async function attach(session: SyncProvider & { readonly documentId: string }, data: Snapshot) {
    if (latest.current !== local || local.family || local.mode !== 'personal')
      throw Error('Data lokal berubah. Coba lagi.')
    const family = { documentId: session.documentId, base: data }
    update(await commit({ ...local, family }, data.book, data))
    connect(session)
    setStatus('Menyinkronkan…')
  }
  async function detach() {
    if (drive || busy.current || !local.family) return
    if (
      !confirm(
        'Lepas tautan di perangkat ini? Data lokal tetap ada. Perubahan yang belum tersinkron tidak akan dikirim. Izin Google Drive tetap sama.',
      )
    )
      return
    update(await commit({ ...local, family: undefined }, local.book))
    setStatus('Lokal')
  }
  const pending = drive && local.family && !covers(local.family.base.clock, local.clock)
  const displayed = pending && status.startsWith('Tersinkron') ? 'Menyinkronkan…' : status
  return { drive, status: displayed, connect, disconnect, sync, conflicts, resolve, attach, detach }
}

export type Sync = ReturnType<typeof useSync>
