/**
 * Name and alias matching over bible entries, for `bible_get`, `bible_search` and the page filter.
 * Matching ignores case and Unicode composition, and treats letters, combining marks and digits of
 * any script (Devanagari included) as word characters.
 * @module @plotloom/story-bible/search
 */

import type { BibleEntry, BibleKind, BibleSearchHit } from './types.ts'

const MATCH_RANK = { exact: 0, mention: 1, partial: 2 } as const
const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u

function fold(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase().replace(/\s+/g, ' ').trim()
}

function termsOf(entry: BibleEntry): string[] {
  return [...new Set([entry.name, ...entry.aliases, entry.slug].filter(term => term.trim().length > 0))]
}

/**
 * Whether `term` occurs in `text` as whole words.
 * @param text - folded text to search in.
 * @param term - folded term.
 * @returns true when an occurrence is not flanked by word characters.
 */
function mentions(text: string, term: string): boolean {
  let from = 0
  for (;;) {
    const at = text.indexOf(term, from)
    if (at < 0) return false
    const before = at === 0 ? '' : text.slice(at - 1, at)
    const after = text.slice(at + term.length, at + term.length + 1)
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true
    from = at + 1
  }
}

/**
 * Find entries whose name or alias equals the query, is mentioned in it, or contains it.
 * A query can be one name (`Meeru`) or a passage (`Meeru walks into the haveli`), which then
 * returns every entry the passage mentions.
 * @param entries - entries to search.
 * @param query - name, alias or passage.
 * @param kind - restrict to one kind, or undefined for all kinds.
 * @returns one hit per entry, exact matches first, then mentions, then partial matches; longer matched terms first within a group.
 */
export function searchBible(entries: readonly BibleEntry[], query: string, kind?: BibleKind): BibleSearchHit[] {
  const folded = fold(query)
  if (folded.length === 0) return []
  const hits: { hit: BibleSearchHit; length: number }[] = []
  for (const entry of entries) {
    if (kind !== undefined && entry.kind !== kind) continue
    let best: { match: BibleSearchHit['match']; term: string } | undefined
    for (const term of termsOf(entry)) {
      const candidate = fold(term)
      const match = candidate === folded ? 'exact'
        : candidate.length >= 2 && mentions(folded, candidate) ? 'mention'
          : folded.length >= 2 && candidate.includes(folded) ? 'partial'
            : undefined
      if (match === undefined) continue
      if (best === undefined || MATCH_RANK[match] < MATCH_RANK[best.match]
        || (MATCH_RANK[match] === MATCH_RANK[best.match] && term.length > best.term.length)) {
        best = { match, term }
      }
    }
    if (best === undefined) continue
    hits.push({
      hit: { kind: entry.kind, slug: entry.slug, name: entry.name, aliases: entry.aliases, matched: best.term, match: best.match },
      length: best.term.length,
    })
  }
  hits.sort((a, b) => MATCH_RANK[a.hit.match] - MATCH_RANK[b.hit.match] || b.length - a.length || a.hit.name.localeCompare(b.hit.name))
  return hits.map(item => item.hit)
}

/**
 * Resolve one entry from a slug, name or alias.
 * @param entries - entries to search.
 * @param key - slug, name or alias.
 * @param kind - restrict to one kind, or undefined for all kinds.
 * @returns the entry whose slug matches, else the only entry whose name or alias matches exactly; undefined when none or several match.
 */
export function resolveEntry(entries: readonly BibleEntry[], key: string, kind?: BibleKind): BibleEntry | undefined {
  const pool = kind === undefined ? entries : entries.filter(entry => entry.kind === kind)
  const bySlug = pool.filter(entry => entry.slug === key.trim())
  if (bySlug.length === 1) return bySlug[0]
  const folded = fold(key)
  const exact = pool.filter(entry => termsOf(entry).some(term => fold(term) === folded))
  return exact.length === 1 ? exact[0] : undefined
}
