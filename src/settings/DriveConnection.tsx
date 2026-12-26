import { useState, useEffect, useRef } from 'react'
import { Cloud } from 'lucide-react'
import { type Local } from '../storage'
import type { Sync } from '../sync/useSync'
import { Drive, authorize, prepareGoogle } from '../sync/drive'
import { Family, familyScope } from '../sync/family'
import { pickDocument } from '../sync/picker'
import type { SettingsAction } from './Settings'

const clientKey = 'kanemori.client'
export type ConnectionProps = {
  local: Local
  sync: Sync
  password: string
  setPassword: (password: string) => void
  setError: (message: string) => void
  busy: boolean
  runAction: SettingsAction
  hasImport: boolean
}

export function DriveConnection({
  local,
  sync,
  password,
  setPassword,
  busy,
  runAction,
  setError,
  hasImport,
}: ConnectionProps) {
  const [client, setClient] = useState(
      localStorage.getItem(clientKey) || import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    ),
    [ready, setReady] = useState(!!window.google?.accounts)
  const [family, setFamily] = useState(!!local.family)
  const [key, setKey] = useState(
    localStorage.getItem('kanemori.picker') || import.meta.env.VITE_GOOGLE_PICKER_KEY || '',
  )
  const [project, setProject] = useState(
    localStorage.getItem('kanemori.project') || import.meta.env.VITE_GOOGLE_PROJECT_NUMBER || '',
  )
  const [join, setJoin] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function start() {
    if (!client.trim().endsWith('.apps.googleusercontent.com'))
      throw Error('Masukkan OAuth client ID untuk aplikasi web.')
    if (password.length < 12) throw Error('Masukkan frasa sandi Drive minimal 12 karakter di atas.')
    if (!ready) {
      await prepareGoogle()
      setReady(true)
      return
    }
    const create = family && !local.family && !join
    const picking = family && !local.family && join
    if (picking && (!key.trim() || !/^\d+$/.test(project.trim())))
      throw Error('Isi API key Google Picker dan Project number dari proyek Google yang sama.')
    if (
      create &&
      !confirm(
        'Buat satu dokumen keluarga terenkripsi dari seluruh buku pribadi perangkat ini? Bagikan hanya kepada pasangan yang kamu percaya.',
      )
    )
      return
    const token = await authorize(client, family ? familyScope : undefined)
    if (!mounted.current) return
    localStorage.setItem(clientKey, client.trim())
    if (!family) sync.connect(new Drive(token, password))
    else if (local.family) sync.connect(Family.reconnect(token, password, local.family.documentId))
    else {
      let linked
      if (create) linked = await Family.create(token, password, local)
      else {
        const documentId = await pickDocument(token, key.trim(), project.trim())
        if (!documentId || !mounted.current) return
        linked = await Family.join(token, password, documentId)
        if (!mounted.current) return
        const book = linked.data.book
        if (
          !confirm(
            'Buka buku keluarga berisi ' +
              book.accounts.length +
              ' rekening dan ' +
              book.entries.length +
              ' catatan? Buku pribadi lokal akan digantikan. Cadangkan dahulu jika perlu.',
          )
        )
          return
        localStorage.setItem('kanemori.picker', key.trim())
        localStorage.setItem('kanemori.project', project.trim())
      }
      if (!mounted.current) return
      await sync.attach(linked.session, linked.data)
    }
    setPassword('')
  }
  const buttonLabel = !ready
    ? 'Muat login Google'
    : !family
      ? 'Hubungkan dan sinkronkan'
      : local.family
        ? 'Sambungkan kembali'
        : join
          ? 'Pilih buku di Drive'
          : 'Buat buku keluarga'
  return (
    <div className="drive-options">
      {!local.family && (
        <label>
          Jenis sinkronisasi
          <select
            disabled={busy}
            value={family ? (join ? 'join' : 'create') : 'private'}
            onChange={(e) => {
              setFamily(e.target.value !== 'private')
              setJoin(e.target.value === 'join')
              setError('')
            }}
          >
            <option value="private">Pribadi · satu akun Google</option>
            <option value="create">Keluarga · buat buku baru</option>
            <option value="join">Keluarga · gabung buku</option>
          </select>
        </label>
      )}
      <p>
        {!family
          ? 'Untuk perangkat dengan akun Google yang sama. Gunakan frasa sandi yang sama di tiap perangkat.'
          : local.family
            ? 'Gunakan akun Google yang diberi izin Editor dan frasa sandi keluarga.'
            : join
              ? 'Gunakan Gmail sendiri dan frasa sandi keluarga. Pilih dokumen yang sama di semua perangkat. Cadangkan data lokal sebelum bergabung.'
              : 'Buat hanya sekali dari perangkat utama. Seluruh buku pribadi akan menjadi buku keluarga. Isi frasa sandi bersama di atas.'}
      </p>
      <label>
        Google OAuth Client ID
        <input
          disabled={busy}
          value={client}
          onChange={(e) => setClient(e.target.value)}
          placeholder="….apps.googleusercontent.com"
        />
      </label>
      {family && join && !local.family && (
        <>
          <label>
            Project number
            <input
              inputMode="numeric"
              disabled={busy}
              value={project}
              onChange={(e) => setProject(e.target.value)}
              placeholder="Nomor proyek Google Cloud"
            />
          </label>
          <label>
            API key Google Picker
            <input
              autoComplete="off"
              disabled={busy}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="API key khusus browser"
            />
          </label>
        </>
      )}
      <small>
        Masukkan frasa sandi di bagian Cadangan dan impor. Jangan gunakan sandi Google atau client
        secret.
      </small>
      <div className="actions">
        <button className="primary" disabled={busy || hasImport} onClick={() => runAction(start)}>
          <Cloud />
          {busy ? 'Memproses…' : buttonLabel}
        </button>
      </div>
      {local.family && (
        <details>
          <summary>Pengaturan tautan</summary>
          <p>Untuk beralih buku, cadangkan JSON dan pastikan perubahan sudah tersinkron.</p>
          <button className="secondary" disabled={busy} onClick={() => runAction(sync.detach)}>
            Lepas tautan keluarga
          </button>
        </details>
      )}
    </div>
  )
}
