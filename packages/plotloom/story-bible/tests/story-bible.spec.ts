import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  addThread, appendCanonFact, approveProposal, createProposal, listProposals, parseMarkdown, readBible, readCanon,
  readEntry, readPlot, readSnapshot, rejectProposal, renderMarkdown, resolveEntry, resolveThread, searchBible,
  setChapterStatus, slugify, writeEntry,
} from '../src/index.ts'
import type { BibleEntry } from '../src/types.ts'

let root: string

async function put(path: string, text: string): Promise<void> {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), text, 'utf8')
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'plotloom-bible-'))
  await put('bible/characters/meera-rathore.md', [
    '---',
    'name: Meera Rathore',
    'aliases: [Meera, Meeru, Inspector Rathore]',
    'role: protagonist',
    'age: 29',
    'relationships:',
    '  - with: arjun-rathore',
    '    kind: elder brother',
    '---',
    '',
    '## Voice',
    'Short sentences.',
    '',
  ].join('\n'))
  await put('bible/characters/arjun-rathore.md', '---\nname: Arjun Rathore\naliases: [Arjun, Bhaiya]\n---\nOlder brother.\n')
  await put('bible/locations/purani-haveli.md', '---\nname: पुरानी हवेली\naliases: [the haveli, haveli]\nkind: building\n---\n')
  await put('bible/canon.md', '1. Meera is left-handed (ch-002).\n2. The haveli has no electricity (ch-001).\n')
  await put('plot/outline.yml', [
    '# Acts and chapters',
    'acts:',
    '  - id: act-1',
    '    title: Setup',
    '    chapters:',
    '      - id: ch-001',
    '        title: The letter',
    '        beats: [Meera finds the letter, Arjun lies]',
    '        target_words: 3000',
    '        status: planned  # planned | drafted | final',
    '      - id: ch-002',
    '        title: The haveli',
    '        status: planned',
    '',
  ].join('\n'))
  await put('plot/threads.yml', 'threads:\n  - id: thread-1\n    setup: The locked trunk\n    payoff: Holds the will\n    setup_chapter: ch-001\n    payoff_chapter: ch-009\n    status: open\n')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('parsing', () => {
  it('splits frontmatter and body, keeping nested fields', () => {
    const parsed = parseMarkdown('---\nname: A\nrelationships:\n  - with: b\n---\nBody\n')
    expect(parsed.data).toEqual({ name: 'A', relationships: [{ with: 'b' }] })
    expect(parsed.body).toBe('Body\n')
  })

  it('reads a file without frontmatter as body only', () => {
    expect(parseMarkdown('Just notes')).toEqual({ data: {}, body: 'Just notes' })
  })

  it('round-trips fields and body through renderMarkdown', () => {
    const text = renderMarkdown({ name: 'Meera', aliases: ['M'], gone: null }, '## Look\nTall.')
    expect(text).toBe('---\nname: Meera\naliases:\n  - M\n---\n\n## Look\nTall.\n')
    expect(parseMarkdown(text).data).toEqual({ name: 'Meera', aliases: ['M'] })
  })

  it('reads every entry kind, sorted, and reports broken files instead of throwing', async () => {
    await put('bible/items/broken.md', '---\nname: [unclosed\n---\n')
    const { entries, problems } = await readBible(root)
    expect(entries.map(entry => `${entry.kind}/${entry.slug}`)).toEqual([
      'characters/arjun-rathore', 'characters/meera-rathore', 'locations/purani-haveli',
    ])
    const meera = entries.find(entry => entry.slug === 'meera-rathore')
    expect(meera).toMatchObject({ name: 'Meera Rathore', aliases: ['Meera', 'Meeru', 'Inspector Rathore'], path: 'bible/characters/meera-rathore.md' })
    expect(meera?.fields['age']).toBe(29)
    expect(problems.map(problem => problem.path)).toEqual(['bible/items/broken.md'])
    expect(problems[0]?.message).toContain('frontmatter')
  })

  it('reads the outline, threads and an empty board', async () => {
    const plot = await readPlot(root)
    expect(plot.outline[0]?.chapters[0]).toEqual({
      id: 'ch-001', title: 'The letter', pov: '', setting: '', beats: ['Meera finds the letter', 'Arjun lies'],
      threads: [], targetWords: 3000, status: 'planned',
    })
    expect(plot.board).toEqual([])
    expect(plot.threads[0]).toMatchObject({ id: 'thread-1', payoffChapter: 'ch-009', status: 'open' })
  })

  it('slugifies names in any script', () => {
    expect(slugify('Meera Rathore')).toBe('meera-rathore')
    expect(slugify('पुरानी हवेली')).toBe('पुरानी-हवेली')
    expect(slugify('  !! ')).toBe('')
  })

  it('assembles one snapshot for the page', async () => {
    const snapshot = await readSnapshot(root)
    expect(snapshot.entries).toHaveLength(3)
    expect(snapshot.canon).toContain('left-handed')
    expect(snapshot.proposals).toEqual([])
    expect(snapshot.problems).toEqual([])
  })
})

describe('alias search', () => {
  let entries: BibleEntry[]
  beforeEach(async () => {
    entries = (await readBible(root)).entries
  })

  it('finds an entry by an exact alias regardless of case', () => {
    expect(searchBible(entries, 'meeru')).toEqual([expect.objectContaining({ slug: 'meera-rathore', matched: 'Meeru', match: 'exact' })])
  })

  it('returns every entry a passage mentions, as whole words only', () => {
    const hits = searchBible(entries, 'Bhaiya waits outside the haveli while Meeru reads.')
    expect(hits.map(hit => hit.slug).sort()).toEqual(['arjun-rathore', 'meera-rathore', 'purani-haveli'])
    expect(hits.every(hit => hit.match === 'mention')).toBe(true)
    expect(searchBible(entries, 'Arjunpur is a town')).toEqual([])
  })

  it('matches Devanagari names inside Hindi text', () => {
    const hits = searchBible(entries, 'वह पुरानी हवेली में गई।')
    expect(hits).toEqual([expect.objectContaining({ slug: 'purani-haveli', match: 'mention' })])
  })

  it('falls back to partial matches and filters by kind', () => {
    expect(searchBible(entries, 'rath').map(hit => hit.slug)).toEqual(['meera-rathore', 'arjun-rathore'])
    expect(searchBible(entries, 'rath', 'locations')).toEqual([])
  })

  it('resolves one entry by slug, name or alias, and refuses an ambiguous key', () => {
    expect(resolveEntry(entries, 'arjun-rathore')?.name).toBe('Arjun Rathore')
    expect(resolveEntry(entries, 'Inspector Rathore')?.slug).toBe('meera-rathore')
    expect(resolveEntry(entries, 'nobody')).toBeUndefined()
  })
})

describe('proposals', () => {
  it('queues a proposal without touching bible files', async () => {
    const before = await readFile(join(root, 'bible/characters/meera-rathore.md'), 'utf8')
    const proposal = await createProposal(root, {
      reason: 'Chapter 3 shows her scar', evidence: 'the scar on her left wrist', chapter: 'ch-003',
      change: { target: 'entry', kind: 'characters', slug: 'meera-rathore', set: { scar: 'left wrist' }, append: null },
    })
    expect(proposal.status).toBe('pending')
    expect(await readFile(join(root, 'bible/characters/meera-rathore.md'), 'utf8')).toBe(before)
    expect(await readdir(join(root, '.plotloom/proposals'))).toEqual([`${proposal.id}.json`])
    expect((await listProposals(root, 'pending')).proposals.map(item => item.id)).toEqual([proposal.id])
  })

  it('applies an approved entry change, merging fields and appending body text', async () => {
    const proposal = await createProposal(root, {
      reason: 'New fact', evidence: '', chapter: null,
      change: { target: 'entry', kind: 'characters', slug: 'meera-rathore', set: { age: 30, role: null }, append: '## Scar\nLeft wrist.' },
    })
    const { outcome } = await approveProposal(root, proposal.id)
    expect(outcome).toMatchObject({ target: 'entry', created: false })
    const entry = await readEntry(root, 'characters', 'meera-rathore')
    expect(entry?.fields).toMatchObject({ name: 'Meera Rathore', age: 30 })
    expect(entry?.fields).not.toHaveProperty('role')
    expect(entry?.body).toMatch(/Short sentences\.\n\n## Scar\nLeft wrist\.\n$/)
    expect((await listProposals(root, 'pending')).proposals).toEqual([])
    expect((await listProposals(root, 'approved')).proposals).toHaveLength(1)
  })

  it('creates a new entry from an approved proposal', async () => {
    const proposal = await createProposal(root, {
      reason: 'New place', evidence: '', chapter: 'ch-004',
      change: { target: 'entry', kind: 'locations', slug: 'station', set: { name: 'Jodhpur Station' }, append: 'Crowded.' },
    })
    const { outcome } = await approveProposal(root, proposal.id)
    expect(outcome).toMatchObject({ target: 'entry', created: true, entry: { name: 'Jodhpur Station', body: 'Crowded.\n' } })
  })

  it('numbers an approved canon fact after the last one', async () => {
    const proposal = await createProposal(root, {
      reason: 'Established', evidence: '', chapter: 'ch-003', change: { target: 'canon', fact: 'Arjun cannot swim (ch-003).' },
    })
    await approveProposal(root, proposal.id)
    expect(await readCanon(root)).toBe('1. Meera is left-handed (ch-002).\n2. The haveli has no electricity (ch-001).\n3. Arjun cannot swim (ch-003).\n')
    expect(appendCanonFact('', 'First')).toBe('1. First\n')
  })

  it('rejects without changes and refuses to decide twice', async () => {
    const proposal = await createProposal(root, {
      reason: 'x', evidence: '', chapter: null, change: { target: 'canon', fact: 'Nothing' },
    })
    expect((await rejectProposal(root, proposal.id)).status).toBe('rejected')
    expect(await readCanon(root)).not.toContain('Nothing')
    await expect(approveProposal(root, proposal.id)).rejects.toMatchObject({ code: 'STORY_BIBLE_NOT_FOUND' })
    await expect(rejectProposal(root, '../escape')).rejects.toMatchObject({ code: 'STORY_BIBLE_NOT_FOUND' })
  })

  it('refuses changes that could never apply', async () => {
    await expect(createProposal(root, {
      reason: 'x', evidence: '', chapter: null,
      change: { target: 'entry', kind: 'characters', slug: '../../etc', set: { a: 1 }, append: null },
    })).rejects.toMatchObject({ code: 'STORY_BIBLE_INVALID_SLUG' })
    await expect(createProposal(root, { reason: 'x', evidence: '', chapter: null, change: { target: 'canon', fact: ' ' } }))
      .rejects.toMatchObject({ code: 'STORY_BIBLE_INVALID_FILE' })
  })

  it('reports a damaged proposal file instead of failing the queue', async () => {
    await put('.plotloom/proposals/p-bad.json', '{"id": 3}')
    const read = await listProposals(root)
    expect(read.proposals).toEqual([])
    expect(read.problems).toEqual([{ path: '.plotloom/proposals/p-bad.json', message: 'not a valid proposal file' }])
  })
})

describe('plot edits', () => {
  it('sets a chapter status and keeps the file comments', async () => {
    const result = await setChapterStatus(root, 'ch-001', 'drafted')
    expect(result).toMatchObject({ previous: 'planned', chapter: { id: 'ch-001', status: 'drafted' } })
    const text = await readFile(join(root, 'plot/outline.yml'), 'utf8')
    expect(text).toContain('# Acts and chapters')
    expect(text).toContain('status: drafted # planned | drafted | final')
    await expect(setChapterStatus(root, 'ch-404', 'final')).rejects.toMatchObject({ code: 'STORY_BIBLE_NOT_FOUND' })
  })

  it('adds threads with the next free id and resolves them', async () => {
    const added = await addThread(root, { setup: 'A red scarf', payoff: 'Belongs to the killer', setupChapter: 'ch-002', payoffChapter: null })
    expect(added).toMatchObject({ id: 'thread-2', status: 'open', setupChapter: 'ch-002', payoffChapter: null })
    await expect(addThread(root, { id: 'thread-1', setup: 'a', payoff: 'b', setupChapter: null, payoffChapter: null }))
      .rejects.toMatchObject({ code: 'STORY_BIBLE_INVALID_SLUG' })
    expect(await resolveThread(root, 'thread-2', 'ch-010')).toMatchObject({ status: 'paid', payoffChapter: 'ch-010' })
    expect((await readPlot(root)).threads.map(thread => thread.status)).toEqual(['open', 'paid'])
  })

  it('creates the threads file when the project has none', async () => {
    await rm(join(root, 'plot/threads.yml'))
    expect(await addThread(root, { setup: 's', payoff: 'p', setupChapter: null, payoffChapter: null })).toMatchObject({ id: 'thread-1' })
  })

  it('writes an entry from the page and derives the slug from the name', async () => {
    const entry = await writeEntry(root, { kind: 'items', slug: '', fields: { name: 'Silver Key', holder: 'meera-rathore' }, body: 'Cold.' })
    expect(entry).toMatchObject({ slug: 'silver-key', path: 'bible/items/silver-key.md' })
    await expect(writeEntry(root, { kind: 'items', slug: '', fields: {}, body: '' })).rejects.toMatchObject({ code: 'STORY_BIBLE_INVALID_SLUG' })
  })
})
