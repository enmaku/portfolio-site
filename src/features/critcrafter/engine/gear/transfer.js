// Moving a rune off an item: onto another of its kind, like for like, or into a runestone (GM Core p. 225; owner rulings #672).
// A transfer costs 10% of the rune's Price and a day, a swap 10% of the dearer one; a rune comes out of a runestone for free.
import { FUNDAMENTAL, RUNESTONE, hostOf, runeHost, runeName, fundamentalName, usageProblem, gradeProblem } from './runes.js'
import { isSpecific } from './items.js'
import { costOf } from './value.js'
import { copperOf } from './money.js'

/** A new runestone's Price (GM Core p. 269). */
const STONE = costOf({ system: { price: { value: { gp: 3 } } } })
const feeOf = (rune) => (rune ? Math.round(costOf(rune.entry) / 10) : 0)

/** The slot a runestone's rune goes in, and its value there. */
function stoneRune(ref) {
  for (const [host, slots] of Object.entries(FUNDAMENTAL)) {
    for (const [slot, ids] of Object.entries(slots)) if (ids.indexOf(ref.id) > 0) return { host, slot, value: ids.indexOf(ref.id) }
  }
  return null
}

/** The rune in one place of an item, as { host, slot, value?, ref, entry, name }, or null when there is none that comes off. */
function runeAt(view, g, slot, index) {
  const stone = g.id === RUNESTONE
  if (stone || slot === 'property') {
    const ref = g.runes?.property?.[stone ? 0 : index]
    const entry = ref?.id && view.book.get(ref.id)
    if (!entry) return null
    const at = stone ? stoneRune(ref) : null
    return { host: at?.host || runeHost(entry), slot: at?.slot || 'property', ...(at ? { value: at.value } : {}), ref, entry, name: runeName(ref) }
  }
  // A specific item's own rune isn't stored: it stays.
  const value = g.runes?.[slot]
  const id = value && FUNDAMENTAL[hostOf(g)]?.[slot]?.[value]
  if (!id) return null
  const entry = view.book.get(id)
  return { host: hostOf(g), slot, value, ref: { id, name: entry.name }, entry, name: runeName(entry) }
}

function problems(g, rune) {
  const usage = rune.slot === 'property' ? usageProblem(g.entry, rune.entry) : ''
  const grade = gradeProblem(g, rune.entry)
  const specific = rune.slot === 'property' && isSpecific(g.entry) ? "Specific magic item: it can't take property runes (GM Core p. 225)" : ''
  return [...(usage ? [{ k: 'usage', text: usage }] : []), ...(specific ? [{ k: 'specific', text: specific }] : []), ...(grade ? [{ k: 'grade', text: grade }] : [])]
}

/**
 * What a `transferRune` action does, or null when that rune can't go there at all.
 * `rune` moves, `back` comes the other way (a swap), `to` is the item of `gearOf` it goes onto, null for a new runestone.
 */
export function transferPlan(view, { uid, slot, index, to = null, swap = null, free = false }) {
  const from = view.gear.find((g) => g.uid === uid)
  const rune = from && runeAt(view, from, slot, index)
  if (!rune) return null
  const stone = from.id === RUNESTONE
  if (to === null) return stone ? null : { from, to: null, rune, back: null, fee: feeOf(rune), cp: free ? 0 : STONE + feeOf(rune), whys: [] }
  const target = view.gear.find((g) => g.uid === to)
  if (!target || to === uid || hostOf(target) !== rune.host) return null
  let back = null
  const whys = []
  if (rune.slot === 'property') {
    if (swap !== null && !stone) back = runeAt(view, target, 'property', swap)
  } else {
    back = runeAt(view, target, rune.slot)
    const has = view.runesOn(to)[rune.slot]
    if (!back && has >= rune.value) whys.push({ k: 'name', text: 'Already has this rune or a better one' })
  }
  const cp = free ? 0 : Math.max(stone ? 0 : feeOf(rune), feeOf(back))
  whys.push(...problems(target, rune), ...(back && !stone ? problems(from, back) : []))
  return { from, to: target, rune, back, fee: feeOf(rune), cp, whys }
}

/** Every item a rune could move to, each with what it costs and every reason it would be refused (`whys`). */
export function runeTargets(view, uid, slot, index, { free = false, swaps = {} } = {}) {
  const money = copperOf(view.character.inventory.money)
  return view.gear.flatMap((g) => {
    if (g.id === RUNESTONE || g.unsupported) return []
    const plan = transferPlan(view, { uid, slot, index, to: g.uid, swap: swaps[g.uid] ?? null, free })
    if (!plan) return []
    const runes = view.runesOn(g.uid)
    // A specific magic item's own fundamental rune is part of it, not stored: say so, so the row doesn't read as empty.
    const own = plan.rune.slot === 'property' ? 0 : runes.own[plan.rune.slot] || 0
    return [{
      uid: g.uid, cp: plan.cp, back: plan.back?.name || null, builtin: own ? fundamentalName(view.book, runes.host, plan.rune.slot, own) : null,
      slots: runes.slots, used: g.runes?.property?.length || 0,
      whys: [...plan.whys, ...(plan.cp > money ? [{ k: 'cost', text: 'Not enough coins', cp: plan.cp }] : [])],
    }]
  })
}
