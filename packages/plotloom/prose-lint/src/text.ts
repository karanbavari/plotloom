/**
 * Markdown masking and prose segmentation. Masking replaces non-prose characters with spaces, so every offset
 * into the masked text is also an offset into the original text.
 * @module @plotloom/prose-lint/text
 */

/** A span of the masked text. */
export type Segment = {
  start: number
  end: number
  text: string
}

/** A sentence and its word count. */
export type Sentence = Segment & { words: number }

/**
 * Blank out Markdown that is not prose: YAML front matter, headings, fenced code, HTML comments, horizontal
 * rules and emphasis markers. Newlines are kept, and the result has the input's length.
 * @param text - chapter Markdown or plain prose.
 * @returns the masked text.
 */
export function maskMarkdown(text: string): string {
  const blank = (match: string): string => match.replaceAll(/[^\n]/gu, ' ')
  return text
    .replace(/^---\n[\s\S]*?\n---(?=\n|$)/u, blank)
    .replaceAll(/^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)[^\n]*$/gmu, blank)
    .replaceAll(/<!--[\s\S]*?-->/gu, blank)
    .replaceAll(/^#{1,6}[ \t][^\n]*$/gmu, blank)
    .replaceAll(/^(?:[*_-][ \t]*){3,}$/gmu, blank)
    .replaceAll(/^>[ \t]?/gmu, blank)
    .replaceAll(/[*_]{1,3}(?=\S)|(?<=\S)[*_]{1,3}/gu, blank)
}

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu

/**
 * Count words: runs of letters, combining marks and digits, joined by apostrophes or hyphens.
 * @param text - any text.
 * @returns the number of words.
 */
export function countWords(text: string): number {
  return text.match(WORD)?.length ?? 0
}

/**
 * The words of a text, lowercased.
 * @param text - any text.
 * @returns the words in order.
 */
export function words(text: string): string[] {
  return (text.match(WORD) ?? []).map(word => word.toLowerCase())
}

/**
 * Split masked text into paragraphs at blank lines.
 * @param masked - output of {@link maskMarkdown}.
 * @returns non-empty paragraphs in order.
 */
export function paragraphs(masked: string): Segment[] {
  const result: Segment[] = []
  for (const match of masked.matchAll(/[^\n]*\S[^\n]*(?:\n[^\n]*\S[^\n]*)*/gu)) {
    const raw = match[0]
    const lead = raw.length - raw.trimStart().length
    const text = raw.trim()
    const start = match.index + lead
    result.push({ start, end: start + text.length, text })
  }
  return result
}

const ABBREVIATION = /(?:^|\s)(?:mr|mrs|ms|mx|dr|st|prof|sgt|lt|capt|det|col|gen|rev|jr|sr|vs|etc|e\.g|i\.e|a\.m|p\.m)\.$/iu

/**
 * Split one paragraph into sentences. A sentence ends at one of `enders` plus any closing quotes or brackets;
 * common English abbreviations do not end a sentence.
 * @param paragraph - one paragraph from {@link paragraphs}.
 * @param enders - characters that end a sentence in this language.
 * @returns sentences with at least one word.
 */
export function sentences(paragraph: Segment, enders: string): Sentence[] {
  const escaped = enders.replaceAll(/[\\\]^-]/gu, '\\$&')
  const pattern = new RegExp(`[^${escaped}]+(?:[${escaped}]+["'”’)\\]]*|$)`, 'gu')
  const result: Sentence[] = []
  let pending: Segment | undefined
  for (const match of paragraph.text.matchAll(pattern)) {
    const start = paragraph.start + match.index
    const piece: Segment = pending === undefined
      ? { start, end: start + match[0].length, text: match[0] }
      : { start: pending.start, end: start + match[0].length, text: pending.text + match[0] }
    if (ABBREVIATION.test(piece.text.trimEnd())) {
      pending = piece
      continue
    }
    pending = undefined
    pushSentence(result, piece)
  }
  if (pending !== undefined) pushSentence(result, pending)
  return result
}

function pushSentence(result: Sentence[], piece: Segment): void {
  const lead = piece.text.length - piece.text.trimStart().length
  const text = piece.text.trim()
  const count = countWords(text)
  if (count > 0) result.push({ start: piece.start + lead, end: piece.start + lead + text.length, text, words: count })
}

/** Maps string offsets to 1-based lines and columns. */
export class LineIndex {
  private readonly starts: number[] = [0]

  /** @param text - the text offsets refer to. */
  constructor(text: string) {
    for (let index = text.indexOf('\n'); index !== -1; index = text.indexOf('\n', index + 1)) this.starts.push(index + 1)
  }

  /**
   * The line and column of one offset.
   * @param offset - UTF-16 offset into the text.
   * @returns the 1-based line and 1-based UTF-16 column.
   */
  position(offset: number): { line: number; column: number } {
    let low = 0
    let high = this.starts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if ((this.starts[mid] ?? 0) <= offset) low = mid
      else high = mid - 1
    }
    return { line: low + 1, column: offset - (this.starts[low] ?? 0) + 1 }
  }
}

/**
 * Shorten a quoted span to at most `max` characters, collapsing whitespace.
 * @param text - the quoted text.
 * @param max - the largest result length.
 * @returns the quote, ending in an ellipsis when shortened.
 */
export function quote(text: string, max = 160): string {
  const flat = text.replaceAll(/\s+/gu, ' ').trim()
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`
}
