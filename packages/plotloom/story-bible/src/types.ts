/**
 * Client-safe vocabulary of the Story Bible: entries read from `bible/<kind>/*.md`, the canon
 * file, the plot files, and pending bible-update proposals. Types only.
 * @module @plotloom/story-bible/types
 */

import type { Branded } from '@deepseek-ai/dsh-brand'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** Folder under `bible/` that holds one entry kind. */
export type BibleKind = 'characters' | 'locations' | 'factions' | 'items'

/** Identity of one proposal file in `.plotloom/proposals/`. */
export type BibleProposalId = Branded<'BibleProposalId'>

/** One bible entry: a Markdown file with YAML frontmatter. */
export interface BibleEntry {
  readonly kind: BibleKind
  /** File name without `.md`; the entry's stable identity inside its kind. */
  readonly slug: string
  /** Frontmatter `name`, or the slug when the file has none. */
  readonly name: string
  /** Frontmatter `aliases`, trimmed, without empty strings. */
  readonly aliases: string[]
  /** Every frontmatter field as parsed, `name` and `aliases` included. */
  readonly fields: Record<string, JsonValue>
  /** Markdown body after the frontmatter. */
  readonly body: string
  /** Path relative to the project root, with `/` separators. */
  readonly path: string
}

/** One chapter row of `plot/outline.yml`. */
export interface OutlineChapter {
  readonly id: string
  readonly title: string
  readonly pov: string
  readonly setting: string
  readonly beats: string[]
  readonly threads: string[]
  readonly targetWords: number | null
  /** `planned`, `drafted` or `final`; other text is kept as written. */
  readonly status: string
}

/** One act of `plot/outline.yml`. */
export interface OutlineAct {
  readonly id: string
  readonly title: string
  readonly chapters: OutlineChapter[]
}

/** One pinned idea of `plot/board.yml`. */
export interface BoardPin {
  readonly id: string
  readonly kind: string
  readonly idea: string
  readonly targetChapter: string | null
}

/** One foreshadowing thread of `plot/threads.yml`. */
export interface PlotThread {
  readonly id: string
  readonly setup: string
  readonly payoff: string
  readonly setupChapter: string | null
  readonly payoffChapter: string | null
  /** `open` or `paid`; other text is kept as written. */
  readonly status: string
}

/** A project file that could not be read as the Story Bible format. */
export interface BibleProblem {
  /** Path relative to the project root. */
  readonly path: string
  readonly message: string
}

/** A change to one bible entry: frontmatter fields to set and Markdown to append to the body. */
export interface BibleEntryChange {
  readonly target: 'entry'
  readonly kind: BibleKind
  readonly slug: string
  /** Frontmatter fields to set; a `null` value removes the field. */
  readonly set: Record<string, JsonValue>
  /** Markdown appended to the body, or `null`. */
  readonly append: string | null
}

/** A new numbered fact for `bible/canon.md`. */
export interface BibleCanonChange {
  readonly target: 'canon'
  readonly fact: string
}

/** What one proposal changes when the author approves it. */
export type BibleChange = BibleEntryChange | BibleCanonChange

/** Lifecycle of one proposal. */
export type BibleProposalStatus = 'pending' | 'approved' | 'rejected'

/** One proposed bible update, stored as `.plotloom/proposals/<id>.json`. */
export interface BibleProposal {
  readonly id: BibleProposalId
  /** ISO 8601 creation time. */
  readonly createdAt: string
  readonly status: BibleProposalStatus
  /** Why the change is needed. */
  readonly reason: string
  /** Text quoted from the manuscript that establishes the change; may be empty. */
  readonly evidence: string
  /** Chapter id that established the change, or `null`. */
  readonly chapter: string | null
  readonly change: BibleChange
  /** ISO 8601 time the author approved or rejected it, or `null` while pending. */
  readonly decidedAt: string | null
}

/** Everything the Story Bible page shows for one project. */
export interface StoryBibleSnapshot {
  /** Absolute project root the snapshot was read from. */
  readonly root: string
  readonly entries: BibleEntry[]
  /** `bible/canon.md` text; empty when the file is missing. */
  readonly canon: string
  readonly outline: OutlineAct[]
  readonly board: BoardPin[]
  readonly threads: PlotThread[]
  /** Pending proposals, oldest first. */
  readonly proposals: BibleProposal[]
  readonly problems: BibleProblem[]
}

/** An entry as the page saves it; `slug` names the file and is derived from `name` when empty. */
export interface BibleEntryInput {
  readonly kind: BibleKind
  readonly slug: string
  readonly fields: Record<string, JsonValue>
  readonly body: string
}

/** One `bible_search` hit. */
export interface BibleSearchHit {
  readonly kind: BibleKind
  readonly slug: string
  readonly name: string
  readonly aliases: string[]
  /** The name or alias that matched. */
  readonly matched: string
  /** `exact`: the query is the name or an alias; `mention`: the query text mentions it; `partial`: the name or alias contains the query. */
  readonly match: 'exact' | 'mention' | 'partial'
}

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** No pending proposal carries that id. */
    'story-bible/proposal-not-found': { readonly proposalId: string }
    /** An entry input was not valid: unknown kind, unusable slug or missing name. */
    'story-bible/invalid-entry': { readonly reason: string }
  }
}
