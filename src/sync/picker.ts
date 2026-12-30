import { t } from '../i18n'
// Use the Drive file picker only when joining a shared book. The Google
// Identity Services popup can then request the per-file scope.
type View = {
  setFileIds?(ids: string): View
  setMode(mode: string): View
  setMimeTypes(types: string): View
  setOwnedByMe(v: boolean): View
  setLabel?(name: string): View
}
type Pick = { action: string; docs?: { id: string }[] }
type Builder = {
  setAppId(id: string): Builder
  setDeveloperKey(key: string): Builder
  setOAuthToken(token: string): Builder
  setCallback(fn: (data: Pick) => void): Builder
  setTitle(s: string): Builder
  addView(view: View): Builder
  build(): { setVisible(value: boolean): void; dispose(): void }
}
type Picker = {
  DocsView: new () => View
  DocsViewMode: { LIST: string }
  PickerBuilder: new () => Builder
  Action: { PICKED: string; CANCEL: string; ERROR: string }
}
type Api = {
  load(
    name: string,
    options: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void },
  ): void
}
const sdk = window as unknown as { gapi?: Api; google?: { picker?: Picker } }
async function prepare() {
  const failure = Error('Google Picker tidak dapat dimuat. Periksa koneksi dan pembatasan API key.')
  if (!sdk.gapi)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://apis.google.com/js/api.js'
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => {
        script.remove()
        reject(failure)
      }
      document.head.append(script)
    })
  if (!sdk.gapi) throw failure
  if (!sdk.google?.picker)
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(failure)
      sdk.gapi!.load('picker', {
        callback: resolve,
        onerror: fail,
        timeout: 20000,
        ontimeout: fail,
      })
    })
  if (!sdk.google?.picker) throw failure
  return sdk.google.picker
}
export async function pickDocument(
  token: string,
  key: string,
  project: string,
  invitedId?: string,
) {
  const p = await prepare()
  const modal = document.querySelector<HTMLDialogElement>('dialog[open]')
  // A modal dialog would make the cross-origin Picker iframe inert.
  const view = (owner: boolean) => {
    const list = new p.DocsView()
      .setMimeTypes('application/vnd.google-apps.document')
      .setMode(p.DocsViewMode.LIST)
      .setOwnedByMe(owner)
    list.setLabel?.(owner ? t('owned') : t('shared'))
    return list
  }
  let picker: ReturnType<Builder['build']> | undefined
  try {
    return await new Promise<string | undefined>((resolve, reject) => {
      const builder = new p.PickerBuilder()
        .setTitle(t('picker'))
        .setDeveloperKey(key)
        .setAppId(project)
        .setOAuthToken(token)
      if (invitedId) {
        const invited = new p.DocsView().setMode(p.DocsViewMode.LIST)
        if (invited.setFileIds) builder.addView(invited.setFileIds(invitedId))
        else builder.addView(view(false))
      } else builder.addView(view(false)).addView(view(true))
      picker = builder
        .setCallback((d) => {
          if (d.action === p.Action.CANCEL) resolve(undefined)
          if (d.action === p.Action.PICKED) {
            const id = d.docs?.[0]?.id
            if (!id || (invitedId && id !== invitedId)) return reject(Error(t('wrongInviteFile')))
            resolve(id)
          }
          if (d.action === 'error' || (p.Action.ERROR && d.action === p.Action.ERROR))
            reject(Error('Pemilih Drive gagal. Periksa API key dan Project number.'))
        })
        .build()
      modal?.close()
      picker.setVisible(true)
    })
  } finally {
    picker?.dispose?.()
    if (modal?.isConnected && !modal.open) modal.showModal()
  }
}
