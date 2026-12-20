/** The page's entry filter: a case-insensitive substring match on name, aliases and slug. */
import type { BibleEntry } from '@plotloom/story-bible/types'

/**
 * Whether an entry passes the list filter.
 * @param entry - bible entry.
 * @param filter - text typed into the filter; blank passes every entry.
 * @returns true when the name, an alias or the slug contains the filter text.
 */
export function matchesFilter(entry: BibleEntry, filter: string): boolean {
  const query = filter.normalize('NFC').trim().toLocaleLowerCase()
  if (query.length === 0) return true
  return [entry.name, entry.slug, ...entry.aliases].some(term => term.normalize('NFC').toLocaleLowerCase().includes(query))
}
