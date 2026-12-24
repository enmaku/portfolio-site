// PROTOTYPE, THROWAWAY (#675): how Free Archetype, Ancestry Paragon and Proficiency without Level show in the planner, the
// level-up flow and the sheet. Three takes on ?var=A|B|C:
//   A  rows in place: each extra slot sits next to its sibling slot; turning a rule off keeps filled picks (they still
//      count) and flags them in Needs attention, with repairs (move to an empty slot, turn the rule back on, remove).
//   B  variant group: each level's extra slots sit together at the end of the level under the rule's name; turning a
//      rule off makes filled picks dormant (greyed, not counted, not nagged); turning it back on restores them.
//   C  nested: an extra slot is indented under its sibling slot; turning a rule off opens a dialog that asks what to do
//      with each filled pick (move, keep flagged, remove), applied as one undo step.
//   D  B plus colour: the same group header (rule name and icon), and every row a rule affects (its slots and what they
//      grant) has a background tint in the rule's colour, in the planner and on the Feats tab. Dormant as in B.
// Proficiency without Level is live in all three; its Breakdown line differs per take (A drops the Level line, B strikes
// it through, C shows it at 0). Slot schedules follow the variant rules research (#674): Free Archetype at every even
// level (GM Core p. 84), Ancestry Paragon at 1 and every odd level (Gamemastery Guide p. 192, legacy, OGL), which adds
// 1, 3, 7, 11, 15, 19 to the normal 1, 5, 9, 13, 17. Toy engine and data otherwise.
import { reactive } from 'vue'
import { state, commit } from '../editor-prototype/store.js'

export const vs = reactive({ variant: 'D', offDialog: null, untrained: -2, toast: null })

export const RULES = {
  freeArchetype: { name: 'Free Archetype', short: 'Free Archetype', icon: 'alt_route', color: '#b39ddb', cat: 'free-archetype', sibling: 'class-feat', siblingLabel: 'class feat',
    levels: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], id: (L) => 'fa' + L },
  ancestryParagon: { name: 'Ancestry Paragon', short: 'Ancestry Paragon', icon: 'family_restroom', color: '#80cbc4', cat: 'ancestry-paragon', sibling: 'ancestry-feat', siblingLabel: 'ancestry feat',
    levels: [1, 3, 7, 11, 15, 19], id: (L) => 'ap' + L },
}
export const ruleOfSlot = (s) => (s?.id?.match(/^fa\d+$/) ? 'freeArchetype' : s?.id?.match(/^ap\d+$/) ? 'ancestryParagon' : null)
// Takes B and D keep picks dormant when their rule is off and group the extra slots at the end of the level.
export const dormantTake = () => ['B', 'D'].includes(vs.variant)
// Take D: the rule a row belongs to (its own, or that of the slot that granted it), and its background tint.
export function rowRule(s) {
  if (!s) return null
  return ruleOfSlot(s) || (s.grantedBy ? rowRule(state.slots.find((x) => x.id === s.grantedBy)) : null)
}
export function rowTint(s, dormant) {
  const k = vs.variant === 'D' && rowRule(s)
  return k ? { background: RULES[k].color + (dormant ? '33' : '47') } : null
}
export const ruleOfCat = (cat) => Object.keys(RULES).find((k) => RULES[k].cat === cat) || null

// The label a variant slot gets in each take.
export function slotLabel(key) {
  const r = RULES[key]
  if (dormantTake()) return key === 'freeArchetype' ? 'Archetype feat' : 'Ancestry feat'
  if (vs.variant === 'C') return r.name
  return key === 'freeArchetype' ? 'Free Archetype feat' : 'Ancestry feat (Ancestry Paragon)'
}

const byId = (id) => state.slots.find((s) => s.id === id)
// Dormant (take B): the rule is off and the slot still holds a pick; also anything a dormant pick grants.
export function isDormant(s) {
  if (!dormantTake() || !s) return false
  if (s.offBy) return true
  return s.grantedBy ? isDormant(byId(s.grantedBy)) : false
}

// Empty non-variant slots a variant pick could move to: same kind as the rule's sibling, at or after the feat's level.
export function moveTargets(s, featLvl = 1) {
  const key = ruleOfSlot(s)
  if (!key) return []
  const cat = RULES[key].sibling
  return state.slots.filter((x) => x.kind === 'feat' && x.cat === cat && !x.value && !ruleOfSlot(x) && !x.grantedBy && x.level >= Math.max(featLvl, 1))
    .sort((a, b) => Math.abs(a.level - s.level) - Math.abs(b.level - s.level) || a.level - b.level)
}
export const targetLabel = (t) => `${t.label} (L${t.level}${t.level > state.level ? ', planned' : ''})`

// Hooks the level-up prototype fills in (avoids an import cycle with build.js).
export const ops = { sync: null, statsNow: null, statDeltas: null }

export function moveTo(s, t) {
  commit(`Move ${s.value} to ${targetLabel(t)}`)
  t.value = s.value; t.imported = false; t.ack = null
  s.value = null; s.ack = null
  ops.sync()
}
// Takes B and D: delete dormant picks (one row, or a level's whole group) and everything they granted. A rule that is off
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
export function removePick(s) {
  commit(`Remove ${s.value} (${s.label}, L${s.level})`)
  s.value = null; s.ack = null
  ops.sync()
}

// Turn a rule on or off. One undo step. Take C asks first when turning off would affect filled picks.
export function setRule(key, on, { fromDialog = false } = {}) {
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
  const filled = state.slots.filter((s) => ruleOfSlot(s) === key && s.value)
  if (!on && vs.variant === 'C' && filled.length && !fromDialog) {
    const used = new Set()
    vs.offDialog = { key, rows: filled.map((s) => { const t = moveTargets(s).find((x) => !used.has(x.id)); if (t) used.add(t.id); return { id: s.id, action: t ? 'move:' + t.id : 'keep' } }) }
    return
  }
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
    : kept.length ? (dormantTake() ? `${kept.length} pick${kept.length > 1 ? 's' : ''} dormant until you turn it back on` : `${kept.length} pick${kept.length > 1 ? 's' : ''} kept and flagged`) : 'Its empty slots are gone'
  vs.toast = { message: `${r.name} ${on ? 'on' : 'off'}`, caption, at: Date.now(), attention: !on && !dormantTake() && kept.length > 0 }
}

// Take C: apply the dialog's per-pick choices, then turn the rule off, all as one undo step.
export function applyOffDialog() {
  const d = vs.offDialog
  commit(`${RULES[d.key].name} off`)
  state.batching = true
  for (const row of d.rows) {
    const s = byId(row.id)
    if (row.action.startsWith('move:')) { const t = byId(row.action.slice(5)); if (t && !t.value) { t.value = s.value; t.imported = false; s.value = null } }
    else if (row.action === 'remove') s.value = null
  }
  state.variants[d.key] = false
  ops.sync()
  state.batching = false; state.batchLabels = []
  const kept = d.rows.filter((r) => r.action === 'keep').length
  const moved = d.rows.filter((r) => r.action.startsWith('move:')).length
  const removed = d.rows.filter((r) => r.action === 'remove').length
  vs.toast = { message: `${RULES[d.key].name} off`, caption: [moved ? `${moved} moved` : '', kept ? `${kept} kept and flagged` : '', removed ? `${removed} removed` : ''].filter(Boolean).join(' · ') || 'Its empty slots are gone', at: Date.now(), attention: kept > 0 }
  vs.offDialog = null
}

// Proficiency without Level: the Breakdown lines that replace the level term. `rank` is the proficiency bonus (0 untrained).
export function levelLines(L, rank) {
  if (!state.variants.pwl) return [{ label: 'Level', v: rank ? L : 0 }]
  const out = []
  if (rank) {
    if (dormantTake()) out.push({ label: `Level ${L}`, v: L, struck: true, note: 'not added: Proficiency without level' })
    else if (vs.variant === 'C') out.push({ label: 'Level (not added: Proficiency without level)', v: 0 })
  } else if (vs.untrained) out.push({ label: 'Untrained (Proficiency without level)', v: vs.untrained })
  return out
}
