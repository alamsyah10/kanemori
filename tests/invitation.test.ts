import { expect, it } from 'vitest'
import { invitationURL, readInvitation } from '../src/sync/invitation'
import { fileId } from './mock-docs'

it('builds a subpath-safe invitation with just a document reference', () => {
  const link = invitationURL('https://example.org/app/index.html?welcome&token=removed#old', fileId)
  expect(link).toBe('https://example.org/app/#join=' + fileId)
  expect(readInvitation(new URL(link).hash)).toBe(fileId)
  expect(readInvitation('#other')).toBeUndefined()
})
it('rejects malformed fragments, multiple IDs and added secrets', () => {
  for (const bad of [
    '',
    '1234',
    fileId + ',anotherID',
    fileId + '&pass=bad',
    fileId + '%2F',
    '../' + fileId,
    'x'.repeat(201),
  ]) {
    expect(readInvitation('#join=' + bad)).toBeNull()
    expect(() => invitationURL('https://example.org/', bad)).toThrow()
  }
})
