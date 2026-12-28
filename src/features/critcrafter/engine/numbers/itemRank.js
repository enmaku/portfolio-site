// The proficiency rank with one weapon or armor: that of its category, or a better one a class or feat gives for it.
import { test } from '../rules/predicate.js'
import { favoredOptions } from '../deities.js'

const MOST = { trained: 1, expert: 2, master: 3, legendary: 4 }

/** @returns {{ rank: number, from: string | null }} `from`: what gave that rank */
export function itemRank(actor, book, entry) {
  const kind = entry.foundry.type === 'armor' ? 'defenses' : 'attacks'
  const ranks = actor.data.system.proficiencies[kind]
  const of = (slug) => ({ rank: ranks[slug]?.rank || 0, from: actor.rankFrom[`system.proficiencies.${kind}.${slug}.rank`] || null })
  const options = actor.options.with([...book.itemOptions(entry).set, ...favoredOptions(actor, entry), ...(entry.innovation ? [`item:id:${entry.innovation}`, `item:id:${entry.id.split(':')[1]}`] : [])])
  let best = of(entry.system.category)
  for (const [slug, p] of Object.entries(ranks)) {
    // "weapon-base-dagger" and "weapon-group-bomb" say what they are by their names.
    const named = slug.match(/^weapon-(base|group)-(.+)$/)
    const definition = p.definition || (named && [`item:${named[1]}:${named[2]}`])
    if (!definition || test(definition, options) !== true) continue
    const mine = p.sameAs ? of(p.sameAs) : of(slug)
    const rank = Math.min(mine.rank, MOST[p.maxRank] ?? 4)
    if (rank > best.rank) best = { ...mine, rank }
  }
  return best
}
