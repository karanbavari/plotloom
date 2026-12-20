/**
 * The bible-update approval queue: one JSON file per proposal in `.plotloom/proposals/`.
 * Creating a proposal never touches bible files; only {@link approveProposal} applies a change.
 * Decided proposals stay on disk with their status as a record of what the author chose.
 * @module @plotloom/story-bible/proposals
 */

import { randomBytes } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import {
  appendCanonFact, BIBLE_KINDS, isValidSlug, PROJECT_PATHS, readCanon, readEntry, StoryProjectError, writeCanon,
  writeEntry, writeFileAtomic,
} from './project.ts'
import type { BibleChange, BibleEntry, BibleKind, BibleProblem, BibleProposal, BibleProposalId } from './types.ts'

/** Fields of a new proposal. */
export interface ProposalInput {
  readonly reason: string
  readonly evidence: string
  readonly chapter: string | null
  readonly change: BibleChange
}

/** What approving a proposal changed. */
export type ApprovalOutcome =
  | { readonly target: 'entry'; readonly entry: BibleEntry; readonly created: boolean }
  | { readonly target: 'canon'; readonly canon: string }

const PROPOSAL_ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,80}$/

function proposalPath(root: string, id: string): string {
  if (!PROPOSAL_ID.test(id)) throw new StoryProjectError(`"${id}" is not a proposal id`, 'STORY_BIBLE_NOT_FOUND')
  return join(root, PROJECT_PATHS.proposals, `${id}.json`)
}

function newId(now: Date): BibleProposalId {
  const stamp = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)
  return brandString<BibleProposalId>(`p-${stamp}-${randomBytes(3).toString('hex')}`)
}

/**
 * Check that a change can be applied later: a known kind and a valid slug, or a non-empty fact.
 * @param change - proposed change.
 * @throws {StoryProjectError} naming what to correct.
 */
export function validateChange(change: BibleChange): void {
  if (change.target === 'canon') {
    if (change.fact.trim().length === 0) throw new StoryProjectError('a canon proposal needs a fact', 'STORY_BIBLE_INVALID_FILE')
    return
  }
  if (!BIBLE_KINDS.includes(change.kind)) {
    throw new StoryProjectError(`unknown entry kind "${change.kind}"`, 'STORY_BIBLE_INVALID_SLUG')
  }
  if (!isValidSlug(change.slug)) {
    throw new StoryProjectError(`"${change.slug}" is not a valid entry slug`, 'STORY_BIBLE_INVALID_SLUG')
  }
  if (Object.keys(change.set).length === 0 && (change.append ?? '').trim().length === 0) {
    throw new StoryProjectError('an entry proposal must set fields or append text', 'STORY_BIBLE_INVALID_FILE')
  }
}

/**
 * Store a pending proposal.
 * @param root - absolute project root.
 * @param input - reason, evidence, chapter and change.
 * @param now - creation time.
 * @returns the stored proposal.
 * @throws {StoryProjectError} when the change is not applicable.
 */
export async function createProposal(root: string, input: ProposalInput, now: Date = new Date()): Promise<BibleProposal> {
  validateChange(input.change)
  const proposal: BibleProposal = {
    id: newId(now),
    createdAt: now.toISOString(),
    status: 'pending',
    reason: input.reason.trim(),
    evidence: input.evidence.trim(),
    chapter: input.chapter,
    change: input.change,
    decidedAt: null,
  }
  await writeFileAtomic(proposalPath(root, proposal.id), `${JSON.stringify(proposal, null, 2)}\n`)
  return proposal
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function changeFrom(value: unknown): BibleChange | undefined {
  if (!isRecord(value)) return undefined
  if (value['target'] === 'canon') {
    const fact = asString(value['fact'])
    return fact === undefined ? undefined : { target: 'canon', fact }
  }
  if (value['target'] !== 'entry') return undefined
  const kind = asString(value['kind'])
  const slug = asString(value['slug'])
  const set = value['set']
  const append = value['append']
  if (kind === undefined || !BIBLE_KINDS.includes(kind as BibleKind) || slug === undefined || !isRecord(set)) return undefined
  if (append !== null && typeof append !== 'string') return undefined
  return { target: 'entry', kind: kind as BibleKind, slug, set: set as Record<string, JsonValue>, append }
}

/**
 * Validate one proposal file read from disk.
 * @param value - parsed JSON.
 * @returns the proposal, or undefined when a field is missing or has the wrong type.
 */
export function proposalFrom(value: unknown): BibleProposal | undefined {
  if (!isRecord(value)) return undefined
  const id = asString(value['id'])
  const createdAt = asString(value['createdAt'])
  const status = value['status']
  const reason = asString(value['reason'])
  const evidence = asString(value['evidence']) ?? ''
  const chapter = value['chapter']
  const decidedAt = value['decidedAt']
  const change = changeFrom(value['change'])
  if (id === undefined || !PROPOSAL_ID.test(id) || createdAt === undefined || reason === undefined || change === undefined) return undefined
  if (status !== 'pending' && status !== 'approved' && status !== 'rejected') return undefined
  return {
    id: brandString<BibleProposalId>(id),
    createdAt,
    status,
    reason,
    evidence,
    chapter: typeof chapter === 'string' ? chapter : null,
    change,
    decidedAt: typeof decidedAt === 'string' ? decidedAt : null,
  }
}

/** Proposals read from disk and the files that could not be read. */
export interface ProposalRead {
  readonly proposals: BibleProposal[]
  readonly problems: BibleProblem[]
}

/**
 * Read the queue.
 * @param root - absolute project root.
 * @param status - only proposals in this status, or undefined for all.
 * @returns proposals oldest first, and the files that are not valid proposals.
 */
export async function listProposals(root: string, status?: BibleProposal['status']): Promise<ProposalRead> {
  const dir = join(root, PROJECT_PATHS.proposals)
  let names: string[]
  try {
    names = await readdir(dir)
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return { proposals: [], problems: [] }
    throw error
  }
  const proposals: BibleProposal[] = []
  const problems: BibleProblem[] = []
  for (const name of names.filter(file => file.endsWith('.json')).sort()) {
    const path = `${PROJECT_PATHS.proposals}/${name}`
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(join(dir, name), 'utf8'))
    } catch (error: unknown) {
      problems.push({ path, message: error instanceof Error ? error.message : String(error) })
      continue
    }
    const proposal = proposalFrom(parsed)
    if (proposal === undefined) {
      problems.push({ path, message: 'not a valid proposal file' })
      continue
    }
    if (status === undefined || proposal.status === status) proposals.push(proposal)
  }
  proposals.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  return { proposals, problems }
}

async function readPending(root: string, id: string): Promise<BibleProposal> {
  let source: string
  try {
    source = await readFile(proposalPath(root, id), 'utf8')
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new StoryProjectError(`no proposal "${id}"`, 'STORY_BIBLE_NOT_FOUND')
    }
    throw error
  }
  const proposal = proposalFrom(JSON.parse(source))
  if (proposal === undefined || proposal.status !== 'pending') {
    throw new StoryProjectError(`proposal "${id}" is not pending`, 'STORY_BIBLE_NOT_FOUND')
  }
  return proposal
}

async function decide(root: string, proposal: BibleProposal, status: 'approved' | 'rejected', now: Date): Promise<BibleProposal> {
  const decided: BibleProposal = { ...proposal, status, decidedAt: now.toISOString() }
  await writeFileAtomic(proposalPath(root, proposal.id), `${JSON.stringify(decided, null, 2)}\n`)
  return decided
}

/**
 * Merge a change into an existing entry's fields: `null` removes a field, other values replace it.
 * @param fields - current frontmatter.
 * @param set - fields to set.
 * @returns the merged frontmatter.
 */
export function mergeFields(fields: Record<string, JsonValue>, set: Record<string, JsonValue>): Record<string, JsonValue> {
  const removed = new Set(Object.entries(set).flatMap(([key, value]) => (value === null ? [key] : [])))
  return Object.fromEntries(Object.entries({ ...fields, ...set }).filter(([key]) => !removed.has(key)))
}

/**
 * Apply a pending proposal to the bible and mark it approved.
 * An entry change creates the entry when its file does not exist yet.
 * @param root - absolute project root.
 * @param id - proposal id.
 * @param now - decision time.
 * @returns the decided proposal and what changed.
 * @throws {StoryProjectError} when the proposal is missing or no longer pending.
 */
export async function approveProposal(
  root: string, id: string, now: Date = new Date(),
): Promise<{ proposal: BibleProposal; outcome: ApprovalOutcome }> {
  const proposal = await readPending(root, id)
  const { change } = proposal
  let outcome: ApprovalOutcome
  if (change.target === 'canon') {
    const canon = appendCanonFact(await readCanon(root), change.fact)
    await writeCanon(root, canon)
    outcome = { target: 'canon', canon }
  } else {
    const existing = await readEntry(root, change.kind, change.slug)
    const fields = mergeFields(existing?.fields ?? { name: change.slug }, change.set)
    const append = (change.append ?? '').trim()
    const base = (existing?.body ?? '').trimEnd()
    const body = append.length === 0 ? base : base.length === 0 ? append : `${base}\n\n${append}`
    const entry = await writeEntry(root, { kind: change.kind, slug: change.slug, fields, body })
    outcome = { target: 'entry', entry, created: existing === undefined }
  }
  return { proposal: await decide(root, proposal, 'approved', now), outcome }
}

/**
 * Mark a pending proposal rejected without changing the bible.
 * @param root - absolute project root.
 * @param id - proposal id.
 * @param now - decision time.
 * @returns the decided proposal.
 * @throws {StoryProjectError} when the proposal is missing or no longer pending.
 */
export async function rejectProposal(root: string, id: string, now: Date = new Date()): Promise<BibleProposal> {
  return await decide(root, await readPending(root, id), 'rejected', now)
}
