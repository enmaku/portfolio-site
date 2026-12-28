// What an entry says, as the character's alterations leave it, and the activities the character has.
import { plainText } from './plainText.js'

const COST = { reaction: 'Reaction', free: 'Free action' }
const costOf = (s) => COST[s.actionType?.value] ?? (s.actionType?.value === 'action' ? ((n) => `${n} action${n > 1 ? 's' : ''}`)(s.actions?.value || 1) : null)
const FROM = { classFeature: 'Class', feat: 'Feat', ancestryFeature: 'Ancestry', heritage: 'Heritage', action: 'Action' }

const textOf = (entry) => [plainText(entry), ...(entry.added || []).map((a) => `${a.from}: ${plainText({ description: a.text })}`)].join('\n')
const read = (entry) => ({ name: entry.name, traits: entry.system.traits?.value || [], cost: costOf(entry.system), text: textOf(entry) })

/** `ref` is an entry id, or { category, name } where only the name is at hand. Null if the rules don't have it. */
export function rulesText(view, ref) {
  const id = typeof ref === 'string' ? ref : view.book.list(ref.category).find((e) => e.name === ref.name)?.id
  const entry = id && view.entry(id)
  return entry ? read(entry) : null
}

/** Every action, reaction and free action among the character's entries, by name. */
export function activities(view) {
  const seen = new Map()
  for (const { entry, from } of view.sheet.entries) {
    if (!costOf(entry.system) || seen.has(entry.id)) continue
    seen.set(entry.id, { id: entry.id, ...read(entry), from: from ?? FROM[entry.category] })
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
}
