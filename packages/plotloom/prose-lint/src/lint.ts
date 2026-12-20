/**
 * The mechanical prose lint: rule matching, rhythm metrics, opener comparison and the score. Pure functions with
 * no I/O and no model call.
 * @module @plotloom/prose-lint/lint
 */

import { compileSource, HINGLISH_MARKERS, ruleSet } from './rules.ts'
import type { OpenerCategory, RuleSet } from './rules.ts'
import { countWords, LineIndex, maskMarkdown, paragraphs, quote, sentences, words } from './text.ts'
import type { Segment, Sentence } from './text.ts'
import type {
  ChapterText, LintSeverity, ProseFinding, ProseLanguage, ProseLintOptions, ProseLintReport, ProseLintThresholds,
  ProseMetrics, ProseRuleId, ProseVerdict,
} from './types.ts'

/** Default thresholds, tuned on the package's English, Hindi and Hinglish fixtures. */
export const DEFAULT_THRESHOLDS: ProseLintThresholds = {
  maxEmDashesPer1000Words: 8,
  maxEmDashesPerParagraph: 2,
  minBurstiness: 0.35,
  minSentencesForBurstiness: 8,
  uniformRunLength: 5,
  paragraphOpenerRun: 3,
  maxFindings: 200,
}

/** A finding before line mapping, located by offsets into the text. */
type RawFinding = {
  rule: ProseRuleId
  severity: LintSeverity
  start: number
  end: number
  span: string
  message: string
}

const SEVERITY_WEIGHT: { readonly [S in LintSeverity]: number } = { error: 8, warning: 4, info: 1.5 }
/**
 * Text-wide rules subtract flat points instead of adding to the per-word density, because one finding stands for
 * the whole text.
 */
const TEXT_WIDE_PENALTY: { readonly [R in ProseRuleId]?: number } = { 'sentence-burstiness': 20, 'em-dash-rate': 10 }

const SEVERITY_RANK: { readonly [S in LintSeverity]: number } = { error: 3, warning: 2, info: 1 }

/** Rules that flag single words or phrases; overlapping findings among them keep only the most severe. */
const LEXICAL_RULES: ReadonlySet<ProseRuleId> = new Set(['banned-phrase', 'filter-verb', 'told-emotion'])

/** A {@link RuleSet} with its sources compiled. */
type CompiledRuleSet = {
  source: RuleSet
  banned: { severity: LintSeverity; message: string; patterns: RegExp[] }[]
  notXButY: RegExp[]
  filterVerbs: RegExp[]
  toldEmotions: RegExp[]
  openers: { category: OpenerCategory; patterns: RegExp[] }[]
}

function compileRuleSet(language: ProseLanguage): CompiledRuleSet {
  const source = ruleSet(language)
  return {
    source,
    banned: source.banned.map(tier => ({ ...tier, patterns: tier.patterns.map(compileSource) })),
    notXButY: source.notXButY.map(compileSource),
    filterVerbs: source.filterVerbs.map(compileSource),
    toldEmotions: source.toldEmotions.map(compileSource),
    openers: (Object.keys(source.openers) as OpenerCategory[])
      .map(category => ({ category, patterns: source.openers[category].map(compileSource) })),
  }
}

/** The constant rule tables of every language, compiled once at module load. */
const COMPILED: { readonly [L in ProseLanguage]: CompiledRuleSet } = {
  en: compileRuleSet('en'),
  hi: compileRuleSet('hi'),
  hinglish: compileRuleSet('hinglish'),
}

/**
 * Detect the rule-set language of a text: Hindi when at least 30% of its letters are Devanagari, Hinglish when
 * at least 8% of its Latin words are romanized Hindi function words, English otherwise.
 * @param text - the text to inspect.
 * @returns the detected language.
 */
export function detectLanguage(text: string): ProseLanguage {
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  const devanagari = text.match(/[ऀ-ॿ]/gu)?.length ?? 0
  if (letters > 0 && devanagari / letters >= 0.3) return 'hi'
  const latin = words(text).filter(word => /^[a-z'’-]+$/u.test(word))
  if (latin.length === 0) return 'en'
  const markers = latin.filter(word => HINGLISH_MARKERS.has(word)).length
  return markers / latin.length >= 0.08 ? 'hinglish' : 'en'
}

function matchAll(masked: string, patterns: readonly RegExp[], make: (match: RegExpMatchArray) => RawFinding): RawFinding[] {
  const result: RawFinding[] = []
  for (const pattern of patterns) {
    for (const match of masked.matchAll(pattern)) result.push(make(match))
  }
  return result
}

function phraseFindings(masked: string, rules: CompiledRuleSet): RawFinding[] {
  const at = (rule: ProseRuleId, severity: LintSeverity, message: string) => (match: RegExpMatchArray): RawFinding => ({
    rule, severity, message, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, span: match[0],
  })
  return [
    ...rules.banned.flatMap(tier => matchAll(masked, tier.patterns, at('banned-phrase', tier.severity, tier.message))),
    ...matchAll(masked, rules.notXButY, at('not-x-but-y', 'warning',
      'The "not X but Y" contrast is a machine-prose habit; state what the thing is, or show the contrast through action.')),
    ...matchAll(masked, rules.filterVerbs, at('filter-verb', 'info',
      'Filter verb puts the reader at a distance; show what is seen, heard or felt directly.')),
    ...matchAll(masked, rules.toldEmotions, at('told-emotion', 'warning',
      'Named emotion; show it through action, choice, the body or a concrete detail instead.')),
  ]
}

function emDashFindings(paras: readonly Segment[], totalWords: number, thresholds: ProseLintThresholds): {
  findings: RawFinding[]
  count: number
} {
  const findings: RawFinding[] = []
  let count = 0
  let first: Segment | undefined
  for (const paragraph of paras) {
    const dashes = [...paragraph.text.matchAll(/—|\s--\s|\s–\s/gu)]
    count += dashes.length
    if (dashes.length > 0) first ??= paragraph
    if (dashes.length > thresholds.maxEmDashesPerParagraph) {
      findings.push({
        rule: 'em-dash-cluster', severity: 'info', start: paragraph.start, end: paragraph.end, span: paragraph.text,
        message: `${dashes.length} em-dashes in one paragraph; use commas, full stops or a new sentence for most of them.`,
      })
    }
  }
  const rate = totalWords === 0 ? 0 : count / totalWords * 1000
  if (first !== undefined && count >= 3 && rate > thresholds.maxEmDashesPer1000Words) {
    findings.push({
      rule: 'em-dash-rate', severity: 'warning', start: first.start, end: first.end, span: first.text,
      message: `${rate.toFixed(1)} em-dashes per 1,000 words (limit ${thresholds.maxEmDashesPer1000Words}); cut most of them.`,
    })
  }
  return { findings, count }
}

function rhythmFindings(all: readonly Sentence[], thresholds: ProseLintThresholds): {
  findings: RawFinding[]
  mean: number
  stdev: number
  burstiness: number
} {
  const lengths = all.map(sentence => sentence.words)
  const mean = lengths.length === 0 ? 0 : lengths.reduce((sum, value) => sum + value, 0) / lengths.length
  const stdev = lengths.length === 0 ? 0 : Math.sqrt(lengths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / lengths.length)
  const burstiness = mean === 0 ? 0 : stdev / mean
  const findings: RawFinding[] = []
  const first = all[0]
  if (first !== undefined && all.length >= thresholds.minSentencesForBurstiness && burstiness < thresholds.minBurstiness) {
    findings.push({
      rule: 'sentence-burstiness', severity: 'warning', start: first.start, end: first.end, span: first.text,
      message: `Sentence lengths barely vary (variation ${burstiness.toFixed(2)}, below ${thresholds.minBurstiness}); `
        + 'mix short, punchy sentences with longer ones.',
    })
  }
  let runStart = 0
  const flush = (end: number): void => {
    const run = all.slice(runStart, end)
    const head = run[0]
    if (head !== undefined && run.length >= thresholds.uniformRunLength) {
      findings.push({
        rule: 'uniform-rhythm', severity: 'info', start: head.start, end: head.end, span: head.text,
        message: `${run.length} sentences in a row of nearly the same length; break the rhythm with a short or long one.`,
      })
    }
  }
  for (let index = 1; index <= all.length; index++) {
    const run = all.slice(runStart, index + 1).map(sentence => sentence.words)
    const current = all[index]
    if (current !== undefined && current.words >= 4 && Math.max(...run) <= Math.min(...run) * 1.35) continue
    flush(index)
    runStart = index
  }
  return { findings, mean, stdev, burstiness }
}

function openerCategory(sentence: string, rules: CompiledRuleSet): OpenerCategory | undefined {
  for (const { category, patterns } of rules.openers) {
    if (patterns.some(pattern => sentence.search(pattern) !== -1)) return category
  }
  return undefined
}

function firstSentence(masked: string, rules: CompiledRuleSet): Sentence | undefined {
  const first = paragraphs(masked)[0]
  return first === undefined ? undefined : sentences(first, rules.source.sentenceEnd)[0]
}

const OPENER_LABEL: { readonly [C in OpenerCategory]: string } = {
  weather: 'the weather or the sky',
  waking: 'a character waking up',
  dream: 'a dream',
  mirror: 'a mirror or reflection',
}

function openerFindings(masked: string, rules: CompiledRuleSet, others: readonly ChapterText[]): RawFinding[] {
  const opener = firstSentence(masked, rules)
  if (opener === undefined) return []
  const findings: RawFinding[] = []
  const category = openerCategory(opener.text, rules)
  if (category !== undefined) {
    findings.push({
      rule: 'stock-opener', severity: 'info', start: opener.start, end: opener.end, span: opener.text,
      message: `The chapter opens on ${OPENER_LABEL[category]}; consider opening inside a moment of action or tension.`,
    })
  }
  const lead = words(opener.text).slice(0, 3).join(' ')
  const sameLead: string[] = []
  const sameCategory: string[] = []
  for (const other of others) {
    const theirs = firstSentence(maskMarkdown(other.text), rules)
    if (theirs === undefined) continue
    if (lead !== '' && words(theirs.text).slice(0, 3).join(' ') === lead) sameLead.push(other.name)
    else if (category !== undefined && openerCategory(theirs.text, rules) === category) sameCategory.push(other.name)
  }
  if (sameLead.length > 0) {
    findings.push({
      rule: 'repeated-chapter-opener', severity: 'warning', start: opener.start, end: opener.end, span: opener.text,
      message: `Opens with the same words ("${lead}") as ${sameLead.join(', ')}; vary how chapters begin.`,
    })
  }
  if (sameCategory.length > 0 && category !== undefined) {
    findings.push({
      rule: 'repeated-chapter-opener', severity: 'warning', start: opener.start, end: opener.end, span: opener.text,
      message: `Opens on ${OPENER_LABEL[category]}, like ${sameCategory.join(', ')}; vary how chapters begin.`,
    })
  }
  return findings
}

function paragraphOpenerFindings(paras: readonly Segment[], thresholds: ProseLintThresholds): RawFinding[] {
  const findings: RawFinding[] = []
  const leads = paras.map(paragraph => words(paragraph.text)[0] ?? '')
  let runStart = 0
  for (let index = 1; index <= leads.length; index++) {
    if (index < leads.length && leads[index] !== '' && leads[index] === leads[runStart]) continue
    const head = paras[runStart]
    if (head !== undefined && index - runStart >= thresholds.paragraphOpenerRun) {
      findings.push({
        rule: 'repeated-paragraph-opener', severity: 'info', start: head.start, end: head.end, span: head.text,
        message: `${index - runStart} paragraphs in a row open with "${leads[runStart] ?? ''}"; vary the openings.`,
      })
    }
    runStart = index
  }
  return findings
}

/** Drop lexical findings that overlap a more severe (or, at equal severity, longer) lexical finding. */
function dedupe(findings: readonly RawFinding[]): RawFinding[] {
  const lexical = findings.filter(finding => LEXICAL_RULES.has(finding.rule))
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || (b.end - b.start) - (a.end - a.start))
  const kept: RawFinding[] = []
  for (const finding of lexical) {
    if (!kept.some(other => finding.start < other.end && other.start < finding.end)) kept.push(finding)
  }
  const structural = findings.filter(finding => !LEXICAL_RULES.has(finding.rule))
  const seen = new Set<string>()
  const unique = [...kept, ...structural].filter((finding) => {
    const key = `${finding.rule}:${finding.start}:${finding.end}:${finding.message}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return unique.sort((a, b) => a.start - b.start || SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])
}

function verdict(score: number): ProseVerdict {
  if (score >= 85) return 'clean'
  if (score >= 70) return 'light-edit'
  if (score >= 50) return 'needs-revision'
  return 'heavy-revision'
}

/**
 * Lint one chapter or passage. Markdown headings, front matter, code and comments are ignored; line numbers
 * refer to the input text.
 * @param text - chapter Markdown or plain prose.
 * @param options - language, thresholds and the other chapters to compare openers with.
 * @returns the score, metrics and findings.
 */
export function lintProse(text: string, options: ProseLintOptions): ProseLintReport {
  const { thresholds } = options
  const language = options.language === 'auto' ? detectLanguage(text) : options.language
  const rules = COMPILED[language]
  const masked = maskMarkdown(text)
  const paras = paragraphs(masked)
  const all = paras.flatMap(paragraph => sentences(paragraph, rules.source.sentenceEnd))
  const totalWords = countWords(masked)
  const dashes = emDashFindings(paras, totalWords, thresholds)
  const rhythm = rhythmFindings(all, thresholds)
  const findings = dedupe([
    ...phraseFindings(masked, rules),
    ...dashes.findings,
    ...rhythm.findings,
    ...openerFindings(masked, rules, options.otherChapters ?? []),
    ...paragraphOpenerFindings(paras, thresholds),
  ])
  let weighted = 0
  let flat = 0
  for (const finding of findings) {
    const penalty = TEXT_WIDE_PENALTY[finding.rule]
    if (penalty === undefined) weighted += SEVERITY_WEIGHT[finding.severity]
    else flat += penalty
  }
  const density = weighted / Math.max(totalWords, 300) * 1000
  const score = Math.max(0, Math.min(100, Math.round(100 - flat - density * 0.5)))
  const counts: { [rule: string]: number } = {}
  for (const finding of findings) counts[finding.rule] = (counts[finding.rule] ?? 0) + 1
  const lines = new LineIndex(text)
  const listed: ProseFinding[] = findings.slice(0, thresholds.maxFindings).map(finding => ({
    rule: finding.rule,
    severity: finding.severity,
    ...lines.position(finding.start),
    span: quote(text.slice(finding.start, finding.end)),
    message: finding.message,
  }))
  const metrics: ProseMetrics = {
    words: totalWords,
    sentences: all.length,
    paragraphs: paras.length,
    emDashes: dashes.count,
    emDashesPer1000Words: round(totalWords === 0 ? 0 : dashes.count / totalWords * 1000),
    meanSentenceWords: round(rhythm.mean),
    sentenceWordsStdev: round(rhythm.stdev),
    burstiness: round(rhythm.burstiness),
  }
  return {
    language,
    score,
    verdict: verdict(score),
    metrics,
    counts,
    findings: listed,
    truncated: findings.length > listed.length,
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
