/**
 * Form model of one bible entry: which frontmatter fields and body sections each kind's form
 * shows (following the plotloom-character-sheet and plotloom-worldbuilding skills), and the
 * conversion between an entry and the editable draft. Fields and sections the form does not know
 * survive a save unchanged, through the "other fields" YAML and the "other notes" Markdown.
 */

import { parse, stringify } from 'yaml'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { BibleEntry, BibleEntryInput, BibleKind } from '@plotloom/story-bible/types'
import type { StoryBibleKey } from './locales.ts'

/** One frontmatter field of a kind's form. */
export type FieldSpec =
  | { readonly key: string; readonly label: StoryBibleKey; readonly type: 'text' | 'number' | 'list' }
  | { readonly key: string; readonly label: StoryBibleKey; readonly type: 'select'; readonly options: readonly string[] }

/** One `## Heading` body section of a kind's form. */
export interface SectionSpec {
  /** Heading text as written in the file. */
  readonly heading: string
  readonly label: StoryBibleKey
}

/** Form layout of one entry kind. */
export interface KindSpec {
  readonly fields: readonly FieldSpec[]
  readonly sections: readonly SectionSpec[]
  /** Whether the form edits `relationships` rows (characters). */
  readonly relationships: boolean
  /** Whether the form edits the Want, Need, Fear and Secret lines of the `Want and need` section (characters). */
  readonly wantNeed: boolean
}

const NAME_FIELDS: readonly FieldSpec[] = [
  { key: 'name', label: 'field.name', type: 'text' },
  { key: 'aliases', label: 'field.aliases', type: 'list' },
]

/** Section heading of the character section whose bullet lines the Want, Need, Fear and Secret inputs edit. */
export const WANT_NEED_SECTION = 'Want and need'

/** Want-and-need lines, in file order. */
export const WANT_NEED_KEYS = ['want', 'need', 'fear', 'secret'] as const

/** Form layout per kind. */
export const KIND_SPECS: Readonly<Record<BibleKind, KindSpec>> = {
  characters: {
    fields: [
      ...NAME_FIELDS,
      { key: 'role', label: 'field.role', type: 'select', options: ['protagonist', 'antagonist', 'supporting', 'minor'] },
      { key: 'age', label: 'field.age', type: 'number' },
      { key: 'origin', label: 'field.origin', type: 'text' },
      { key: 'occupation', label: 'field.occupation', type: 'text' },
      { key: 'first_appearance', label: 'field.first_appearance', type: 'text' },
      { key: 'status', label: 'field.status', type: 'text' },
    ],
    sections: [
      { heading: 'Look and dress', label: 'section.look' },
      { heading: 'Background', label: 'section.background' },
      { heading: 'Personality and mentality', label: 'section.personality' },
      { heading: 'Voice', label: 'section.voice' },
      { heading: 'Arc', label: 'section.arc' },
    ],
    relationships: true,
    wantNeed: true,
  },
  locations: {
    fields: [
      ...NAME_FIELDS,
      { key: 'kind', label: 'field.kind', type: 'select', options: ['city', 'district', 'building', 'room', 'landscape', 'vehicle', 'other'] },
      { key: 'parent', label: 'field.parent', type: 'text' },
      { key: 'first_appearance', label: 'field.first_appearance', type: 'text' },
    ],
    sections: [
      { heading: 'What the reader sees', label: 'section.sees' },
      { heading: 'Senses', label: 'section.senses' },
      { heading: 'History and meaning', label: 'section.history' },
      { heading: 'Rules', label: 'section.rules' },
    ],
    relationships: false,
    wantNeed: false,
  },
  factions: {
    fields: [
      ...NAME_FIELDS,
      { key: 'leader', label: 'field.leader', type: 'text' },
      { key: 'members', label: 'field.members', type: 'list' },
      { key: 'allies', label: 'field.allies', type: 'list' },
      { key: 'enemies', label: 'field.enemies', type: 'list' },
      { key: 'first_appearance', label: 'field.first_appearance', type: 'text' },
    ],
    sections: [
      { heading: 'What they want', label: 'section.goal' },
      { heading: 'How they get it', label: 'section.method' },
      { heading: 'Public face and truth', label: 'section.truth' },
    ],
    relationships: false,
    wantNeed: false,
  },
  items: {
    fields: [
      ...NAME_FIELDS,
      { key: 'holder', label: 'field.holder', type: 'text' },
      { key: 'first_appearance', label: 'field.first_appearance', type: 'text' },
    ],
    sections: [
      { heading: 'Look', label: 'section.itemLook' },
      { heading: 'What it can do', label: 'section.power' },
      { heading: 'History', label: 'section.itemHistory' },
    ],
    relationships: false,
    wantNeed: false,
  },
}

/** One editable relationship row. */
export interface RelationshipDraft {
  readonly with: string
  readonly kind: string
  readonly note: string
  /** Keys of the row the form does not edit; a save writes them back unchanged. */
  readonly extra: Readonly<Record<string, JsonValue>>
}

const RELATIONSHIP_KEYS = ['with', 'kind', 'note'] as const

function isRecord(value: JsonValue | undefined): value is { readonly [key: string]: JsonValue } {
  return value !== null && value !== undefined && typeof value === 'object' && !Array.isArray(value)
}

/** Whether the rows editor can hold `value` without loss: absent, or a list of mappings. */
function relationshipsEditable(value: JsonValue | undefined): boolean {
  return value === undefined || (Array.isArray(value) && value.every(row => isRecord(row)))
}

/** Editable state of one entry form. Every value is text, as the inputs hold it. */
export interface EntryDraft {
  readonly kind: BibleKind
  /** Empty for a new entry until saved; the slug then comes from the name. */
  readonly slug: string
  /** Whether the entry exists on disk; an existing entry keeps its slug. */
  readonly existing: boolean
  /** Known field values; list fields hold one item per line. */
  readonly fields: Readonly<Record<string, string>>
  readonly relationships: readonly RelationshipDraft[]
  readonly wantNeed: Readonly<Record<typeof WANT_NEED_KEYS[number], string>>
  /** Known section texts by heading. */
  readonly sections: Readonly<Record<string, string>>
  /**
   * Markdown before the first heading, plus every section the form does not know.
   * A save keeps the text before the first heading at the top.
   */
  readonly otherNotes: string
  /** Frontmatter fields the form does not know, as YAML. */
  readonly otherFields: string
}

interface BodySection {
  readonly heading: string
  readonly text: string
}

/**
 * Split a Markdown body at its `## ` headings.
 * @param body - entry body.
 * @returns the text before the first heading and each section in order.
 */
export function splitSections(body: string): { intro: string; sections: BodySection[] } {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const sections: { heading: string; lines: string[] }[] = []
  const intro: string[] = []
  for (const line of lines) {
    const match = /^##\s+(.+?)\s*#*\s*$/.exec(line)
    if (match !== null) sections.push({ heading: match[1] ?? '', lines: [] })
    else (sections.at(-1)?.lines ?? intro).push(line)
  }
  return {
    intro: intro.join('\n').trim(),
    sections: sections.map(section => ({ heading: section.heading, text: section.lines.join('\n').trim() })),
  }
}

function fieldText(value: JsonValue | undefined, type: FieldSpec['type']): string {
  if (value === undefined || value === null) return ''
  if (type === 'list') {
    if (Array.isArray(value)) return value.map(item => (typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item))).join('\n')
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

const WANT_NEED_LINE = /^[-*]\s*(want|need|fear|secret)\b[^:]*:\s*(.*)$/i

function parseWantNeed(text: string): { values: Record<typeof WANT_NEED_KEYS[number], string>; rest: string } {
  const values = { want: '', need: '', fear: '', secret: '' }
  const rest: string[] = []
  for (const line of text.split('\n')) {
    const match = WANT_NEED_LINE.exec(line.trim())
    const key = match?.[1]?.toLowerCase() as typeof WANT_NEED_KEYS[number] | undefined
    if (key !== undefined && match !== null) values[key] = (match[2] ?? '').trim()
    else if (line.trim().length > 0) rest.push(line)
  }
  return { values, rest: rest.join('\n') }
}

function relationshipsOf(value: JsonValue | undefined): RelationshipDraft[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((row) => {
    if (!isRecord(row)) return []
    const editable = (key: string): boolean => typeof row[key] === 'string' || typeof row[key] === 'number'
    const text = (key: typeof RELATIONSHIP_KEYS[number]): string => {
      const value = row[key]
      return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    }
    const extra = Object.fromEntries(Object.entries(row).filter(([key]) =>
      !RELATIONSHIP_KEYS.some(known => known === key) || !editable(key)))
    return [{ with: text('with'), kind: text('kind'), note: text('note'), extra }]
  })
}

/**
 * Build the form state of an entry, or of a new entry of `kind`.
 * @param kind - entry kind.
 * @param entry - the entry to edit, or undefined for a new one.
 * @returns the draft.
 */
export function draftFrom(kind: BibleKind, entry?: BibleEntry): EntryDraft {
  const spec = KIND_SPECS[kind]
  const source = entry?.fields ?? {}
  const rowsEditable = spec.relationships && relationshipsEditable(source['relationships'])
  const known = new Set([...spec.fields.map(field => field.key), ...rowsEditable ? ['relationships'] : []])
  const fields = Object.fromEntries(spec.fields.map(field => [field.key, fieldText(source[field.key], field.type)]))
  const other = Object.fromEntries(Object.entries(source).filter(([key]) => !known.has(key)))
  const { intro, sections } = splitSections(entry?.body ?? '')
  const knownSections = new Set(spec.sections.map(section => section.heading))
  let wantNeed = { want: '', need: '', fear: '', secret: '' }
  const otherParts: string[] = intro.length === 0 ? [] : [intro]
  for (const section of sections) {
    if (spec.wantNeed && section.heading === WANT_NEED_SECTION) {
      const parsed = parseWantNeed(section.text)
      wantNeed = parsed.values
      if (parsed.rest.length > 0) otherParts.push(`## ${WANT_NEED_SECTION}\n${parsed.rest}`)
    } else if (!knownSections.has(section.heading)) {
      otherParts.push(`## ${section.heading}\n${section.text}`)
    }
  }
  return {
    kind,
    slug: entry?.slug ?? '',
    existing: entry !== undefined,
    fields,
    relationships: rowsEditable ? relationshipsOf(source['relationships']) : [],
    wantNeed,
    sections: Object.fromEntries(spec.sections.map(section => [
      section.heading, sections.find(item => item.heading === section.heading)?.text ?? '',
    ])),
    otherNotes: otherParts.join('\n\n'),
    otherFields: Object.keys(other).length === 0 ? '' : stringify(other, { lineWidth: 0 }).trimEnd(),
  }
}

/** A draft that cannot be saved as it is. */
export class DraftError extends Error {
  /**
   * @param key - dictionary key of the message to show.
   */
  constructor(readonly key: StoryBibleKey) {
    super(key)
    this.name = 'DraftError'
  }
}

function listValue(text: string): string[] {
  return text.split('\n').map(line => line.trim()).filter(line => line.length > 0)
}

/**
 * Convert a draft into the entry the Host saves.
 * @param draft - form state.
 * @returns kind, slug, frontmatter fields and body.
 * @throws {DraftError} when the other-fields YAML is not a mapping.
 */
export function inputFrom(draft: EntryDraft): BibleEntryInput {
  const spec = KIND_SPECS[draft.kind]
  let other: Record<string, JsonValue> = {}
  if (draft.otherFields.trim().length > 0) {
    let parsed: unknown
    try {
      parsed = parse(draft.otherFields)
    } catch (_error: unknown) {
      // The YAML parser's message is about syntax; the form shows one localized correction instead.
      throw new DraftError('editor.otherFieldsError')
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new DraftError('editor.otherFieldsError')
    other = parsed as Record<string, JsonValue>
  }
  const fields: Record<string, JsonValue> = {}
  for (const field of spec.fields) {
    const raw = (draft.fields[field.key] ?? '').trim()
    if (raw.length === 0) continue
    if (field.type === 'list') fields[field.key] = listValue(raw)
    else if (field.type === 'number' && /^-?\d+(\.\d+)?$/.test(raw)) fields[field.key] = Number(raw)
    else fields[field.key] = raw
  }
  if (spec.relationships) {
    const rows = draft.relationships.flatMap((row) => {
      const edited = Object.fromEntries(RELATIONSHIP_KEYS.flatMap(key => (row[key].trim().length > 0 ? [[key, row[key].trim()]] : [])))
      const merged: Record<string, JsonValue> = { ...edited, ...row.extra }
      return Object.keys(merged).length === 0 ? [] : [merged]
    })
    if (rows.length > 0) fields['relationships'] = rows
  }
  const notes = splitSections(draft.otherNotes)
  const parts: string[] = notes.intro.length === 0 ? [] : [notes.intro]
  for (const section of spec.sections) {
    const text = (draft.sections[section.heading] ?? '').trim()
    if (text.length > 0) parts.push(`## ${section.heading}\n${text}`)
    // The skill places Want and need after Personality and mentality.
    if (spec.wantNeed && section.heading === 'Personality and mentality') {
      const lines = WANT_NEED_KEYS
        .filter(key => draft.wantNeed[key].trim().length > 0)
        .map(key => `- ${key[0]?.toUpperCase()}${key.slice(1)}: ${draft.wantNeed[key].trim()}`)
      if (lines.length > 0) parts.push(`## ${WANT_NEED_SECTION}\n${lines.join('\n')}`)
    }
  }
  for (const section of notes.sections) parts.push(`## ${section.heading}\n${section.text}`.trimEnd())
  return { kind: draft.kind, slug: draft.slug, fields: { ...other, ...fields }, body: parts.join('\n\n') }
}
