// #675: Free Archetype, Ancestry Paragon, Proficiency without level and the two Bulk house rules.
// A rule's extra slots sit together at the end of their level under the rule's name, tinted in its colour in the planner and
// on the Feats tab. Turning a rule off makes its filled picks dormant (greyed, not counted, not nagged); turning it back on
// restores them. Slot schedules (#674): Free Archetype at every even level (GM Core p. 84), Ancestry Paragon at 1 and every
// odd level (Gamemastery Guide p. 192, legacy, OGL), which adds 1, 3, 7, 11, 15, 19 to the normal 1, 5, 9, 13, 17.
import { reactive } from 'vue'
import { state, commit } from '../store/index.js'

// untrained: the modifier an untrained proficiency gets without level (0 or -2). toast: what a toggle changed (RuleToast).
export const vs = reactive({ untrained: -2, toast: null })

export const RULES = {
  freeArchetype: { name: 'Free Archetype', short: 'Free Archetype', icon: 'alt_route', color: '#b39ddb', cat: 'free-archetype', sibling: 'class-feat', siblingLabel: 'class feat',
    levels: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], id: (L) => 'fa' + L },
  ancestryParagon: { name: 'Ancestry Paragon', short: 'Ancestry Paragon', icon: 'family_restroom', color: '#80cbc4', cat: 'ancestry-paragon', sibling: 'ancestry-feat', siblingLabel: 'ancestry feat',
    levels: [1, 3, 7, 11, 15, 19], id: (L) => 'ap' + L },
}
export const ruleOfSlot = (s) => (s?.id?.match(/^fa\d+$/) ? 'freeArchetype' : s?.id?.match(/^ap\d+$/) ? 'ancestryParagon' : null)
// The rule a row belongs to (its own, or that of the slot that granted it), and its background tint.
export function rowRule(s) {
  if (!s) return null
  return ruleOfSlot(s) || (s.grantedBy ? rowRule(state.slots.find((x) => x.id === s.grantedBy)) : null)
}
export function rowTint(s, dormant) {
  const k = rowRule(s)
  return k ? { background: RULES[k].color + (dormant ? '33' : '47') } : null
}

export const slotLabel = (key) => (key === 'freeArchetype' ? 'Archetype feat' : 'Ancestry feat')

const byId = (id) => state.slots.find((s) => s.id === id)
// Dormant: the rule is off and the slot still holds a pick; also anything a dormant pick grants.
export function isDormant(s) {
  if (!s) return false
  if (s.offBy) return true
  return s.grantedBy ? isDormant(byId(s.grantedBy)) : false
}

// Filled in by build.js, which imports this file.
export const ops = { sync: null, statsNow: null, statDeltas: null }

// Delete dormant picks (one row, or a level's whole group) and everything they granted. A rule that is off
// keeps a slot only while it holds a pick, so the slots, and the group header with them, go once they are empty.
export function deleteDormant(rows) {
  const all = new Set()
  const walk = (s) => { if (!s || all.has(s)) return; all.add(s); for (const x of state.slots) if (x.grantedBy === s.id) walk(x) }
  rows.forEach(walk)
  const named = [...all].filter((s) => s.value).map((s) => ({ value: s.value, level: s.level }))
  if (!named.length) return
  commit(named.length === 1 ? `Delete ${named[0].value} (dormant, L${named[0].level})` : `Delete ${named.length} dormant picks`)
  for (const s of all) { s.value = null; s.ack = null }
  ops.sync()
  state.slots = state.slots.filter((s) => !(s.orphan && !s.value && all.has(s)))
  vs.toast = { message: named.length === 1 ? `Deleted ${named[0].value}` : `Deleted ${named.length} dormant picks`, caption: named.length > 1 ? named.map((s) => s.value).join(', ') : '', at: Date.now() }
}
// Turn a rule on or off. One undo step.
export function setRule(key, on) {
  if (key === 'pwl') {
    const before = ops.statsNow()
    commit(`Proficiency without level ${on ? 'on' : 'off'}`)
    state.variants.pwl = on
    const d = ops.statDeltas(before)
    vs.toast = { message: `Proficiency without level ${on ? 'on' : 'off'}`, caption: d.slice(0, 5).map((x) => `${x.label} ${x.from} → ${x.to}`).join(' · ') + (d.length > 5 ? ` · ${d.length - 5} more` : ''), at: Date.now() }
    return
  }
  // #673 (owner): two Bulk house rules. No slots, so just the flag, one undo step, and a toast saying what changed.
  const BULK = { weightlessCoins: ['Weightless coins', 'Coins count no Bulk', 'Coins count again: 1,000 make 1 Bulk'], noBulk: ['No bulk tracking', "Bulk isn't tracked: no encumbrance, no maximum", 'Bulk is tracked again'] }
  if (BULK[key]) {
    const [name, onText, offText] = BULK[key]
    commit(`${name} ${on ? 'on' : 'off'}`)
    state.variants[key] = on
    // Weightless coins means nothing without Bulk: No bulk tracking turns it off (same undo step), and Settings disables it.
    const coinsOff = key === 'noBulk' && on && state.variants.weightlessCoins
    if (coinsOff) state.variants.weightlessCoins = false
    vs.toast = { message: `${name} ${on ? 'on' : 'off'}`, caption: (on ? onText : offText) + (coinsOff ? ' · Weightless coins off' : ''), at: Date.now() }
    return
  }
  const r = RULES[key]
  const beforeIds = new Set(state.slots.map((s) => s.id))
  commit(`${r.name} ${on ? 'on' : 'off'}`)
  state.variants[key] = on
  if (on) for (const s of state.slots) if (ruleOfSlot(s) === key) { s.offBy = null; s.ack = null }
  ops.sync()
  const added = state.slots.filter((s) => !beforeIds.has(s.id) && ruleOfSlot(s) === key)
  const now = added.filter((s) => s.level <= state.level)
  const kept = state.slots.filter((s) => ruleOfSlot(s) === key && s.value)
  const caption = on
    ? [now.length ? `${now.length} new slot${now.length > 1 ? 's' : ''} to fill (level ${now.map((s) => s.level).join(', ')})` : '', added.length - now.length ? `${added.length - now.length} planned` : '', kept.length ? `${kept.length} kept pick${kept.length > 1 ? 's' : ''} back in use` : ''].filter(Boolean).join(' · ')
    : kept.length ? `${kept.length} pick${kept.length > 1 ? 's' : ''} dormant until you turn it back on` : 'Its empty slots are gone'
  vs.toast = { message: `${r.name} ${on ? 'on' : 'off'}`, caption, at: Date.now() }
}

// Proficiency without Level: the Breakdown lines that replace the level term. `rank` is the proficiency bonus (0 untrained).
export function levelLines(L, rank) {
  if (!state.variants.pwl) return [{ label: 'Level', v: rank ? L : 0 }]
  const out = []
  if (rank) {
    out.push({ label: `Level ${L}`, v: L, struck: true, note: 'not added: Proficiency without level' })
  } else if (vs.untrained) out.push({ label: 'Untrained (Proficiency without level)', v: vs.untrained })
  return out
}
