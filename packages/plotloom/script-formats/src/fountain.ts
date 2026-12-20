/**
 * Fountain screenplay parsing through fountain-js (MIT) plus line-anchored checks for the mistakes
 * that make Fountain silently misread a script: a scene heading glued to the next line, a character cue
 * separated from its dialogue, unclosed notes or boneyard, and episode numbering for web series.
 */
import { Fountain, rules } from 'fountain-js'
import { countWords, IssueList, splitLines } from './issues.ts'
import type { ScriptIssue } from './issues.ts'

/** One `# Season N` / `## Episode N` style section heading. */
export interface FountainSection {
  depth: number
  title: string
  line: number
}

/** One scene, from its heading to the next heading. */
export interface FountainScene {
  heading: string
  line: number
  /** Estimated length in screenplay pages. */
  estimatedPages: number
}

/** Counts across the whole script. */
export interface FountainStats {
  scenes: number
  dialogueBlocks: number
  dialogueWords: number
  actionWords: number
  /** Speeches per character, cue extensions such as `(V.O.)` removed. */
  characters: Record<string, number>
  /** Estimated screenplay pages, about one minute of screen time each. */
  estimatedPages: number
}

/** Parse result: title page, structure, statistics and every issue found. */
export interface FountainScript {
  title?: string
  titlePage: Record<string, string>
  sections: FountainSection[]
  scenes: FountainScene[]
  stats: FountainStats
  issues: ScriptIssue[]
}

/** Formatted lines per screenplay page. */
const LINES_PER_PAGE = 55
/** Characters per formatted line of action and of dialogue. */
const ACTION_WIDTH = 60
const DIALOGUE_WIDTH = 35
/** Words above which one speech reads as a monologue. */
const MAX_SPEECH_WORDS = 90
/** Estimated pages above which a scene usually drags. */
const MAX_SCENE_PAGES = 4

/** Capitalised one-line blocks that are standard script markers, not character cues. */
const NOT_CUES = /^(FADE IN|COLD OPEN|THE END|END|CONTINUED|TITLE)\b/u

/** A block of consecutive non-blank lines. */
interface Block {
  line: number
  lines: string[]
}

function toBlocks(lines: readonly string[]): Block[] {
  const blocks: Block[] = []
  let current: Block | undefined
  lines.forEach((raw, index) => {
    if (raw.trim().length === 0) {
      current = undefined
      return
    }
    if (current === undefined) {
      current = { line: index + 1, lines: [] }
      blocks.push(current)
    }
    current.lines.push(raw)
  })
  return blocks
}

/** Replace boneyard and note text with spaces so line numbers stay put; report unclosed markers. */
function blankComments(text: string, issues: IssueList): string {
  const lineOf = (offset: number): number => text.slice(0, offset).split('\n').length
  let result = text
  for (const [open, close, code, label] of [['/*', '*/', 'unclosed-boneyard', 'Boneyard'], ['[[', ']]', 'unclosed-note', 'Note']] as const) {
    let from = 0
    for (;;) {
      const start = result.indexOf(open, from)
      if (start === -1) break
      const end = result.indexOf(close, start + open.length)
      if (end === -1) {
        issues.error(code, lineOf(start), `${label} opened with ${open} is never closed with ${close}; everything after it is hidden from the script.`)
        result = result.slice(0, start) + result.slice(start).replace(/[^\n]/gu, ' ')
        break
      }
      const stop = end + close.length
      const inner = result.slice(start, stop)
      // A note alone on its lines keeps its block; inline notes vanish from the surrounding text.
      result = result.slice(0, start) + inner.replace(/[^\n]/gu, ' ') + result.slice(stop)
      from = stop
    }
  }
  return result
}

function isSceneHeading(line: string): boolean {
  return rules.scene_heading.test(line.trim())
}

/** A line that reads as a character cue: capitals only, no sentence punctuation at the end. */
function looksLikeCue(line: string): boolean {
  const trimmed = line.trim()
  if (trimmed.startsWith('@')) return true
  if (!/\p{Lu}/u.test(trimmed) || /[a-z]/u.test(trimmed.replace(/\(.*\)/u, ''))) return false
  if (/[.!?:,;—-]$/u.test(trimmed) || isSceneHeading(trimmed) || /^[>=#~!]/u.test(trimmed)) return false
  return trimmed.replace(/\(.*\)/u, '').trim().split(/\s+/u).length <= 4
}

function cueName(cue: string): string {
  return cue.trim().replace(/^@/u, '').replace(/\^$/u, '').replace(/\(.*\)/u, '').trim()
}

function blockFormattedLines(block: Block, dialogue: boolean): number {
  const width = dialogue ? DIALOGUE_WIDTH : ACTION_WIDTH
  return 1 + block.lines.reduce((sum, raw) => sum + Math.max(1, Math.ceil(raw.trim().length / width)), 0)
}

function readTitlePage(blocks: Block[]): { titlePage: Record<string, string>; bodyIndex: number } {
  const titlePage: Record<string, string> = {}
  const first = blocks[0]
  if (first === undefined || !rules.title_page.test(first.lines.join('\n'))) return { titlePage, bodyIndex: 0 }
  let key: string | undefined
  for (const raw of first.lines) {
    const match = /^([A-Za-z][A-Za-z ]*):\s*(.*)$/u.exec(raw)
    if (match !== null && !/^\s/u.test(raw)) {
      key = (match[1] ?? '').trim().toLowerCase()
      titlePage[key] = (match[2] ?? '').trim()
    } else if (key !== undefined) {
      titlePage[key] = `${titlePage[key]}${titlePage[key] === '' ? '' : '\n'}${raw.trim()}`
    }
  }
  return { titlePage, bodyIndex: 1 }
}

function checkEpisodes(sections: readonly FountainSection[], issues: IssueList): void {
  let lastSeason: number | undefined
  let lastEpisode: number | undefined
  for (const section of sections) {
    const season = /^season\s+(\d+)\b/iu.exec(section.title)
    if (season !== null) {
      const number = Number(season[1])
      if (lastSeason !== undefined && number !== lastSeason + 1) issues.warn('season-number', section.line, `Expected season ${lastSeason + 1}, found season ${number}.`)
      lastSeason = number
      lastEpisode = undefined
      continue
    }
    const episode = /^(?:episode|ep\.?)\s*(\d+)\b/iu.exec(section.title)
    if (episode === null) continue
    const number = Number(episode[1])
    if (lastEpisode !== undefined && number !== lastEpisode + 1) issues.warn('episode-number', section.line, `Expected episode ${lastEpisode + 1}, found episode ${number}. Number episodes in order within a season.`)
    lastEpisode = number
  }
}

/**
 * Parse and validate a Fountain screenplay or web-series script.
 * @param text - the Fountain source.
 * @returns title page, sections, scenes, statistics and issues; parsing never throws.
 */
export function parseFountain(text: string): FountainScript {
  const issues = new IssueList()
  const lines = splitLines(text.replace(/\r\n/gu, '\n'))
  const visible = splitLines(blankComments(lines.join('\n'), issues))
  const blocks = toBlocks(visible)
  const { titlePage, bodyIndex } = readTitlePage(blocks)
  if (bodyIndex === 1 && (titlePage.title ?? '').length === 0) issues.warn('title-missing', 1, 'The title page has no Title: key.')

  const sections: FountainSection[] = []
  const scenes: FountainScene[] = []
  let sceneLines = 0
  let totalLines = 0
  const closeScene = (): void => {
    const scene = scenes.at(-1)
    if (scene === undefined) return
    scene.estimatedPages = Math.round((sceneLines / LINES_PER_PAGE) * 10) / 10
    if (scene.estimatedPages > MAX_SCENE_PAGES) {
      issues.warn('long-scene', scene.line, `The scene "${scene.heading}" runs about ${scene.estimatedPages} pages; most scenes land in 1-3 pages. Cut, or split it with a new location or time.`)
    }
  }

  for (const [index, block] of blocks.entries()) {
    if (index < bodyIndex) continue
    const first = (block.lines[0] ?? '').trim()
    const source = block.lines.join('\n')
    const section = rules.section.exec(first)
    if (section !== null && block.lines.length === 1) {
      sections.push({ depth: (section[1] ?? '').length, title: (section[2] ?? '').trim(), line: block.line })
      continue
    }
    if (isSceneHeading(first)) {
      if (block.lines.length > 1) {
        issues.error('scene-heading-spacing', block.line, `Scene heading "${first}" needs a blank line after it; without one Fountain reads the heading as action.`)
      }
      if (!first.startsWith('.') && !/\s[-–]\s*\S/u.test(first.replace(rules.scene_number, ''))) {
        issues.warn('scene-time', block.line, `Scene heading "${first}" has no time of day; write it as "INT. PLACE - DAY" or "- NIGHT".`)
      }
      closeScene()
      sceneLines = 0
      scenes.push({ heading: first.replace(rules.scene_number, '').replace(/^\./u, '').trim(), line: block.line, estimatedPages: 0 })
      sceneLines += 2
      totalLines += 2
      continue
    }
    const dialogue = rules.dialogue.test(source) && block.lines.length > 1 && looksLikeCue(first)
    if (dialogue) {
      const words = block.lines.slice(1).filter(raw => !/^\s*\(.*\)\s*$/u.test(raw)).reduce((sum, raw) => sum + countWords(raw), 0)
      if (words > MAX_SPEECH_WORDS) {
        issues.warn('long-speech', block.line, `${cueName(first)} speaks ${words} words in one speech; break it with action or another character unless it is a deliberate monologue.`)
      }
    } else if (block.lines.length === 1 && looksLikeCue(first) && index + 1 < blocks.length && !NOT_CUES.test(first)) {
      issues.warn('cue-without-dialogue', block.line, `"${first}" looks like a character cue but a blank line follows it; put the dialogue on the line directly under the cue, or write the line in lowercase if it is action.`)
    }
    const formatted = blockFormattedLines(block, dialogue)
    sceneLines += formatted
    totalLines += formatted
  }
  closeScene()

  checkEpisodes(sections, issues)
  if (scenes.length === 0) issues.warn('no-scenes', 1, 'The script has no scene headings; start each scene with INT. or EXT., a place and a time of day.')

  const stats = collectStats(text)
  stats.scenes = scenes.length
  stats.estimatedPages = Math.round((totalLines / LINES_PER_PAGE) * 10) / 10
  const script: FountainScript = { titlePage, sections, scenes, stats, issues: issues.sorted() }
  if (titlePage.title !== undefined && titlePage.title.length > 0) script.title = titlePage.title
  return script
}

function collectStats(text: string): FountainStats {
  const stats: FountainStats = { scenes: 0, dialogueBlocks: 0, dialogueWords: 0, actionWords: 0, characters: {}, estimatedPages: 0 }
  const { tokens } = new Fountain().parse(text, true)
  for (const token of tokens) {
    switch (token.type) {
      case 'character': {
        const name = cueName(token.text ?? '')
        if (name.length > 0) stats.characters[name] = (stats.characters[name] ?? 0) + 1
        stats.dialogueBlocks++
        break
      }
      case 'dialogue':
        stats.dialogueWords += countWords(token.text ?? '')
        break
      case 'action':
        stats.actionWords += countWords((token.text ?? '').replace(/<[^>]+>/gu, ' '))
        break
      default:
        // Other token kinds (transitions, notes, sections, formatting) carry no counted words.
        break
    }
  }
  return stats
}
