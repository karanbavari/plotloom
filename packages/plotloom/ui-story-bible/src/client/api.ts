/**
 * Browser-side Story Bible operations and the project list the page offers. Every call names a
 * Session; the Host reads that Session's workspace root as the project.
 */

import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {
  BibleEntry, BibleEntryInput, BibleProposal, BibleProposalId, StoryBibleSnapshot,
} from '@plotloom/story-bible/types'

/** Outcome of one Story Bible call: the value, or a message to show. */
export type StoryBibleResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly message: string }

/** The operations the page and the approval queue call. */
export interface StoryBibleApi {
  snapshot(sessionId: SessionId): Promise<StoryBibleResult<StoryBibleSnapshot>>
  saveEntry(sessionId: SessionId, entry: BibleEntryInput): Promise<StoryBibleResult<BibleEntry>>
  saveCanon(sessionId: SessionId, canon: string): Promise<StoryBibleResult<string>>
  approve(sessionId: SessionId, proposalId: BibleProposalId): Promise<StoryBibleResult<BibleProposal>>
  reject(sessionId: SessionId, proposalId: BibleProposalId): Promise<StoryBibleResult<BibleProposal>>
}

/** One project folder the page can open, named by a Session in it. */
export interface StoryProject {
  /** Absolute project folder. */
  readonly cwd: string
  /** Last path segment of the folder. */
  readonly label: string
  /** Most recently updated top-level Session in the folder. */
  readonly sessionId: SessionId
}

/** The Session-list fields the project list reads. */
export interface ProjectSessionRow {
  readonly id: SessionId
  readonly cwd?: string | undefined
  readonly parentId?: SessionId | undefined
  readonly updatedAt: number
}

/**
 * List distinct project folders, most recently used first, each with its newest top-level Session.
 * @param rows - Session list rows.
 * @returns one project per folder.
 */
export function projectsOf(rows: readonly ProjectSessionRow[]): StoryProject[] {
  const byCwd = new Map<string, ProjectSessionRow>()
  for (const row of rows) {
    if (row.cwd === undefined || row.cwd.length === 0 || row.parentId !== undefined) continue
    const current = byCwd.get(row.cwd)
    if (current === undefined || row.updatedAt > current.updatedAt) byCwd.set(row.cwd, row)
  }
  return [...byCwd.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(row => ({ cwd: row.cwd ?? '', label: (row.cwd ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? (row.cwd ?? ''), sessionId: row.id }))
}

/**
 * Choose the project the page opens.
 * @param projects - available projects.
 * @param chosenCwd - folder the author picked on the page, if any.
 * @param lastSessionCwd - folder of the Session last shown in the conversation, if any.
 * @returns the picked project, else the last conversation's, else the most recent one.
 */
export function pickProject(
  projects: readonly StoryProject[], chosenCwd: string | undefined, lastSessionCwd: string | undefined,
): StoryProject | undefined {
  return projects.find(project => project.cwd === chosenCwd)
    ?? projects.find(project => project.cwd === lastSessionCwd)
    ?? projects[0]
}
