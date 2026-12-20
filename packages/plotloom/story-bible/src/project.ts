/**
 * File access for one Plotloom writing project: bible entries with YAML frontmatter, the canon
 * file, and the plot files. Every function takes the absolute project root and touches only paths
 * below it. Writes go through a temporary file and a rename, so a reader never sees half a file.
 * @module @plotloom/story-bible/project
 */

import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, sep } from 'node:path'
import { isMap, isSeq, parse, parseDocument, stringify, YAMLMap } from 'yaml'
import type { Document } from 'yaml'
import { HarnessError } from '@deepseek-ai/dsh-error'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type {
  BibleEntry, BibleEntryInput, BibleKind, BibleProblem, BoardPin, OutlineAct, OutlineChapter, PlotThread,
} from './types.ts'

/** Every entry kind, in the order the page and the tools list them. */
export const BIBLE_KINDS: readonly BibleKind[] = ['characters', 'locations', 'factions', 'items']

/** Chapter statuses `outline_set_status` accepts. */
export const CHAPTER_STATUSES = ['planned', 'drafted', 'final'] as const

/** Paths of the project files this package reads, relative to the project root. */
export const PROJECT_PATHS = {
  bible: 'bible',
  canon: 'bible/canon.md',
  outline: 'plot/outline.yml',
  board: 'plot/board.yml',
  threads: 'plot/threads.yml',
  proposals: '.plotloom/proposals',
} as const

/** Failure codes of project-file operations. */
export type StoryProjectErrorCode =
  | 'STORY_BIBLE_INVALID_SLUG'
  | 'STORY_BIBLE_INVALID_FILE'
  | 'STORY_BIBLE_NOT_FOUND'

/** A project file operation failed in a way the caller can correct. */
export class StoryProjectError extends HarnessError {
  /**
   * @param message - what failed and how to correct it.
   * @param code - stable failure class.
   */
  constructor(message: string, code: StoryProjectErrorCode) {
    super(message, code)
    this.name = 'StoryProjectError'
  }
}

/** Frontmatter and body of one Markdown file. */
export interface ParsedMarkdown {
  readonly data: Record<string, JsonValue>
  readonly body: string
}

const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

/**
 * Convert a parsed YAML value to lossless JSON: dates become ISO strings, `undefined` and
 * functions are dropped, non-finite numbers become `null`.
 * @param value - value produced by the YAML parser.
 * @returns the JSON value.
 */
export function toJsonValue(value: unknown): JsonValue {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'bigint') return Number(value)
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10)
  if (Array.isArray(value)) return value.map(toJsonValue)
  if (value instanceof Map) {
    const out: Record<string, JsonValue> = {}
    for (const [key, item] of value) out[String(key)] = toJsonValue(item)
    return out
  }
  if (typeof value === 'object') {
    const out: Record<string, JsonValue> = {}
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined && typeof item !== 'function') out[key] = toJsonValue(item)
    }
    return out
  }
  return null
}

/**
 * Split a Markdown file into its YAML frontmatter and body. A file without frontmatter has empty data;
 * blank lines between the frontmatter and the body are dropped.
 * @param text - complete file text.
 * @returns the frontmatter object and the body.
 * @throws {StoryProjectError} when the frontmatter is not valid YAML or not a mapping.
 */
export function parseMarkdown(text: string): ParsedMarkdown {
  const source = text.startsWith('﻿') ? text.slice(1) : text
  const match = FRONTMATTER.exec(source)
  if (match === null) return { data: {}, body: source }
  let parsed: unknown
  try {
    parsed = parse(match[1] ?? '')
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    throw new StoryProjectError(`frontmatter is not valid YAML: ${message}`, 'STORY_BIBLE_INVALID_FILE')
  }
  // The blank line renderMarkdown puts after the frontmatter is layout, not body text.
  const body = source.slice(match[0].length).replace(/^(?:[ \t]*\r?\n)+/, '')
  if (parsed === null || parsed === undefined) return { data: {}, body }
  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new StoryProjectError('frontmatter must be a YAML mapping', 'STORY_BIBLE_INVALID_FILE')
  }
  const data = toJsonValue(parsed) as Record<string, JsonValue>
  return { data, body }
}

/**
 * Render frontmatter fields and a body as one Markdown file.
 * @param fields - frontmatter fields; `null` values are left out.
 * @param body - Markdown body.
 * @returns the file text, ending in one newline.
 */
export function renderMarkdown(fields: Record<string, JsonValue>, body: string): string {
  const kept = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null))
  const head = Object.keys(kept).length === 0 ? '' : `---\n${stringify(kept, { lineWidth: 0 }).trimEnd()}\n---\n`
  const text = body.replace(/^\n+/, '').trimEnd()
  return text.length === 0 ? head : `${head}${head.length === 0 ? '' : '\n'}${text}\n`
}

/**
 * Derive a file slug from a display name: lower case, letters and digits of any script, words joined by `-`.
 * @param name - display name such as `Meera Rathore` or `पुरानी हवेली`.
 * @returns the slug, or an empty string when the name has no letters or digits.
 */
export function slugify(name: string): string {
  return name.normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Whether a slug can name a file directly inside a bible folder.
 * @param slug - candidate slug.
 * @returns true when the slug has no path separators, does not start with `.`, and is not empty.
 */
export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= 120 && !slug.startsWith('.') && !/[/\\\0]/.test(slug)
}

function relPath(root: string, path: string): string {
  return relative(root, path).split(sep).join('/')
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')
}

async function readOptional(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, 'utf8')
  } catch (error: unknown) {
    if (isMissing(error)) return undefined
    throw error
  }
}

/**
 * Write a file through a temporary sibling and a rename, creating parent folders.
 * @param path - absolute target path.
 * @param text - complete file contents.
 * @returns when the file is in place.
 */
export async function writeFileAtomic(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.${Date.now().toString(36)}.tmp`
  await writeFile(temp, text, 'utf8')
  await rename(temp, path)
}

function stringList(value: JsonValue | undefined): string[] {
  if (typeof value === 'string') return value.trim().length === 0 ? [] : [value.trim()]
  if (!Array.isArray(value)) return []
  return value.flatMap(item => (typeof item === 'string' || typeof item === 'number') && String(item).trim().length > 0
    ? [String(item).trim()] : [])
}

function text(value: JsonValue | undefined): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function optionalText(value: JsonValue | undefined): string | null {
  const result = text(value).trim()
  return result.length === 0 ? null : result
}

function entryFrom(root: string, kind: BibleKind, path: string, source: string): BibleEntry {
  const slug = basename(path, '.md')
  const { data, body } = parseMarkdown(source)
  const name = text(data['name']).trim()
  return {
    kind,
    slug,
    name: name.length === 0 ? slug : name,
    aliases: stringList(data['aliases']),
    fields: data,
    body,
    path: relPath(root, path),
  }
}

/** Entries and per-file problems read from `bible/`. */
export interface BibleRead {
  readonly entries: BibleEntry[]
  readonly problems: BibleProblem[]
}

/**
 * Read every `bible/<kind>/*.md` entry. Files that fail to parse are reported, not thrown.
 * @param root - absolute project root.
 * @returns entries sorted by kind then name, and the files that could not be read.
 */
export async function readBible(root: string): Promise<BibleRead> {
  const entries: BibleEntry[] = []
  const problems: BibleProblem[] = []
  for (const kind of BIBLE_KINDS) {
    const dir = join(root, PROJECT_PATHS.bible, kind)
    let names: string[]
    try {
      names = await readdir(dir)
    } catch (error: unknown) {
      if (isMissing(error)) continue
      throw error
    }
    for (const fileName of names.filter(name => name.endsWith('.md') && !name.startsWith('.')).sort()) {
      const path = join(dir, fileName)
      try {
        entries.push(entryFrom(root, kind, path, await readFile(path, 'utf8')))
      } catch (error: unknown) {
        if (!(error instanceof StoryProjectError)) throw error
        problems.push({ path: relPath(root, path), message: error.message })
      }
    }
  }
  entries.sort((a, b) => BIBLE_KINDS.indexOf(a.kind) - BIBLE_KINDS.indexOf(b.kind) || a.name.localeCompare(b.name))
  return { entries, problems }
}

/**
 * Read one entry by kind and slug.
 * @param root - absolute project root.
 * @param kind - entry kind.
 * @param slug - entry slug.
 * @returns the entry, or undefined when the file does not exist.
 * @throws {StoryProjectError} for an invalid slug or unreadable frontmatter.
 */
export async function readEntry(root: string, kind: BibleKind, slug: string): Promise<BibleEntry | undefined> {
  if (!isValidSlug(slug)) throw new StoryProjectError(`"${slug}" is not a valid entry slug`, 'STORY_BIBLE_INVALID_SLUG')
  const path = join(root, PROJECT_PATHS.bible, kind, `${slug}.md`)
  const source = await readOptional(path)
  return source === undefined ? undefined : entryFrom(root, kind, path, source)
}

/**
 * Create or replace one entry file.
 * @param root - absolute project root.
 * @param input - entry kind, slug (derived from `fields.name` when empty), fields and body.
 * @returns the entry as written.
 * @throws {StoryProjectError} when neither a slug nor a name yields a valid slug.
 */
export async function writeEntry(root: string, input: BibleEntryInput): Promise<BibleEntry> {
  if (!BIBLE_KINDS.includes(input.kind)) {
    throw new StoryProjectError(`unknown entry kind "${input.kind}"`, 'STORY_BIBLE_INVALID_SLUG')
  }
  const slug = input.slug.trim().length > 0 ? input.slug.trim() : slugify(text(input.fields['name']))
  if (!isValidSlug(slug)) {
    throw new StoryProjectError('an entry needs a name or a slug made of letters and digits', 'STORY_BIBLE_INVALID_SLUG')
  }
  const path = join(root, PROJECT_PATHS.bible, input.kind, `${slug}.md`)
  const source = renderMarkdown(input.fields, input.body)
  await writeFileAtomic(path, source)
  return entryFrom(root, input.kind, path, source)
}

/**
 * Read `bible/canon.md`.
 * @param root - absolute project root.
 * @returns the canon text, or an empty string when the file is missing.
 */
export async function readCanon(root: string): Promise<string> {
  return await readOptional(join(root, PROJECT_PATHS.canon)) ?? ''
}

/**
 * Replace `bible/canon.md`.
 * @param root - absolute project root.
 * @param canon - complete canon text.
 * @returns when the file is written.
 */
export async function writeCanon(root: string, canon: string): Promise<void> {
  const body = canon.trimEnd()
  await writeFileAtomic(join(root, PROJECT_PATHS.canon), body.length === 0 ? '' : `${body}\n`)
}

/**
 * Add one fact to the canon's numbered list, numbered after the highest existing item.
 * @param canon - current canon text.
 * @param fact - fact text, such as `Meera is left-handed (ch-002).`
 * @returns the new canon text.
 */
export function appendCanonFact(canon: string, fact: string): string {
  let highest = 0
  for (const match of canon.matchAll(/^\s*(\d+)[.)]\s/gm)) highest = Math.max(highest, Number(match[1]))
  const line = `${highest + 1}. ${fact.trim().replace(/\s*\n\s*/g, ' ')}`
  const head = canon.trimEnd()
  return head.length === 0 ? `${line}\n` : `${head}\n${line}\n`
}

async function readYaml(root: string, path: string, problems: BibleProblem[]): Promise<Record<string, unknown>> {
  const source = await readOptional(join(root, path))
  if (source === undefined) return {}
  try {
    const parsed: unknown = parse(source)
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
    if (parsed !== null && parsed !== undefined) problems.push({ path, message: 'expected a YAML mapping at the top level' })
  } catch (error: unknown) {
    problems.push({ path, message: error instanceof Error ? error.message : String(error) })
  }
  return {}
}

function records(value: unknown): Record<string, JsonValue>[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => item !== null && typeof item === 'object' && !Array.isArray(item)
    ? [toJsonValue(item) as Record<string, JsonValue>] : [])
}

function chapterFrom(row: Record<string, JsonValue>): OutlineChapter {
  const target = row['target_words']
  return {
    id: text(row['id']),
    title: text(row['title']),
    pov: text(row['pov']),
    setting: text(row['setting']),
    beats: stringList(row['beats']),
    threads: stringList(row['threads']),
    targetWords: typeof target === 'number' ? target : null,
    status: text(row['status']) || 'planned',
  }
}

/** Plot files and the problems met while reading them. */
export interface PlotRead {
  readonly outline: OutlineAct[]
  readonly board: BoardPin[]
  readonly threads: PlotThread[]
  readonly problems: BibleProblem[]
}

/**
 * Read `plot/outline.yml`, `plot/board.yml` and `plot/threads.yml`. Missing files read as empty.
 * @param root - absolute project root.
 * @returns the acts, pins and threads, and the files that could not be parsed.
 */
export async function readPlot(root: string): Promise<PlotRead> {
  const problems: BibleProblem[] = []
  const outline = await readYaml(root, PROJECT_PATHS.outline, problems)
  const board = await readYaml(root, PROJECT_PATHS.board, problems)
  const threads = await readYaml(root, PROJECT_PATHS.threads, problems)
  return {
    outline: records(outline['acts']).map(act => ({
      id: text(act['id']),
      title: text(act['title']),
      chapters: records(act['chapters']).map(chapterFrom),
    })),
    board: records(board['pins']).map(pin => ({
      id: text(pin['id']),
      kind: text(pin['kind']),
      idea: text(pin['idea']),
      targetChapter: optionalText(pin['target_chapter']),
    })),
    threads: records(threads['threads']).map(threadFrom),
    problems,
  }
}

function threadFrom(row: Record<string, JsonValue>): PlotThread {
  return {
    id: text(row['id']),
    setup: text(row['setup']),
    payoff: text(row['payoff']),
    setupChapter: optionalText(row['setup_chapter']),
    payoffChapter: optionalText(row['payoff_chapter']),
    status: text(row['status']) || 'open',
  }
}

async function editYaml<T>(root: string, path: string, edit: (doc: Document) => T): Promise<T> {
  const absolute = join(root, path)
  const source = await readOptional(absolute) ?? ''
  // Widened from Document.Parsed so an empty file can receive a fresh mapping.
  const doc: Document = parseDocument(source)
  if (doc.errors.length > 0) {
    throw new StoryProjectError(`${path} is not valid YAML: ${doc.errors[0]?.message ?? 'parse error'}`, 'STORY_BIBLE_INVALID_FILE')
  }
  if (doc.contents === null) doc.contents = new YAMLMap()
  if (!isMap(doc.contents)) throw new StoryProjectError(`${path} must hold a YAML mapping`, 'STORY_BIBLE_INVALID_FILE')
  const result = edit(doc)
  await writeFileAtomic(absolute, doc.toString({ lineWidth: 0 }))
  return result
}

/**
 * Set one chapter's `status` in `plot/outline.yml`, keeping the rest of the file and its comments.
 * @param root - absolute project root.
 * @param chapterId - chapter id such as `ch-003`.
 * @param status - new status.
 * @returns the chapter after the change and its previous status.
 * @throws {StoryProjectError} when the outline has no chapter with that id.
 */
export async function setChapterStatus(
  root: string, chapterId: string, status: typeof CHAPTER_STATUSES[number],
): Promise<{ chapter: OutlineChapter; previous: string }> {
  return await editYaml(root, PROJECT_PATHS.outline, (doc) => {
    const acts = doc.get('acts')
    if (isSeq(acts)) {
      for (const act of acts.items) {
        const chapters = isMap(act) ? act.get('chapters') : undefined
        if (!isSeq(chapters)) continue
        for (const chapter of chapters.items) {
          if (!isMap(chapter) || String(chapter.get('id')) !== chapterId) continue
          const previous = text(toJsonValue(chapter.get('status'))) || 'planned'
          chapter.set('status', status)
          return { chapter: chapterFrom(toJsonValue(chapter.toJSON()) as Record<string, JsonValue>), previous }
        }
      }
    }
    throw new StoryProjectError(`plot/outline.yml has no chapter "${chapterId}"`, 'STORY_BIBLE_NOT_FOUND')
  })
}

/** Fields of a new thread; the id is derived when omitted. */
export interface ThreadInput {
  readonly id?: string
  readonly setup: string
  readonly payoff: string
  readonly setupChapter: string | null
  readonly payoffChapter: string | null
}

function threadsSeq(doc: Document) {
  const existing = doc.get('threads')
  if (isSeq(existing)) return existing
  const created = doc.createNode([])
  doc.set('threads', created)
  return created
}

/**
 * Append an open thread to `plot/threads.yml`.
 * @param root - absolute project root.
 * @param input - setup, payoff and chapters; `id` defaults to the next free `thread-N`.
 * @returns the thread as written.
 * @throws {StoryProjectError} when the id is already used.
 */
export async function addThread(root: string, input: ThreadInput): Promise<PlotThread> {
  return await editYaml(root, PROJECT_PATHS.threads, (doc) => {
    const seq = threadsSeq(doc)
    const ids = new Set(seq.items.flatMap(item => isMap(item) ? [String(item.get('id'))] : []))
    let id = input.id?.trim() ?? ''
    if (id.length === 0) {
      let n = ids.size + 1
      while (ids.has(`thread-${n}`)) n++
      id = `thread-${n}`
    } else if (ids.has(id)) {
      throw new StoryProjectError(`plot/threads.yml already has a thread "${id}"`, 'STORY_BIBLE_INVALID_SLUG')
    }
    const row = {
      id,
      setup: input.setup,
      payoff: input.payoff,
      setup_chapter: input.setupChapter,
      payoff_chapter: input.payoffChapter,
      status: 'open',
    }
    seq.add(doc.createNode(row))
    return threadFrom(toJsonValue(row) as Record<string, JsonValue>)
  })
}

/**
 * Mark one thread `paid` in `plot/threads.yml`.
 * @param root - absolute project root.
 * @param id - thread id.
 * @param payoffChapter - chapter where the payoff was written, or `null` to keep the planned one.
 * @returns the thread after the change.
 * @throws {StoryProjectError} when no thread has that id.
 */
export async function resolveThread(root: string, id: string, payoffChapter: string | null): Promise<PlotThread> {
  return await editYaml(root, PROJECT_PATHS.threads, (doc) => {
    const seq = doc.get('threads')
    if (isSeq(seq)) {
      for (const item of seq.items) {
        if (!isMap(item) || String(item.get('id')) !== id) continue
        item.set('status', 'paid')
        if (payoffChapter !== null) item.set('payoff_chapter', payoffChapter)
        return threadFrom(toJsonValue(item.toJSON()) as Record<string, JsonValue>)
      }
    }
    throw new StoryProjectError(`plot/threads.yml has no thread "${id}"`, 'STORY_BIBLE_NOT_FOUND')
  })
}
