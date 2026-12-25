// The proficiency rank with one weapon or armor: that of its category, or a better one a class or feat gives for it.
import { test } from '../rules/predicate.js'

const MOST = { trained: 1, expert: 2, master: 3, legendary: 4 }

/** @returns {{ rank: number, from: string | null }} `from`: what gave that rank */
export function itemRank(actor, book, entry) {
  const kind = entry.foundry.type === 'armor' ? 'defenses' : 'attacks'
  const ranks = actor.data.system.proficiencies[kind]
  const of = (slug) => ({ rank: ranks[slug]?.rank || 0, from: actor.rankFrom[`system.proficiencies.${kind}.${slug}.rank`] || null })
  const options = actor.options.with(book.itemOptions(entry).set)
  let best = of(entry.system.category)
  for (const [slug, p] of Object.entries(ranks)) {
    if (!p.definition || test(p.definition, options) !== true) continue
    const mine = p.sameAs ? of(p.sameAs) : of(slug)
    const rank = Math.min(mine.rank, MOST[p.maxRank] ?? 4)
    if (rank > best.rank) best = { ...mine, rank }
  }
  return best
}
