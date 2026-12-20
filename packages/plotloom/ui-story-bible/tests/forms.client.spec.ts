import { describe, expect, it } from 'vitest'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { BibleEntry } from '@plotloom/story-bible/types'
import { pickProject, projectsOf } from '../src/client/api.ts'
import { matchesFilter } from '../src/client/filter.ts'
import { draftFrom, inputFrom, splitSections } from '../src/client/forms.ts'

const meera: BibleEntry = {
  kind: 'characters',
  slug: 'meera-rathore',
  name: 'Meera Rathore',
  aliases: ['Meera', 'Meeru'],
  path: 'bible/characters/meera-rathore.md',
  fields: {
    name: 'Meera Rathore',
    aliases: ['Meera', 'Meeru'],
    role: 'protagonist',
    age: 29,
    relationships: [{ with: 'arjun-rathore', kind: 'elder brother', note: 'owes him money' }],
    portrait: 'art/meera.png',
  },
  body: [
    'Intro line.',
    '',
    '## Look and dress',
    'Khaki uniform.',
    '',
    '## Want and need',
    '- Want (external goal in the story): find the killer',
    '- Need (what they must learn or accept): trust Arjun',
    '- Fear: water',
    '- Secret: the letter',
    '',
    '## Scars',
    'Left wrist.',
  ].join('\n'),
}

describe('entry form', () => {
  it('splits a body at its level-two headings', () => {
    expect(splitSections('a\n## One\nx\n## Two\ny')).toEqual({
      intro: 'a', sections: [{ heading: 'One', text: 'x' }, { heading: 'Two', text: 'y' }],
    })
  })

  it('maps every character-sheet field, section and want line into the draft', () => {
    const draft = draftFrom('characters', meera)
    expect(draft.fields).toMatchObject({ name: 'Meera Rathore', aliases: 'Meera\nMeeru', role: 'protagonist', age: '29' })
    expect(draft.relationships).toEqual([{ with: 'arjun-rathore', kind: 'elder brother', note: 'owes him money', extra: {} }])
    expect(draft.wantNeed).toEqual({ want: 'find the killer', need: 'trust Arjun', fear: 'water', secret: 'the letter' })
    expect(draft.sections['Look and dress']).toBe('Khaki uniform.')
    expect(draft.otherNotes).toBe('Intro line.\n\n## Scars\nLeft wrist.')
    expect(draft.otherFields).toBe('portrait: art/meera.png')
  })

  it('saves known and unknown content back without loss', () => {
    const input = inputFrom(draftFrom('characters', meera))
    expect(input.fields).toEqual({
      portrait: 'art/meera.png',
      name: 'Meera Rathore',
      aliases: ['Meera', 'Meeru'],
      role: 'protagonist',
      age: 29,
      relationships: [{ with: 'arjun-rathore', kind: 'elder brother', note: 'owes him money' }],
    })
    expect(input.body).toBe([
      'Intro line.',
      '## Look and dress\nKhaki uniform.',
      '## Want and need\n- Want: find the killer\n- Need: trust Arjun\n- Fear: water\n- Secret: the letter',
      '## Scars\nLeft wrist.',
    ].join('\n\n'))
  })

  it('keeps relationship keys the form does not edit', () => {
    const fields = { ...meera.fields, relationships: [{ with: 'arjun-rathore', type: 'brother', since: 1990 }] }
    const draft = draftFrom('characters', { ...meera, fields })
    expect(draft.relationships).toEqual([{ with: 'arjun-rathore', kind: '', note: '', extra: { type: 'brother', since: 1990 } }])
    expect(inputFrom(draft).fields['relationships']).toEqual([{ with: 'arjun-rathore', type: 'brother', since: 1990 }])
  })

  it('leaves relationships that are not a list of mappings to the other fields', () => {
    const draft = draftFrom('characters', { ...meera, fields: { ...meera.fields, relationships: 'see notes' } })
    expect(draft.relationships).toEqual([])
    expect(draft.otherFields).toContain('relationships: see notes')
    expect(inputFrom(draft).fields['relationships']).toBe('see notes')
  })

  it('refuses other fields that are not a YAML mapping', () => {
    const draft = { ...draftFrom('items'), otherFields: '- a list' }
    expect(() => inputFrom(draft)).toThrow('editor.otherFieldsError')
  })

  it('filters entries by name, alias or slug', () => {
    expect(matchesFilter(meera, 'meeru')).toBe(true)
    expect(matchesFilter(meera, 'rathore')).toBe(true)
    expect(matchesFilter(meera, 'arjun')).toBe(false)
  })
})

describe('project list', () => {
  const a = 'a' as SessionId
  const b = 'b' as SessionId
  const c = 'c' as SessionId
  const child = 'child' as SessionId
  const rows = [
    { id: a, cwd: '/w/novel', updatedAt: 1 },
    { id: b, cwd: '/w/novel', updatedAt: 5 },
    { id: c, cwd: '/w/manga', updatedAt: 3 },
    { id: child, cwd: '/w/other', parentId: a, updatedAt: 9 },
    { id: 'd' as SessionId, updatedAt: 10 },
  ]

  it('lists one project per folder with its newest top-level Session', () => {
    expect(projectsOf(rows)).toEqual([
      { cwd: '/w/novel', label: 'novel', sessionId: b },
      { cwd: '/w/manga', label: 'manga', sessionId: c },
    ])
  })

  it('prefers the chosen folder, then the last conversation folder, then the newest', () => {
    const projects = projectsOf(rows)
    expect(pickProject(projects, '/w/manga', '/w/novel')?.cwd).toBe('/w/manga')
    expect(pickProject(projects, undefined, '/w/manga')?.cwd).toBe('/w/manga')
    expect(pickProject(projects, undefined, undefined)?.cwd).toBe('/w/novel')
    expect(pickProject([], undefined, undefined)).toBeUndefined()
  })
})
