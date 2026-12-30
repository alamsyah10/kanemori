import { invitationURL } from './invitation'
import { t } from '../i18n'
import { z } from 'zod'

const permission = z.object({
  id: z.string().min(1),
  type: z.string(),
  role: z.string(),
  emailAddress: z.string().optional(),
  pendingOwner: z.boolean().optional(),
  deleted: z.boolean().optional(),
  permissionDetails: z.array(z.object({ inherited: z.boolean().optional() })).optional(),
})
const page = z.object({
  permissions: z.array(permission),
  nextPageToken: z.string().optional(),
})
export type Member = z.infer<typeof permission>
// Leave indirect, ambiguous and administrative permissions to Google Drive.
export function removable(member: Member) {
  return (
    member.type === 'user' &&
    member.role === 'writer' &&
    !!member.emailAddress &&
    !member.pendingOwner &&
    !member.deleted &&
    /^[a-zA-Z0-9_-]+$/.test(member.id) &&
    !!member.permissionDetails?.length &&
    member.permissionDetails.every((detail) => detail.inherited === false)
  )
}

export class SharingError extends Error {
  constructor(
    readonly key:
      | 'sharingFailed'
      | 'sharingExpired'
      | 'sharingDenied'
      | 'invalidEmail'
      | 'existingAccess'
      | 'accessChanged'
      | 'sharingBusy'
      | 'sharingUncertain',
  ) {
    super(key)
  }
}

// Constructed only after a family document has been read or created successfully.
// Keep permissions separate from the encrypted ledger and its merge history.
export class FamilySharing {
  private readonly root: string
  private writing = false
  constructor(
    private readonly token: string,
    readonly documentId: string,
  ) {
    this.root = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(documentId)
  }

  private async request(path: string, signal: AbortSignal, init: RequestInit = {}) {
    const res = await fetch(this.root + path, {
      ...init,
      headers: {
        Authorization: 'Bearer ' + this.token,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      cache: 'no-store',
      redirect: 'error',
    })
    if (res.status === 401) throw new SharingError('sharingExpired')
    if (res.status === 403 || res.status === 404) throw new SharingError('sharingDenied')
    if (!res.ok) throw new SharingError(init.method ? 'sharingUncertain' : 'sharingFailed')
    return res
  }

  async access(signal: AbortSignal): Promise<Member[] | null> {
    const res = await this.request('?fields=id,ownedByMe,capabilities(canShare)', signal)
    const file = await res.json()
    if (file.id !== this.documentId) throw new SharingError('sharingFailed')
    if (file.ownedByMe !== true || file.capabilities?.canShare !== true) return null

    const members: Member[] = []
    const params = new URLSearchParams({
      fields:
        'nextPageToken,permissions(id,type,role,emailAddress,pendingOwner,deleted,permissionDetails(inherited))',
      pageSize: '100',
    })
    const seen = new Set<string>()
    while (true) {
      const response = await this.request('/permissions?' + params, signal)
      const { permissions, nextPageToken } = page.parse(await response.json())
      members.push(...permissions)
      if (!nextPageToken) return members
      if (seen.has(nextPageToken)) throw new SharingError('sharingFailed')
      seen.add(nextPageToken)
      params.set('pageToken', nextPageToken)
    }
  }

  private async change(signal: AbortSignal, write: (members: Member[]) => Promise<Response>) {
    if (this.writing) throw new SharingError('sharingBusy')
    this.writing = true
    try {
      // Ownership or permissions may have changed while the dialog was open.
      const members = await this.access(signal)
      if (!members) throw new SharingError('sharingDenied')
      try {
        await write(members)
      } catch (e) {
        // The server may have applied the request. Never retry a write automatically.
        if (e instanceof SharingError) throw e
        throw new SharingError('sharingUncertain')
      }
    } finally {
      this.writing = false
    }
  }

  async revoke(selected: Member, signal: AbortSignal) {
    if (!removable(selected)) throw new SharingError('accessChanged')
    await this.change(signal, async (members) => {
      const actual = members.find((member) => member.id === selected.id)
      if (!actual || actual.emailAddress !== selected.emailAddress || !removable(actual))
        throw new SharingError('accessChanged')
      return this.request('/permissions/' + encodeURIComponent(actual.id), signal, {
        method: 'DELETE',
      })
    })
  }

  async invite(address: string, signal: AbortSignal) {
    const email = address.trim()
    if (email.length > 254 || !z.email().safeParse(email).success)
      throw new SharingError('invalidEmail')
    await this.change(signal, async (members) => {
      if (members.some((m) => m.emailAddress?.toLowerCase() === email.toLowerCase()))
        throw new SharingError('existingAccess')
      const params = new URLSearchParams({
        sendNotificationEmail: 'true',
        emailMessage: t('inviteMail') + '\n' + invitationURL(location.href, this.documentId),
      })
      return this.request('/permissions?' + params, signal, {
        method: 'POST',
        body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email }),
      })
    })
  }
}
