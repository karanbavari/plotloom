/**
 * Story Bible model tools. Each call works on the calling Session's working directory as the
 * project root. `bible_propose_update` only queues a proposal for the author; the outline and
 * thread tools edit `plot/outline.yml` and `plot/threads.yml` directly, keeping their comments.
 * When the `storyBible` service is present, file operations share its per-root order.
 * @module @plotloom/story-bible/tools
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool, ToolArgsError, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type {} from '@deepseek-ai/dsh-working-directory'
import type {} from './index.ts'
import { createProposal } from './proposals.ts'
import {
  addThread, BIBLE_KINDS, CHAPTER_STATUSES, readBible, readPlot, resolveThread, setChapterStatus, slugify,
} from './project.ts'
import { resolveEntry, searchBible } from './search.ts'
import type { BibleChange, BibleEntry, BibleKind, OutlineChapter, PlotThread } from './types.ts'

export const name = 'story-bible-tools'
export const inject = ['tools', 'workingDirectory']

const TARGETS = ['character', 'location', 'faction', 'item', 'canon'] as const
const KIND_OF_TARGET: Record<Exclude<typeof TARGETS[number], 'canon'>, BibleKind> = {
  character: 'characters', location: 'locations', faction: 'factions', item: 'items',
}

async function projectRoot(ctx: Context, exec: ToolExecution, tool: string): Promise<string> {
  if (exec.agent === undefined) throw new ToolContextUnavailableError(`${tool} requires an owning agent session`)
  return await ctx.workingDirectory.ensure(exec.agent, exec.signal)
}

function ordered<T>(ctx: Context, root: string, run: () => Promise<T>): Promise<T> {
  const service = ctx.get('storyBible')
  return service === undefined ? run() : service.serialize(root, run)
}

function entryJson(entry: BibleEntry): Record<string, JsonValue> {
  const { kind, slug, name, aliases, path, fields, body } = entry
  return { kind, slug, name, aliases, path, fields, body }
}

function chapterJson(chapter: OutlineChapter): Record<string, JsonValue> {
  return { ...chapter, beats: [...chapter.beats], threads: [...chapter.threads] }
}

function threadJson(thread: PlotThread): Record<string, JsonValue> {
  return { ...thread }
}

function nonEmpty(value: string | undefined, field: string): string {
  const trimmed = (value ?? '').trim()
  if (trimmed.length === 0) throw new ToolArgsError([`${field} must be a non-empty string`])
  return trimmed
}

const kindParameter = {
  type: 'string',
  enum: [...BIBLE_KINDS],
  description: 'Limit to one kind of entry.',
} as const

/**
 * Register the Story Bible tools on the agent's tool registry.
 * @param ctx - preset context carrying the tool registry and the working-directory service.
 */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'bible_get',
    host: 'independent',
    description: 'Read one story bible entry (character, location, faction or item) in full: every frontmatter field and the Markdown body. Name it by slug, name or alias.',
    parameters: {
      name: { type: 'string', required: true, description: 'Slug, name or alias, for example "meera-rathore", "Meera" or "Inspector Rathore".' },
      kind: kindParameter,
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'bible_get')
      const { entries } = await ordered(ctx, root, () => readBible(root))
      const entry = resolveEntry(entries, nonEmpty(args.name, 'name'), args.kind)
      if (entry !== undefined) return entryJson(entry)
      const candidates = searchBible(entries, args.name, args.kind).slice(0, 8)
      throw new ToolArgsError([candidates.length === 0
        ? `no bible entry is named "${args.name}"; use bible_search to list entries`
        : `"${args.name}" does not name exactly one entry; candidates: ${candidates.map(hit => `${hit.kind}/${hit.slug} (${hit.name})`).join(', ')}`])
    },
    presentCall: args => ({ card: 'generic', title: `Read bible entry ${args.name}`, kind: 'read' }),
  }))

  ctx.tools.register(defineTool({
    name: 'bible_search',
    host: 'independent',
    description: 'Find story bible entries by name or alias. The query can be one name, or a passage such as a beat or a paragraph, which returns every entry the passage mentions. An empty query lists all entries.',
    parameters: {
      query: { type: 'string', required: true, description: 'Name, alias or passage of text; empty to list everything.' },
      kind: kindParameter,
    },
    output: {
      schema: { type: 'array', items: { type: 'json' } },
      render: (_args, value) => [{
        type: 'text',
        text: value.length === 0 ? 'No matching bible entries.' : JSON.stringify(value, null, 2),
      }],
    },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'bible_search')
      const { entries } = await ordered(ctx, root, () => readBible(root))
      if (args.query.trim().length === 0) {
        return entries.filter(entry => args.kind === undefined || entry.kind === args.kind)
          .map(entry => ({ kind: entry.kind, slug: entry.slug, name: entry.name, aliases: entry.aliases }))
      }
      return searchBible(entries, args.query, args.kind).map(hit => ({ ...hit, aliases: [...hit.aliases] }))
    },
    presentCall: args => ({ card: 'generic', title: `Search the story bible for ${args.query}`, kind: 'search' }),
  }))

  ctx.tools.register(defineTool({
    name: 'bible_propose_update',
    host: 'independent',
    description: 'Propose a change to the story bible for the author to approve. Nothing is written to the bible until the author approves it in the approval queue. Use it after a chapter establishes a new fact: a character detail, a relationship, who holds an item, a new place, or a canon fact. Quote the text that establishes it.',
    parameters: {
      target: { type: 'string', required: true, enum: [...TARGETS], description: 'What to change: an entry of one kind, or canon.' },
      slug: { type: 'string', description: 'Entry slug for an entry target; a new slug creates a new entry. Defaults to a slug made from fields.name.' },
      fields: { type: 'object', additionalProperties: true, description: 'Frontmatter fields to set on the entry, for example {"status": "injured"}. A null value removes a field.' },
      append: { type: 'string', description: 'Markdown to add at the end of the entry body.' },
      fact: { type: 'string', description: 'For target canon: one hard fact, ending with the chapter that established it, for example "Meera is left-handed (ch-002)."' },
      reason: { type: 'string', required: true, description: 'Why the bible needs this change, in one sentence.' },
      evidence: { type: 'string', description: 'Short quotation from the manuscript that establishes the change.' },
      chapter: { type: 'string', description: 'Chapter id that established the change, for example "ch-004".' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          proposalId: { type: 'string', required: true },
          status: { type: 'string', required: true, enum: ['pending'] },
          change: { type: 'json', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `Proposal ${value.proposalId} is waiting for the author's approval. The bible is unchanged until then.`,
      }],
    },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'bible_propose_update')
      const reason = nonEmpty(args.reason, 'reason')
      let change: BibleChange
      if (args.target === 'canon') {
        change = { target: 'canon', fact: nonEmpty(args.fact, 'fact') }
      } else {
        const set = args.fields ?? {}
        const slug = (args.slug ?? '').trim() || slugify(typeof set['name'] === 'string' ? set['name'] : '')
        if (slug.length === 0) throw new ToolArgsError(['an entry proposal needs slug, or fields.name to derive one'])
        const append = (args.append ?? '').trim()
        if (Object.keys(set).length === 0 && append.length === 0) {
          throw new ToolArgsError(['an entry proposal needs fields to set or text to append'])
        }
        change = { target: 'entry', kind: KIND_OF_TARGET[args.target], slug, set, append: append.length === 0 ? null : append }
      }
      const chapter = (args.chapter ?? '').trim()
      const proposal = await ordered(ctx, root, () => createProposal(root, {
        reason, evidence: args.evidence ?? '', chapter: chapter.length === 0 ? null : chapter, change,
      }))
      return { proposalId: proposal.id, status: 'pending' as const, change: { ...proposal.change } }
    },
    presentCall: args => ({ card: 'generic', title: `Propose a ${args.target} update`, kind: 'other' }),
  }))

  ctx.tools.register(defineTool({
    name: 'outline_get',
    host: 'independent',
    description: 'Read the plot outline (plot/outline.yml): acts and chapters with POV, setting, beats, threads, target length and status. Pass a chapter id to read only that chapter. Also returns the pinned ideas (plot/board.yml) and the foreshadowing threads (plot/threads.yml).',
    parameters: {
      chapter: { type: 'string', description: 'Chapter id such as "ch-003"; omit for the whole outline.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'outline_get')
      const plot = await ordered(ctx, root, () => readPlot(root))
      const pins = plot.board.map(pin => ({ ...pin }))
      const threads = plot.threads.map(threadJson)
      const id = (args.chapter ?? '').trim()
      if (id.length === 0) {
        return {
          acts: plot.outline.map(act => ({ id: act.id, title: act.title, chapters: act.chapters.map(chapterJson) })),
          pins,
          threads,
          problems: plot.problems.map(problem => ({ ...problem })),
        }
      }
      for (const act of plot.outline) {
        const chapter = act.chapters.find(row => row.id === id)
        if (chapter === undefined) continue
        return {
          act: { id: act.id, title: act.title },
          chapter: chapterJson(chapter),
          pins: pins.filter(pin => pin.targetChapter === id),
          threads: plot.threads
            .filter(thread => thread.setupChapter === id || thread.payoffChapter === id || chapter.threads.includes(thread.id))
            .map(threadJson),
        }
      }
      throw new ToolArgsError([`plot/outline.yml has no chapter "${id}"`])
    },
    presentCall: args => ({ card: 'generic', title: args.chapter === undefined ? 'Read the outline' : `Read outline for ${args.chapter}`, kind: 'read' }),
  }))

  ctx.tools.register(defineTool({
    name: 'outline_set_status',
    host: 'independent',
    description: 'Set a chapter\'s status in plot/outline.yml: planned, drafted (a first draft is saved) or final (the author accepted it).',
    parameters: {
      chapter: { type: 'string', required: true, description: 'Chapter id such as "ch-003".' },
      status: { type: 'string', required: true, enum: [...CHAPTER_STATUSES] },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { chapter: { type: 'json', required: true }, previous: { type: 'string', required: true } },
      },
      render: (args, value) => [{ type: 'text', text: `${args.chapter}: ${value.previous} → ${args.status}.` }],
    },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'outline_set_status')
      const id = nonEmpty(args.chapter, 'chapter')
      const result = await ordered(ctx, root, () => setChapterStatus(root, id, args.status))
      return { chapter: chapterJson(result.chapter), previous: result.previous }
    },
    presentCall: args => ({ card: 'generic', title: `Mark ${args.chapter} ${args.status}`, kind: 'edit', locations: [{ path: 'plot/outline.yml' }] }),
  }))

  ctx.tools.register(defineTool({
    name: 'thread_add',
    host: 'independent',
    description: 'Add an open foreshadowing thread to plot/threads.yml: a setup the reader sees now and the payoff it leads to later.',
    parameters: {
      id: { type: 'string', description: 'Thread id; defaults to the next free "thread-N".' },
      setup: { type: 'string', required: true, description: 'What the reader sees.' },
      payoff: { type: 'string', required: true, description: 'What it later means.' },
      setup_chapter: { type: 'string', description: 'Chapter id of the setup.' },
      payoff_chapter: { type: 'string', description: 'Chapter id planned for the payoff.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: `Added thread: ${JSON.stringify(value)}` }] },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'thread_add')
      const setup = nonEmpty(args.setup, 'setup')
      const payoff = nonEmpty(args.payoff, 'payoff')
      const thread = await ordered(ctx, root, () => addThread(root, {
        ...args.id === undefined ? {} : { id: args.id },
        setup,
        payoff,
        setupChapter: (args.setup_chapter ?? '').trim() || null,
        payoffChapter: (args.payoff_chapter ?? '').trim() || null,
      }))
      return threadJson(thread)
    },
    presentCall: args => ({ card: 'generic', title: `Add thread: ${args.setup}`, kind: 'edit', locations: [{ path: 'plot/threads.yml' }] }),
  }))

  ctx.tools.register(defineTool({
    name: 'thread_resolve',
    host: 'independent',
    description: 'Mark a foreshadowing thread in plot/threads.yml as paid, after the chapter with its payoff is written.',
    parameters: {
      id: { type: 'string', required: true, description: 'Thread id.' },
      payoff_chapter: { type: 'string', description: 'Chapter id where the payoff was written, when it differs from the plan.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: `Thread paid: ${JSON.stringify(value)}` }] },
    async execute(args, exec) {
      const root = await projectRoot(ctx, exec, 'thread_resolve')
      const id = nonEmpty(args.id, 'id')
      const thread = await ordered(ctx, root, () => resolveThread(root, id, (args.payoff_chapter ?? '').trim() || null))
      return threadJson(thread)
    },
    presentCall: args => ({ card: 'generic', title: `Resolve thread ${args.id}`, kind: 'edit', locations: [{ path: 'plot/threads.yml' }] }),
  }))
}
