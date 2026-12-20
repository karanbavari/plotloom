/** Fountain parsing through fountain-js and the line-anchored screenplay checks. */
import { describe, expect, it } from 'vitest'
import { parseFountain } from '../src/fountain.ts'

const EPISODE = `Title: Gali Number 5
Credit: Written by
Author: A. Writer

# Season 1

## Episode 1

INT. CHAI STALL - NIGHT

Rain hammers the tin roof. RAVI (30s) wipes glasses that are already clean.

RAVI
(not looking up)
We're closed.

PRIYA (V.O.)
Not for me, you're not.

[[Check whether Priya's voice-over should open the cold open instead.]]

EXT. GALI - CONTINUOUS

Priya steps out of the dark.

CUT TO:

## Episode 2

INT. POLICE CHOWKI - DAY

RAVI
Tell me what you saw.
`

describe('parseFountain', () => {
  it('reads the title page, sections, scenes and character counts', () => {
    const script = parseFountain(EPISODE)
    expect(script.issues).toEqual([])
    expect(script.title).toBe('Gali Number 5')
    expect(script.titlePage).toMatchObject({ credit: 'Written by', author: 'A. Writer' })
    expect(script.sections).toEqual([
      { depth: 1, title: 'Season 1', line: 5 },
      { depth: 2, title: 'Episode 1', line: 7 },
      { depth: 2, title: 'Episode 2', line: 28 },
    ])
    expect(script.scenes.map(scene => [scene.heading, scene.line])).toEqual([
      ['INT. CHAI STALL - NIGHT', 9],
      ['EXT. GALI - CONTINUOUS', 22],
      ['INT. POLICE CHOWKI - DAY', 30],
    ])
    expect(script.stats).toMatchObject({ scenes: 3, dialogueBlocks: 3, characters: { RAVI: 2, PRIYA: 1 } })
    expect(script.stats.estimatedPages).toBeGreaterThan(0)
  })

  it('reports the mistakes that make Fountain misread a script', () => {
    const script = parseFountain(`INT. ROOM
Ravi paces.

ARJUN

Where is she?

[[an unfinished note
`)
    expect(script.issues.map(issue => [issue.line, issue.severity, issue.code])).toEqual([
      [1, 'error', 'scene-heading-spacing'],
      [1, 'warning', 'scene-time'],
      [4, 'warning', 'cue-without-dialogue'],
      [8, 'error', 'unclosed-note'],
    ])
  })

  it('warns about out-of-order episodes, long speeches and a script with no scenes', () => {
    const speech = Array.from({ length: 100 }, () => 'baat').join(' ')
    const script = parseFountain(`## Episode 1\n\n## Episode 3\n\nMEERA\n${speech}\n`)
    expect(script.issues.map(issue => issue.code)).toEqual(['no-scenes', 'episode-number', 'long-speech'])
  })

  it('ignores boneyard text and reports one left open', () => {
    expect(parseFountain('/* cut:\nARJUN\n\nHi\n*/\n\nEXT. ROOF - DAY\n').issues).toEqual([])
    expect(parseFountain('EXT. ROOF - DAY\n\n/* cut\n').issues.map(issue => issue.code)).toEqual(['unclosed-boneyard'])
  })

  it('warns when a title page has no title', () => {
    expect(parseFountain('Author: Someone\n\nEXT. ROOF - DAY\n').issues.map(issue => issue.code)).toEqual(['title-missing'])
  })
})
