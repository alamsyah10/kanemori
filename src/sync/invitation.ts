// The fragment is only a document hint. Access still requires an invited Google
// account, an explicit Picker selection and the separately shared passphrase.
export function validDocumentId(id: string) {
  return /^[a-zA-Z0-9_-]{10,200}$/.test(id)
}

export function invitationURL(page: string, documentId: string) {
  if (!validDocumentId(documentId)) throw Error('ID dokumen keluarga tidak valid.')
  const link = new URL('./', page)
  link.hash = 'join=' + documentId
  return link.href
}

export function readInvitation(hash: string) {
  if (!hash.startsWith('#join=')) return
  const id = hash.slice(6)
  return validDocumentId(id) ? id : null
}
