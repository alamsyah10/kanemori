import { afterEach, expect, it, vi } from 'vitest'
import { FamilySharing } from '../src/sync/familySharing'
import { fileId } from './mock-docs'

const owner = { id: fileId, ownedByMe: true, capabilities: { canShare: true } }
const existing = { id: '456', type: 'user', role: 'writer', emailAddress: 'friend@example.org' }
const session = () => new FamilySharing('owner-token', fileId)
const signal = new AbortController().signal
function respond(...replies: unknown[]) {
  const mock = vi.fn(async (_url: string, _init: RequestInit) => {
    const reply = replies.shift()
    if (reply instanceof Error) throw reply
    if (reply === undefined) throw Error('Unexpected request')
    return reply instanceof Response ? reply : Response.json(reply)
  })
  vi.stubGlobal('fetch', mock)
  return mock
}
afterEach(() => vi.unstubAllGlobals())

it('checks ownership, reads all pages and never invites an existing editor twice', async () => {
  const mock = respond(
    owner,
    { permissions: [], nextPageToken: 'a+b/' },
    { permissions: [existing] },
  )
  await expect(session().invite(' Friend@example.org ', signal)).rejects.toThrow('existingAccess')
  expect(mock.mock.calls).toHaveLength(3)
  expect(mock.mock.calls[2][0]).toContain('pageToken=a%2Bb%2F')
  expect(mock.mock.calls.every(([, opts]) => !opts.method)).toBe(true)
})
it('rejects invalid addresses, non-owners, restricted owners and expired sessions', async () => {
  const mock = respond(
    { ...owner, ownedByMe: false },
    { ...owner, capabilities: { canShare: false } },
    new Response(null, { status: 401 }),
  )
  const api = session()
  await expect(api.invite('x@y.com,z@y.com', signal)).rejects.toThrow('invalidEmail')
  for (const key of ['sharingDenied', 'sharingDenied', 'sharingExpired'])
    await expect(api.invite('member@example.org', signal)).rejects.toThrow(key)
  expect(mock).toHaveBeenCalledTimes(3)
})
it('serializes permission changes and never retries an ambiguous write', async () => {
  vi.stubGlobal('location', { href: 'https://app.example.org/kanemori/?welcome#old' })
  const mock = respond(owner, { permissions: [] }, new TypeError('network'))
  const api = session()
  const first = api.invite('member@example.org', signal)
  await expect(api.invite('another@example.org', signal)).rejects.toThrow('sharingBusy')
  await expect(first).rejects.toThrow('sharingUncertain')
  expect(mock).toHaveBeenCalledTimes(3)
  const [url, init] = mock.mock.calls[2]
  expect(url.split('?')[0]).toBe(
    'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions',
  )
  expect(new URL(url).searchParams.get('sendNotificationEmail')).toBe('true')
  expect(init.method).toBe('POST')
  expect(JSON.parse(String(init.body))).toEqual({
    type: 'user',
    role: 'writer',
    emailAddress: 'member@example.org',
  })
})
