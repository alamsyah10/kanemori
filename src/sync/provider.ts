import { z } from 'zod'
import type { Book } from '../domain'
import type { Local, Snapshot } from '../storage'

export type SyncResult = {
  adopt?: Snapshot
  merge?: { book: Book; other: Snapshot }
  conflict?: Snapshot[]
}

export interface SyncProvider {
  readonly pollIntervalMs: number
  sync(local: Local): Promise<SyncResult>
}

export const remoteSnapshot = z.object({
  book: z.unknown(),
  clock: z.record(z.uuid(), z.number().int().nonnegative()),
  updated: z.iso.datetime(),
})
