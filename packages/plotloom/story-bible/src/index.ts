/**
 * Story Bible service: reads a Plotloom project's bible, canon and plot files for the browser and
 * applies the author's edits and proposal decisions. Each Remote method addresses a project through
 * a Session id, which the `workspaceFileScope` lookup resolves to that Session's workspace root.
 * Operations on one root run one at a time, so an approval never interleaves with an edit.
 * The model tools live in the `@plotloom/story-bible/tools` entry.
 * @module @plotloom/story-bible
 */

import type { Context } from '@deepseek-ai/cordis'
import type { WorkspaceFileScope } from '@deepseek-ai/dsh-api-workspace-files'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { approveProposal, listProposals, rejectProposal } from './proposals.ts'
import { readBible, readCanon, readPlot, StoryProjectError, writeCanon, writeEntry } from './project.ts'
import type { BibleEntry, BibleEntryInput, BibleProposal, BibleProposalId, StoryBibleSnapshot } from './types.ts'

export type * from './types.ts'
export {
  addThread, appendCanonFact, BIBLE_KINDS, CHAPTER_STATUSES, isValidSlug, parseMarkdown, PROJECT_PATHS, readBible,
  readCanon, readEntry, readPlot, renderMarkdown, resolveThread, setChapterStatus, slugify, StoryProjectError,
  writeCanon, writeEntry,
} from './project.ts'
export type { BibleRead, ParsedMarkdown, PlotRead, StoryProjectErrorCode, ThreadInput } from './project.ts'
export { searchBible, resolveEntry } from './search.ts'
export { approveProposal, createProposal, listProposals, mergeFields, proposalFrom, rejectProposal, validateChange } from './proposals.ts'
export type { ApprovalOutcome, ProposalInput, ProposalRead } from './proposals.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    storyBible: StoryBible
  }
}

/**
 * Read the whole Story Bible of one project.
 * @param root - absolute project root.
 * @returns entries, canon, plot files, pending proposals and every file that could not be read.
 */
export async function readSnapshot(root: string): Promise<StoryBibleSnapshot> {
  const bible = await readBible(root)
  const plot = await readPlot(root)
  const queue = await listProposals(root, 'pending')
  return {
    root,
    entries: bible.entries,
    canon: await readCanon(root),
    outline: plot.outline,
    board: plot.board,
    threads: plot.threads,
    proposals: queue.proposals,
    problems: [...bible.problems, ...plot.problems, ...queue.problems],
  }
}

function remoteFailure(error: unknown, proposalId?: string): never {
  if (error instanceof StoryProjectError) {
    if (proposalId !== undefined && error.code === 'STORY_BIBLE_NOT_FOUND') {
      throw new RemoteError('story-bible/proposal-not-found', error.message, { proposalId }, { cause: error })
    }
    throw new RemoteError('story-bible/invalid-entry', error.message, { reason: error.message }, { cause: error })
  }
  throw error
}

/** Browser API of the Story Bible, namespace `storyBible`. */
export default class StoryBible extends TypertRemoteService {
  /** Tail of the operation chain for each project root. */
  private readonly queues = new Map<string, Promise<unknown>>()

  /** @param ctx - root Host context. */
  constructor(ctx: Context) {
    super(ctx, 'storyBible')
  }

  /**
   * Run one operation after every earlier operation on the same root.
   * @param root - absolute project root.
   * @param run - the operation.
   * @returns the operation's result.
   */
  serialize<T>(root: string, run: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(root) ?? Promise.resolve()
    const next = previous.then(run, run)
    const tail = next.then(() => undefined, () => undefined)
    this.queues.set(root, tail)
    void tail.then(() => {
      if (this.queues.get(root) === tail) this.queues.delete(root)
    })
    return next
  }

  /**
   * Read the whole project: bible entries, canon, plot files and the pending proposals.
   * @param workspaceFileScope - the Session whose workspace root is the project.
   * @param signal - carrier cancellation.
   * @returns the project's entries, canon, plot files and pending proposals.
   */
  @Remote
  async snapshot(workspaceFileScope: WorkspaceFileScope, signal: AbortSignal): Promise<StoryBibleSnapshot> {
    signal.throwIfAborted()
    const root = workspaceFileScope.workspaceRoot
    return await this.serialize(root, () => readSnapshot(root))
  }

  /**
   * Create or replace one entry file with the author's edit.
   * @param workspaceFileScope - the Session whose workspace root is the project.
   * @param entry - kind, slug, frontmatter fields and body.
   * @param signal - carrier cancellation.
   * @returns the entry as written.
   */
  @Remote
  async saveEntry(workspaceFileScope: WorkspaceFileScope, entry: BibleEntryInput, signal: AbortSignal): Promise<BibleEntry> {
    signal.throwIfAborted()
    const root = workspaceFileScope.workspaceRoot
    return await this.serialize(root, () => writeEntry(root, entry)).catch((error: unknown) => remoteFailure(error))
  }

  /**
   * Replace `bible/canon.md` with the author's edit.
   * @param workspaceFileScope - the Session whose workspace root is the project.
   * @param canon - complete canon text.
   * @param signal - carrier cancellation.
   * @returns the canon as stored.
   */
  @Remote
  async saveCanon(workspaceFileScope: WorkspaceFileScope, canon: string, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted()
    const root = workspaceFileScope.workspaceRoot
    return await this.serialize(root, async () => {
      await writeCanon(root, canon)
      return await readCanon(root)
    })
  }

  /**
   * Apply a pending proposal to the bible.
   * @param workspaceFileScope - the Session whose workspace root is the project.
   * @param proposalId - pending proposal id.
   * @param signal - carrier cancellation.
   * @returns the approved proposal.
   */
  @Remote
  async approve(workspaceFileScope: WorkspaceFileScope, proposalId: BibleProposalId, signal: AbortSignal): Promise<BibleProposal> {
    signal.throwIfAborted()
    const root = workspaceFileScope.workspaceRoot
    return await this.serialize(root, async () => (await approveProposal(root, proposalId)).proposal)
      .catch((error: unknown) => remoteFailure(error, proposalId))
  }

  /**
   * Discard a pending proposal without changing the bible.
   * @param workspaceFileScope - the Session whose workspace root is the project.
   * @param proposalId - pending proposal id.
   * @param signal - carrier cancellation.
   * @returns the rejected proposal.
   */
  @Remote
  async reject(workspaceFileScope: WorkspaceFileScope, proposalId: BibleProposalId, signal: AbortSignal): Promise<BibleProposal> {
    signal.throwIfAborted()
    const root = workspaceFileScope.workspaceRoot
    return await this.serialize(root, () => rejectProposal(root, proposalId))
      .catch((error: unknown) => remoteFailure(error, proposalId))
  }
}
