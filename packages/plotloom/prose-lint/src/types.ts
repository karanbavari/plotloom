/**
 * Report and option types of the Plotloom prose lint. Every report type is a type alias over JSON values, so a
 * report is directly a JSON tool result.
 * @module @plotloom/prose-lint/types
 */

/** A language with its own rule set. Hinglish is romanized Hindi mixed with English. */
export type ProseLanguage = 'en' | 'hi' | 'hinglish'

/** Severity of one finding: `error` almost always needs a rewrite, `info` is worth a second look. */
export type LintSeverity = 'error' | 'warning' | 'info'

/** Stable identifier of one lint rule. */
export type ProseRuleId =
  | 'banned-phrase'
  | 'not-x-but-y'
  | 'em-dash-rate'
  | 'em-dash-cluster'
  | 'sentence-burstiness'
  | 'uniform-rhythm'
  | 'stock-opener'
  | 'repeated-chapter-opener'
  | 'repeated-paragraph-opener'
  | 'filter-verb'
  | 'told-emotion'

/** One flagged passage. */
export type ProseFinding = {
  /** Rule that produced the finding. */
  rule: ProseRuleId
  severity: LintSeverity
  /** 1-based line of the span's first character in the linted text. */
  line: number
  /** 1-based UTF-16 column of the span's first character on that line. */
  column: number
  /** The quoted text the finding is about, at most 160 characters. */
  span: string
  /** What is wrong and what to do instead. */
  message: string
}

/** Text measurements the score and the rhythm rules use. */
export type ProseMetrics = {
  words: number
  sentences: number
  paragraphs: number
  emDashes: number
  emDashesPer1000Words: number
  meanSentenceWords: number
  sentenceWordsStdev: number
  /** Coefficient of variation of sentence lengths in words; human fiction usually sits well above 0.4. */
  burstiness: number
}

/** Overall verdict derived from the score. */
export type ProseVerdict = 'clean' | 'light-edit' | 'needs-revision' | 'heavy-revision'

/** Complete result of one lint run. */
export type ProseLintReport = {
  language: ProseLanguage
  /** 0-100; higher is cleaner. Weighted findings per 1,000 words lower it. */
  score: number
  verdict: ProseVerdict
  metrics: ProseMetrics
  /** Number of findings per rule, counted before the findings list is capped. */
  counts: { [rule: string]: number }
  /** Findings in text order, capped at the configured maximum. */
  findings: ProseFinding[]
  /** True when the findings list was capped. */
  truncated: boolean
}

/** Deployment thresholds of the rhythm, punctuation and scoring rules. */
export type ProseLintThresholds = {
  /** Above this many em-dashes per 1,000 words the text gets an `em-dash-rate` warning. */
  maxEmDashesPer1000Words: number
  /** A paragraph with more em-dashes than this gets an `em-dash-cluster` finding. */
  maxEmDashesPerParagraph: number
  /** Below this sentence-length coefficient of variation the text gets a `sentence-burstiness` warning. */
  minBurstiness: number
  /** The burstiness rule runs only on texts with at least this many sentences. */
  minSentencesForBurstiness: number
  /** This many consecutive sentences of near-equal length make a `uniform-rhythm` finding. */
  uniformRunLength: number
  /** This many consecutive paragraphs opening with the same word make a `repeated-paragraph-opener` finding. */
  paragraphOpenerRun: number
  /** Most findings returned in one report. */
  maxFindings: number
}

/** Another chapter of the same manuscript, compared for repeated openers. */
export type ChapterText = {
  /** Display name of the chapter, such as its file path. */
  name: string
  text: string
}

/** Inputs of one lint run besides the text. */
export type ProseLintOptions = {
  /** Rule set to use; `auto` detects it from the script and common Hinglish words. */
  language: ProseLanguage | 'auto'
  thresholds: ProseLintThresholds
  /** Other chapters of the manuscript; their first sentences are compared with this text's. */
  otherChapters?: readonly ChapterText[]
}
