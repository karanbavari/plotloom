/**
 * Parser and validator for the Plotloom comic and manga script syntax (`comic/*.md`).
 *
 * Syntax: optional YAML-style frontmatter (`title`, `format: comic|manga|webtoon`, `direction: ltr|rtl`,
 * `pages`, `max_panels`), then `## Page N` (or `## Pages N-M` for a two-page spread), then `### Panel N`
 * with optional tags in parentheses (`### Panel 1 (splash, reveal)`). Inside a panel, plain lines are the
 * panel description; `NAME: text`, `NAME (modifier): text`, `CAPTION: text` and `SFX: text` are lettering.
 */
import { countWords, IssueList, splitLines } from './issues.ts'
import type { ScriptIssue } from './issues.ts'

/** Reading direction of the book: `rtl` for manga. */
export type ComicDirection = 'ltr' | 'rtl'

/** Book layout: `webtoon` is a vertical scroll with no page turns. */
export type ComicLayout = 'comic' | 'manga' | 'webtoon'

/** Panel tags with validator rules; other tags are kept and ignored. */
export const PANEL_TAGS = ['splash', 'reveal', 'silent', 'inset'] as const

/** One lettering element in a panel. */
export interface ComicBalloon {
  kind: 'dialogue' | 'caption' | 'sfx'
  /** Speaker name for dialogue; the caption owner when written `CAPTION (NAME):`. */
  speaker?: string
  /** Parenthesised modifier such as `whisper`, `OFF`, `thought`, `small`. */
  modifier?: string
  text: string
  line: number
}

/** One panel of a page. */
export interface ComicPanel {
  number: number
  line: number
  tags: string[]
  description: string
  balloons: ComicBalloon[]
}

/** One page, or a two-page spread when `lastNumber` is greater than `number`. */
export interface ComicPage {
  number: number
  lastNumber: number
  line: number
  panels: ComicPanel[]
}

/** Frontmatter keys the validator reads. */
export interface ComicMeta {
  title?: string
  layout: ComicLayout
  direction: ComicDirection
  /** Planned page count. */
  pages?: number
  /** Panel ceiling per page used by the panel-count rule. */
  maxPanels: number
}

/** Counts across the whole script. */
export interface ComicStats {
  pages: number
  panels: number
  balloons: number
  /** Words of lettering (dialogue, captions, SFX). */
  letteringWords: number
  /** Dialogue balloons per speaker. */
  speakers: Record<string, number>
}

/** Parse result: the page tree, statistics and every issue found. */
export interface ComicScript {
  meta: ComicMeta
  pages: ComicPage[]
  stats: ComicStats
  issues: ScriptIssue[]
}

/** Default panel ceilings per page; manga pages carry more, smaller panels. */
const DEFAULT_MAX_PANELS: Record<ComicLayout, number> = { comic: 6, manga: 7, webtoon: 8 }
/** Words of lettering above which a panel is too crowded to read. */
const MAX_PANEL_WORDS = 35
/** Words above which one balloon should be split. */
const MAX_BALLOON_WORDS = 25
/** Balloons above which a panel is crowded. */
const MAX_PANEL_BALLOONS = 3

const PAGE_HEADING = /^##\s+(.*)$/u
const PAGE_TITLE = /^Pages?\s+(\d+)(?:\s*[-–]\s*(\d+))?\s*$/iu
const PANEL_HEADING = /^###\s+(.*)$/u
const PANEL_TITLE = /^Panel\s+(\d+)\s*(?:\((.*)\))?\s*$/iu
// A lettering line: a name with no lowercase Latin letters (so Devanagari names count), an optional
// parenthesised modifier, a colon, then text. Names are at most four words.
const LETTERING = /^([^\s:(a-z][^:(a-z]{0,39}?)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/u

/**
 * Parse a frontmatter block into key/value strings.
 * @param lines - all source lines.
 * @param issues - issue sink.
 * @returns the raw values and the index of the first body line.
 */
/** Frontmatter values by lowercase key, with their source lines. */
type FrontmatterValues = Map<string, { value: string; line: number }>

function readFrontmatter(lines: readonly string[], issues: IssueList): { values: FrontmatterValues; bodyStart: number } {
  const values: FrontmatterValues = new Map()
  if (lines[0]?.trim() !== '---') return { values, bodyStart: 0 }
  for (let index = 1; index < lines.length; index++) {
    const raw = lines[index] ?? ''
    if (raw.trim() === '---') return { values, bodyStart: index + 1 }
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*(?:#.*)?$/u.exec(raw)
    if (match !== null) values.set((match[1] ?? '').toLowerCase(), { value: (match[2] ?? '').replace(/^["']|["']$/gu, ''), line: index + 1 })
  }
  issues.error('frontmatter-unclosed', 1, 'Frontmatter starts with --- but has no closing --- line.')
  return { values, bodyStart: lines.length }
}

function resolveMeta(values: FrontmatterValues, issues: IssueList): ComicMeta {
  const format = values.get('format')
  let layout: ComicLayout = 'comic'
  if (format !== undefined) {
    if (format.value === 'comic' || format.value === 'manga' || format.value === 'webtoon') layout = format.value
    else issues.error('frontmatter-format', format.line, `format must be comic, manga or webtoon, not "${format.value}".`)
  }
  const directionRow = values.get('direction')
  let direction: ComicDirection = layout === 'manga' ? 'rtl' : 'ltr'
  if (directionRow !== undefined) {
    if (directionRow.value === 'ltr' || directionRow.value === 'rtl') direction = directionRow.value
    else issues.error('frontmatter-direction', directionRow.line, `direction must be ltr or rtl, not "${directionRow.value}".`)
  }
  if (layout === 'manga' && directionRow === undefined) {
    issues.warn('manga-direction', 1, 'Manga script without direction: rtl in the frontmatter; add it so panels are read right to left.')
  }
  const meta: ComicMeta = { layout, direction, maxPanels: DEFAULT_MAX_PANELS[layout] }
  const title = values.get('title')
  if (title !== undefined && title.value.length > 0) meta.title = title.value
  for (const key of ['pages', 'max_panels'] as const) {
    const row = values.get(key)
    if (row === undefined) continue
    const number = Number(row.value)
    if (!Number.isInteger(number) || number < 1) {
      issues.error(`frontmatter-${key.replace('_', '-')}`, row.line, `${key} must be a positive whole number, not "${row.value}".`)
    } else if (key === 'pages') meta.pages = number
    else meta.maxPanels = number
  }
  return meta
}

function parseLettering(text: string, line: number): ComicBalloon | undefined {
  const match = LETTERING.exec(text)
  if (match === null) return undefined
  const name = (match[1] ?? '').trim()
  if (name.split(/\s+/u).length > 4) return undefined
  const modifier = match[2]?.trim()
  const upper = name.toUpperCase()
  const kind = upper === 'CAPTION' ? 'caption' : upper === 'SFX' ? 'sfx' : 'dialogue'
  const balloon: ComicBalloon = { kind, text: (match[3] ?? '').trim(), line }
  if (kind === 'dialogue') balloon.speaker = name
  else if (kind === 'caption' && modifier !== undefined && /^[^a-z]+$/u.test(modifier)) balloon.speaker = modifier
  if (modifier !== undefined && modifier.length > 0 && balloon.speaker !== modifier) balloon.modifier = modifier
  return balloon
}

/**
 * Parse and validate a comic or manga script.
 * @param text - the script source.
 * @returns the page tree, statistics and issues; parsing never throws.
 */
export function parseComic(text: string): ComicScript {
  const issues = new IssueList()
  const lines = splitLines(text)
  const { values, bodyStart } = readFrontmatter(lines, issues)
  const meta = resolveMeta(values, issues)
  const pages: ComicPage[] = []
  let page: ComicPage | undefined
  let panel: ComicPanel | undefined
  const description: string[] = []
  let strayReported = false

  const closePanel = (): void => {
    if (panel !== undefined) panel.description = description.join('\n').trim()
    description.length = 0
    panel = undefined
  }

  for (let index = bodyStart; index < lines.length; index++) {
    const line = index + 1
    const raw = lines[index] ?? ''
    const trimmed = raw.trim()
    if (trimmed.length === 0 || /^<!--.*-->$/u.test(trimmed)) continue
    if (/^#\s/u.test(trimmed)) continue

    const pageHeading = PAGE_HEADING.exec(trimmed)
    if (pageHeading !== null) {
      closePanel()
      const title = PAGE_TITLE.exec((pageHeading[1] ?? '').trim())
      if (title === null) {
        issues.error('page-heading', line, `Page heading must be "## Page N" or "## Pages N-M", not "${trimmed}".`)
        page = undefined
        continue
      }
      const number = Number(title[1])
      const lastNumber = title[2] === undefined ? number : Number(title[2])
      const expected = (pages.at(-1)?.lastNumber ?? 0) + 1
      if (number !== expected) issues.error('page-number', line, `Expected page ${expected}, found page ${number}. Number pages in order with no gaps.`)
      if (lastNumber !== number && lastNumber !== number + 1) issues.error('spread-range', line, `A spread covers two facing pages, so write "Pages ${number}-${number + 1}".`)
      if (lastNumber !== number && meta.layout !== 'webtoon' && number % 2 !== 0) {
        issues.warn('spread-parity', line, `A spread must start on an even page so both halves face each other; pages ${number}-${lastNumber} would be split by a page turn.`)
      }
      page = { number, lastNumber, line, panels: [] }
      pages.push(page)
      continue
    }

    const panelHeading = PANEL_HEADING.exec(trimmed)
    if (panelHeading !== null) {
      closePanel()
      const title = PANEL_TITLE.exec((panelHeading[1] ?? '').trim())
      if (title === null) {
        issues.error('panel-heading', line, `Panel heading must be "### Panel N" with optional tags in parentheses, not "${trimmed}".`)
        continue
      }
      if (page === undefined) {
        issues.error('panel-outside-page', line, 'Panel before any "## Page N" heading; put every panel under a page.')
        continue
      }
      const number = Number(title[1])
      const expected = (page.panels.at(-1)?.number ?? 0) + 1
      if (number !== expected) issues.error('panel-number', line, `Expected panel ${expected} on page ${page.number}, found panel ${number}. Panel numbers restart at 1 on each page.`)
      const tags = (title[2] ?? '').split(',').map(tag => tag.trim().toLowerCase()).filter(tag => tag.length > 0)
      panel = { number, line, tags, description: '', balloons: [] }
      page.panels.push(panel)
      continue
    }

    if (panel === undefined) {
      if (!strayReported) {
        issues.warn('text-outside-panel', line, 'Text outside a panel is ignored; put descriptions and lettering under a "### Panel N" heading.')
        strayReported = true
      }
      continue
    }
    const balloon = parseLettering(trimmed, line)
    if (balloon === undefined) {
      if (panel.balloons.length > 0) issues.warn('description-after-lettering', line, 'Panel description after lettering; describe the panel first, then list the balloons in reading order.')
      description.push(trimmed)
      continue
    }
    if (balloon.text.length === 0) issues.error('empty-lettering', line, `${balloon.speaker ?? balloon.kind.toUpperCase()} has no text after the colon.`)
    panel.balloons.push(balloon)
  }
  closePanel()

  checkPacing(meta, pages, issues)
  return { meta, pages, stats: collectStats(pages), issues: issues.sorted() }
}

function checkPacing(meta: ComicMeta, pages: readonly ComicPage[], issues: IssueList): void {
  const last = pages.at(-1)
  if (last === undefined) {
    issues.error('no-pages', 1, 'The script has no "## Page N" headings.')
    return
  }
  const pageCount = last.lastNumber
  if (meta.pages !== undefined && meta.pages !== pageCount) {
    issues.warn('page-target', last.line, `Frontmatter plans ${meta.pages} pages but the script has ${pageCount}.`)
  }
  for (const page of pages) {
    if (page.panels.length === 0) {
      issues.error('empty-page', page.line, `Page ${page.number} has no panels.`)
      continue
    }
    const ceiling = page.lastNumber > page.number ? meta.maxPanels * 2 : meta.maxPanels
    if (page.panels.length > ceiling) {
      issues.warn('panel-count', page.line, `Page ${page.number} has ${page.panels.length} panels; keep to ${ceiling} or fewer so each panel has room, or split the beat across two pages.`)
    }
    for (const panel of page.panels) {
      if (panel.description.length === 0) {
        issues.error('panel-description', panel.line, `Page ${page.number} panel ${panel.number} has no description; say what the artist draws: shot, setting, who is there and what they do.`)
      }
      const words = panel.balloons.reduce((sum, balloon) => sum + countWords(balloon.text), 0)
      if (words > MAX_PANEL_WORDS) {
        issues.warn('panel-words', panel.line, `Page ${page.number} panel ${panel.number} carries ${words} words of lettering; keep to ${MAX_PANEL_WORDS} or fewer so the art can breathe.`)
      }
      if (panel.balloons.length > MAX_PANEL_BALLOONS) {
        issues.warn('panel-balloons', panel.line, `Page ${page.number} panel ${panel.number} has ${panel.balloons.length} balloons; keep to ${MAX_PANEL_BALLOONS} or fewer, or add a panel.`)
      }
      for (const balloon of panel.balloons) {
        const balloonWords = countWords(balloon.text)
        if (balloon.kind !== 'sfx' && balloonWords > MAX_BALLOON_WORDS) {
          issues.warn('balloon-words', balloon.line, `This balloon has ${balloonWords} words; split it into two balloons or cut it to ${MAX_BALLOON_WORDS} or fewer.`)
        }
      }
      if (panel.tags.includes('silent') && panel.balloons.some(balloon => balloon.kind !== 'sfx')) {
        issues.warn('silent-panel', panel.line, `Page ${page.number} panel ${panel.number} is tagged silent but has dialogue or captions.`)
      }
      if (panel.tags.includes('splash') && page.panels.filter(other => !other.tags.includes('inset')).length > 1) {
        issues.warn('splash-shared', panel.line, `Page ${page.number} panel ${panel.number} is a splash but shares the page with other panels; a splash fills the page (only inset panels may sit on it).`)
      }
      // Page 1 is a right-hand page, so the reader turns the page before every even page: a reveal must open an even page.
      if (panel.tags.includes('reveal') && meta.layout !== 'webtoon' && (page.number % 2 !== 0 || panel.number !== 1)) {
        issues.warn('reveal-placement', panel.line, `The reveal on page ${page.number} panel ${panel.number} can be seen before the page turn; put reveals in panel 1 of an even page and end the odd page before it on a hook.`)
      }
    }
  }
}

function collectStats(pages: readonly ComicPage[]): ComicStats {
  const stats: ComicStats = { pages: pages.at(-1)?.lastNumber ?? 0, panels: 0, balloons: 0, letteringWords: 0, speakers: {} }
  for (const page of pages) {
    stats.panels += page.panels.length
    for (const panel of page.panels) {
      stats.balloons += panel.balloons.length
      for (const balloon of panel.balloons) {
        stats.letteringWords += countWords(balloon.text)
        if (balloon.kind === 'dialogue' && balloon.speaker !== undefined) stats.speakers[balloon.speaker] = (stats.speakers[balloon.speaker] ?? 0) + 1
      }
    }
  }
  return stats
}
