// The oracle's curse (Player Core 2, "Oracular Curse"): what the Cursebound condition does is in the curse the character has.
// Its numbers are the curse entry's own rule elements, which the actor answers with `cursebound`; here are how far the
// condition goes and the conditions the curse brings along.
import { test, Options } from '../rules/predicate.js'

export const isCurse = (entry) => entry.id.startsWith('classFeature:curse-of-')

/** The value of the applied condition, 0 without. */
export const curseboundOf = (character) => character.table.conditions?.self?.find((c) => c.id === 'cursebound')?.value || 0

/** The roll options a value answers to. */
export function curseOptions(value) {
  return new Options(value ? ['self:condition:cursebound', `self:condition:cursebound:${value}`] : [], (t) => (t === 'self:condition:cursebound' ? value : null), ['self:condition:cursebound'])
}

/** The most Cursebound can be, or 0 for a character with no oracular curse: 2, and 3 and 4 with Major and Extreme Curse. */
export function curseboundMax(inPlay) {
  if (!inPlay.some((e) => isCurse(e.entry))) return 0
  const has = (id) => inPlay.some((e) => e.entry.id === id)
  return has('classFeature:extreme-curse') ? 4 : has('classFeature:major-curse') ? 3 : 2
}

/** The conditions a curse brings at a value: [{ id, value?, detail? }]. */
export function curseBrings(inPlay, value) {
  const options = curseOptions(value)
  return inPlay.filter((e) => isCurse(e.entry)).flatMap((e) => e.entry.system.rules || [])
    .filter((r) => r.key === 'GrantItem' && r.uuid?.startsWith('condition:') && test(r.predicate, options) === true)
    .map((r) => {
      const id = r.uuid.slice(10)
      const of = (property) => r.alterations?.find((a) => a.property === property)?.value
      const damage = of('persistent-damage')
      if (damage) return { id: 'persistent', detail: `${damage.formula} ${damage.damageType}` }
      return { id, value: of('badge-value') ? value : 1 }
    })
}

/** The applied list with what the curse makes of its Cursebound entry. */
export function withCurse(applied, inPlay) {
  return applied.map((c) => (c.id === 'cursebound' ? { ...c, brings: curseBrings(inPlay, c.value) } : c))
}
