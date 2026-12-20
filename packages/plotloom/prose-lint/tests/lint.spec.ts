/** Rule behavior of the pure prose lint over English, Hindi and Hinglish fixtures. */
import { describe, expect, it } from 'vitest'
import { DEFAULT_THRESHOLDS, detectLanguage, lintProse } from '../src/lint.ts'
import type { ProseLanguage, ProseLintReport, ProseRuleId } from '../src/types.ts'
import {
  ENGLISH_CLEAN, ENGLISH_MONOTONE, ENGLISH_SLOP, HINDI_CLEAN, HINDI_SLOP, HINGLISH_CLEAN, HINGLISH_SLOP,
} from './fixtures.ts'

function lint(text: string, language: ProseLanguage | 'auto' = 'auto', thresholds = DEFAULT_THRESHOLDS): ProseLintReport {
  return lintProse(text, { language, thresholds })
}

function spans(report: ProseLintReport, rule: ProseRuleId): string[] {
  return report.findings.filter(finding => finding.rule === rule).map(finding => finding.span)
}

describe('language detection', () => {
  it.each([
    ['English', ENGLISH_CLEAN, 'en'],
    ['Hindi', HINDI_CLEAN, 'hi'],
    ['Hinglish', HINGLISH_CLEAN, 'hinglish'],
    ['Hinglish slop', HINGLISH_SLOP, 'hinglish'],
  ] as const)('detects %s', (_label, text, language) => {
    expect(detectLanguage(text)).toBe(language)
  })
})

describe('seeded machine prose is flagged', () => {
  it('English', () => {
    const report = lint(ENGLISH_SLOP)
    expect(report.language).toBe('en')
    expect(report.verdict).toBe('heavy-revision')
    expect(report.score).toBeLessThan(40)
    expect(spans(report, 'banned-phrase')).toEqual(expect.arrayContaining([
      'a testament to', 'tapestry of', 'Little did she know', 'heart skipped a beat', 'The air was thick with tension',
      'It was as if time stood still', 'Somewhere, a dog barked', 'palpable',
    ]))
    expect(spans(report, 'not-x-but-y')).toEqual(['not just a storm, but'])
    expect(spans(report, 'told-emotion')).toEqual(['a wave of dread', 'felt sad', 'was afraid'])
    expect(spans(report, 'filter-verb')).toContain('she heard')
    expect(report.counts['em-dash-rate']).toBe(1)
    expect(report.counts['stock-opener']).toBe(1)
    expect(report.findings.find(finding => finding.span === 'a testament to')).toMatchObject({ severity: 'error', line: 5, column: 15 })
  })

  it('Hindi', () => {
    const report = lint(HINDI_SLOP)
    expect(report.language).toBe('hi')
    expect(report.score).toBeLessThan(40)
    expect(spans(report, 'banned-phrase')).toEqual(expect.arrayContaining([
      'उसे क्या पता था', 'हवा में तनाव', 'एक अजीब सी बेचैनी', 'समय जैसे थम गया', 'एक अनकही समझ', 'दिल की धड़कनें तेज़ हो गईं',
    ]))
    expect(spans(report, 'not-x-but-y')).toEqual(['नहीं था, बल्कि'])
    expect(spans(report, 'told-emotion')).toEqual(['गुस्सा आया', 'डर लगा', 'बहुत उदास थी'])
    expect(spans(report, 'filter-verb')).toEqual(['उसने महसूस किया'])
    expect(report.counts['em-dash-cluster']).toBe(1)
  })

  it('Hinglish, including its English half', () => {
    const report = lint(HINGLISH_SLOP)
    expect(report.language).toBe('hinglish')
    expect(report.score).toBeLessThan(40)
    expect(spans(report, 'banned-phrase')).toEqual(expect.arrayContaining([
      'Use kya pata tha', 'Hawa mein tension', 'ek ajeeb si bechaini', 'Time jaise ruk gaya', 'dil ki dhadkan tez ho gayi',
    ]))
    expect(spans(report, 'not-x-but-y')).toEqual(['nahi thi, balki', 'not just a breakup, but'])
    expect(spans(report, 'told-emotion')).toEqual(['gussa aaya', 'dar laga', 'bahut udaas thi'])
    expect(spans(report, 'filter-verb')).toEqual(['Usne mehsoos kiya'])
  })
})

describe('human-style prose scores well', () => {
  it.each([
    ['English', ENGLISH_CLEAN],
    ['Hindi', HINDI_CLEAN],
    ['Hinglish', HINGLISH_CLEAN],
  ] as const)('%s', (_label, text) => {
    const report = lint(text)
    expect(report.score).toBeGreaterThanOrEqual(90)
    expect(report.verdict).toBe('clean')
    expect(report.findings.filter(finding => finding.severity !== 'info')).toEqual([])
    expect(report.metrics.burstiness).toBeGreaterThan(DEFAULT_THRESHOLDS.minBurstiness)
  })
})

describe('rhythm, punctuation and openers', () => {
  it('flags uniform sentence lengths and lowers the score', () => {
    const report = lint(ENGLISH_MONOTONE)
    expect(report.counts['sentence-burstiness']).toBe(1)
    expect(report.counts['uniform-rhythm']).toBe(1)
    expect(report.metrics.burstiness).toBeLessThan(0.2)
    expect(report.score).toBeLessThan(85)
  })

  it('counts spaced double hyphens as em-dashes', () => {
    const report = lint('He ran -- fast -- and then -- stopped -- and then -- waited. The end came.')
    expect(report.metrics.emDashes).toBe(5)
    expect(report.counts['em-dash-cluster']).toBe(1)
    expect(report.counts['em-dash-rate']).toBe(1)
  })

  it('compares the first sentence with other chapters', () => {
    const report = lintProse('# Chapter 2\n\nThe rain fell on the roofs of the old city.\n\nAsha ran.', {
      language: 'en',
      thresholds: DEFAULT_THRESHOLDS,
      otherChapters: [
        { name: 'manuscript/ch-001.md', text: '# Chapter 1\n\nThe rain fell all night.' },
        { name: 'manuscript/ch-003.md', text: 'Thunder woke the street before dawn.' },
        { name: 'manuscript/ch-004.md', text: 'Asha counted the coins twice.' },
      ],
    })
    const repeated = report.findings.filter(finding => finding.rule === 'repeated-chapter-opener')
    expect(repeated.map(finding => finding.message)).toEqual([
      'Opens with the same words ("the rain fell") as manuscript/ch-001.md; vary how chapters begin.',
      'Opens on the weather or the sky, like manuscript/ch-003.md; vary how chapters begin.',
    ])
    expect(repeated[0]).toMatchObject({ line: 3, column: 1, span: 'The rain fell on the roofs of the old city.' })
  })

  it('flags runs of paragraphs that open with the same word', () => {
    const report = lint('She went in.\n\nShe sat down.\n\nShe waited for him.\n\nThe kettle sang.')
    expect(report.findings.filter(finding => finding.rule === 'repeated-paragraph-opener'))
      .toEqual([expect.objectContaining({ line: 1, message: '3 paragraphs in a row open with "she"; vary the openings.' })])
  })
})

describe('text handling', () => {
  it('ignores headings, front matter, comments and code but keeps file line numbers', () => {
    const report = lint('---\ntitle: a testament to\n---\n# A tapestry of lies\n<!-- palpable -->\n\n```\nvisceral\n```\n\nIt was a testament to her patience.\n')
    expect(report.findings.map(finding => [finding.span, finding.line])).toEqual([['a testament to', 11]])
  })

  it('matches Devanagari nukta and nasal spelling variants', () => {
    const decomposed = 'दिल की धड़कनें तेज़ हो गईं।'
    const anusvara = 'उसकी आंखों में एक चमक थी।'
    expect(spans(lint(decomposed, 'hi'), 'banned-phrase')).toEqual(['दिल की धड़कनें तेज़ हो गईं'])
    expect(spans(lint(anusvara, 'hi'), 'banned-phrase')).toEqual(['आंखों में एक चमक'])
  })

  it('keeps only the most severe of overlapping phrase findings', () => {
    const report = lint('It was a testament to them.', 'en')
    expect(report.findings.map(finding => [finding.rule, finding.severity, finding.span]))
      .toEqual([['banned-phrase', 'error', 'a testament to']])
  })

  it('caps the findings list but counts every finding', () => {
    const report = lint(ENGLISH_SLOP, 'en', { ...DEFAULT_THRESHOLDS, maxFindings: 3 })
    expect(report.findings).toHaveLength(3)
    expect(report.truncated).toBe(true)
    expect(Object.values(report.counts).reduce((sum, count) => sum + count, 0)).toBeGreaterThan(3)
  })

  it('reports an empty text as clean with zero metrics', () => {
    expect(lint('', 'en')).toMatchObject({ score: 100, findings: [], metrics: { words: 0, sentences: 0 } })
  })
})
