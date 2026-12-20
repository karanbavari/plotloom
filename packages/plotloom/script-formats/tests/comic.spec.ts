/** Comic and manga script parsing, numbering rules and pacing warnings. */
import { describe, expect, it } from 'vitest'
import { parseComic } from '../src/comic.ts'

const MANGA = `---
title: Barish
format: manga
direction: rtl
pages: 2
---

# Barish, chapter 1

## Page 1

### Panel 1
Wide shot. Monsoon rain over a Mumbai chawl at night. A single window is lit.

CAPTION: Mumbai, 1993.
SFX: TAP TAP TAP

### Panel 2
Close on MEERA (17) at the window, holding a torn letter.

MEERA (whisper): He promised he would come back.

## Page 2

### Panel 1 (reveal)
Full-width panel. ARJUN stands in the doorway, soaked, older than she remembers.

ARJUN: Meera.
मीरा: तुम?
`

describe('parseComic', () => {
  it('builds the page tree with lettering kinds, speakers and modifiers', () => {
    const script = parseComic(MANGA)
    expect(script.issues).toEqual([])
    expect(script.meta).toEqual({ title: 'Barish', layout: 'manga', direction: 'rtl', pages: 2, maxPanels: 7 })
    expect(script.pages.map(page => [page.number, page.panels.length])).toEqual([[1, 2], [2, 1]])
    const [first, second] = script.pages[0]!.panels
    expect(first!.description).toBe('Wide shot. Monsoon rain over a Mumbai chawl at night. A single window is lit.')
    expect(first!.balloons.map(balloon => balloon.kind)).toEqual(['caption', 'sfx'])
    expect(second!.balloons[0]).toMatchObject({ kind: 'dialogue', speaker: 'MEERA', modifier: 'whisper', text: 'He promised he would come back.' })
    expect(script.pages[1]!.panels[0]!.tags).toEqual(['reveal'])
    expect(script.stats).toEqual({ pages: 2, panels: 3, balloons: 5, letteringWords: 13, speakers: { MEERA: 1, ARJUN: 1, 'मीरा': 1 } })
  })

  it('reads a description line that mentions a lowercase colon as description, not lettering', () => {
    const script = parseComic('## Page 1\n\n### Panel 1\nInsert: the clock reads 3:15.\n')
    expect(script.pages[0]!.panels[0]!.description).toBe('Insert: the clock reads 3:15.')
    expect(script.pages[0]!.panels[0]!.balloons).toEqual([])
  })

  it('reports numbering, structure and frontmatter errors with their lines', () => {
    const script = parseComic(`---
direction: up
---
Stray text.
### Panel 1
Nothing.
## Page 2
### Panel 2
ARJUN:
## Page 3
`)
    expect(script.issues.map(issue => [issue.line, issue.severity, issue.code])).toEqual([
      [2, 'error', 'frontmatter-direction'],
      [4, 'warning', 'text-outside-panel'],
      [5, 'error', 'panel-outside-page'],
      [7, 'error', 'page-number'],
      [8, 'error', 'panel-number'],
      [8, 'error', 'panel-description'],
      [9, 'error', 'empty-lettering'],
      [10, 'error', 'empty-page'],
    ])
  })

  it('warns about crowded pages and panels, splash sharing and reveals before a page turn', () => {
    const panels = Array.from({ length: 7 }, (_, index) => `### Panel ${index + 1}${index === 0 ? ' (splash, reveal)' : ''}\nA beat.\n`).join('\n')
    const long = Array.from({ length: 40 }, () => 'word').join(' ')
    const script = parseComic(`## Page 1\n\n${panels}\n## Page 2\n\n### Panel 1\nA crowd.\n\nA: one\nB: two\nC: three\nD: ${long}\n`)
    expect(script.issues.map(issue => issue.code)).toEqual([
      'panel-count', 'splash-shared', 'reveal-placement', 'panel-words', 'panel-balloons', 'balloon-words',
    ])
  })

  it('accepts a two-page spread on an even page and continues numbering after it', () => {
    const script = parseComic('## Page 1\n### Panel 1\nA.\n## Pages 2-3\n### Panel 1 (splash)\nB.\n## Page 4\n### Panel 1\nC.\n')
    expect(script.issues).toEqual([])
    expect(script.pages.map(page => [page.number, page.lastNumber])).toEqual([[1, 1], [2, 3], [4, 4]])
    expect(script.stats.pages).toBe(4)
  })

  it('flags a spread that a page turn would split and a manga without rtl', () => {
    const script = parseComic('---\nformat: manga\n---\n## Pages 1-2\n### Panel 1\nA.\n')
    expect(script.meta.direction).toBe('rtl')
    expect(script.issues.map(issue => issue.code)).toEqual(['manga-direction', 'spread-parity'])
  })

  it('reports an unclosed frontmatter and a script with no pages', () => {
    expect(parseComic('---\ntitle: x\n').issues.map(issue => issue.code)).toEqual(['frontmatter-unclosed', 'no-pages'])
  })
})
