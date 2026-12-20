/** Issue records shared by the Fountain and comic-script validators. */

/** `error` breaks the format; `warning` is a craft or pacing rule the writer may break on purpose. */
export type IssueSeverity = 'error' | 'warning'

/** One validator finding, anchored to a 1-based source line. */
export interface ScriptIssue {
  severity: IssueSeverity
  /** Stable kebab-case rule id, for example `panel-number` or `unclosed-note`. */
  code: string
  /** 1-based line of the source text the issue points at. */
  line: number
  message: string
}

/** Collects issues in source order. */
export class IssueList {
  /** Issues in the order they were recorded. */
  readonly items: ScriptIssue[] = []

  /**
   * Record an error.
   * @param code - stable rule id.
   * @param line - 1-based source line.
   * @param message - human-readable explanation with the fix.
   */
  error(code: string, line: number, message: string): void {
    this.items.push({ severity: 'error', code, line, message })
  }

  /**
   * Record a warning.
   * @param code - stable rule id.
   * @param line - 1-based source line.
   * @param message - human-readable explanation with the fix.
   */
  warn(code: string, line: number, message: string): void {
    this.items.push({ severity: 'warning', code, line, message })
  }

  /**
   * Order the issues for reporting.
   * @returns the issues ordered by line, errors before warnings on the same line.
   */
  sorted(): ScriptIssue[] {
    return [...this.items].sort((a, b) => a.line - b.line || (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1))
  }
}

/**
 * Count words by whitespace, which works for Latin and Devanagari text alike.
 * @param text - the text to count.
 * @returns the number of whitespace-separated words.
 */
export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/u).length
}

/**
 * Split text into lines, accepting LF and CRLF endings.
 * @param text - the source text.
 * @returns the lines without their terminators.
 */
export function splitLines(text: string): string[] {
  return text.split(/\r?\n/u)
}
