// #675: Free Archetype, Ancestry Paragon, Proficiency without level and the two Bulk house rules, as the screens show them.
// A rule's extra slots sit together at the end of their level under the rule's name, tinted in its colour in the planner and
// on the Feats tab. Turning a rule off makes its filled picks dormant (greyed, not counted, not nagged); turning it back on
// restores them. The slots, their levels and what counts are the engine's (engine/build/sources/variants.js).
import { computed, reactive } from 'vue'
import { state, engine, slotById, setVariant, removePicks, VARIANT_CAT, view } from '../store/index.js'
import { APEX_SLOT, SKILL_POTENCY } from '../../engine/abp.js'

// toast: what a toggle changed (RuleToast).
export const vs = reactive({ toast: null })
/** The modifier an untrained proficiency gets without level: 0 or -2. */
export const untrained = computed({ get: () => view.value?.character.variants.untrainedPenalty ?? -2, set: (v) => setVariant('untrainedPenalty', v, 'Untrained without level') })

export const RULES = {
  freeArchetype: { name: 'Free Archetype', short: 'Free Archetype', icon: 'alt_route', color: '#b39ddb', cat: VARIANT_CAT.freeArchetype, sibling: 'class-feat', siblingLabel: 'class feat' },
  ancestryParagon: { name: 'Ancestry Paragon', short: 'Ancestry Paragon', icon: 'family_restroom', color: '#80cbc4', cat: VARIANT_CAT.ancestryParagon, sibling: 'ancestry-feat', siblingLabel: 'ancestry feat' },
}
export const ruleOfSlot = (s) => s?.variant || null
// The rule a row belongs to (its own, or that of the slot that granted it), and its background tint.
export function rowRule(s) {
  if (!s) return null
  return ruleOfSlot(s) || (s.grantedBy ? rowRule(slotById(s.grantedBy)) : null)
}
// #808: the tint is light enough to mark the row yet dark enough for 4.5:1 text on it (#b39ddb at 28% read 3.7:1).
export function rowTint(s, dormant) {
  const k = rowRule(s)
  return k ? { background: RULES[k].color + (dormant ? '1f' : '24') } : null
}
export const isDormant = (s) => s?.status === 'dormant'

// Automatic bonus progression keeps its picks in the character while off, with no slots in the plan (#985).
const ABP_SLOTS = new Set([APEX_SLOT, ...SKILL_POTENCY.map((s) => s.id)])
const isAbpSlot = (s) => ABP_SLOTS.has(s.id)
// #984: a rule's count is its own slots and the ones they grant, as the Feats tab's Dormant list counts them.
const rulePicks = (key) => state.slots.filter((s) => s.kind === 'feat' && s.value && s.level <= state.level && rowRule(s) === key)
/** Picks a rule keeps while it is off. */
export const keptPicks = (key) => (key === 'abp'
  ? Object.entries(view.value?.character.slots || {}).filter(([id, s]) => ABP_SLOTS.has(id) && s.value).length
  : rulePicks(key).filter(isDormant).length)

// Delete dormant picks (one row, or a level's whole group) and everything they granted.
export function deleteDormant(rows) {
  const named = rows.filter((s) => s.value)
  if (!named.length) return
  removePicks(named)
  vs.toast = { message: named.length === 1 ? `Deleted ${named[0].value}` : `Deleted ${named.length} dormant picks`, caption: named.length > 1 ? named.map((s) => s.value).join(', ') : '', at: Date.now() }
}

const WATCH = ['hp', 'ac', 'save:fortitude', 'save:reflex', 'save:will', 'perception', 'spell-dc:class:wizard', 'class-dc']
const numbers = () => WATCH.map((k) => engine.value.byKey[k]).filter(Boolean).map((r) => ({ key: r.key, label: r.label, v: r.value }))
// Turn a rule on or off. One undo step.
export function setRule(key, on) {
  if (key === 'pwl') {
    const before = numbers()
    setVariant('proficiencyWithoutLevel', on, 'Proficiency without level')
    const d = numbers().map((x) => ({ ...x, from: before.find((y) => y.key === x.key)?.v })).filter((x) => x.from !== x.v)
    vs.toast = { message: `Proficiency without level ${on ? 'on' : 'off'}`, caption: d.slice(0, 5).map((x) => `${x.label} ${x.from} → ${x.v}`).join(' · ') + (d.length > 5 ? ` · ${d.length - 5} more` : ''), at: Date.now() }
    return
  }
  // #673 (owner): two Bulk house rules. No slots, so just the flag, one undo step, and a toast saying what changed.
  const BULK = { weightlessCoins: ['Weightless coins', 'Coins count no Bulk', 'Coins count again: 1,000 make 1 Bulk'], noBulk: ['No bulk tracking', "Bulk isn't tracked: no encumbrance, no maximum", 'Bulk is tracked again'] }
  if (BULK[key]) {
    const [name, onText, offText] = BULK[key]
    // Turning No bulk tracking on turns Weightless coins off (the engine's, same undo step), and Settings disables it.
    const coinsOff = key === 'noBulk' && on && state.variants.weightlessCoins
    setVariant(key === 'noBulk' ? 'noBulkTracking' : key, on, name)
    vs.toast = { message: `${name} ${on ? 'on' : 'off'}`, caption: (on ? onText : offText) + (coinsOff ? ' · Weightless coins off' : ''), at: Date.now() }
    return
  }
  // #985: Automatic bonus progression keeps its picks with no slots in the plan while off, and its own bonuses change with it.
  if (key === 'abp') {
    const filled = (list) => list.filter((s) => s.value).length
    const before = state.slots.filter(isAbpSlot)
    const keptBefore = filled(before)
    setVariant('abp', on, 'Automatic bonus progression')
    const after = state.slots.filter(isAbpSlot)
    const added = after.filter((s) => !before.some((x) => x.id === s.id))
    const now = added.filter((s) => s.level <= state.level)
    const kept = on ? filled(after) : keptBefore
    const caption = on
      ? ['Automatic bonuses apply', now.length ? `${now.length} new slot${now.length > 1 ? 's' : ''} to fill (level ${now.map((s) => s.level).join(', ')})` : '', added.length - now.length ? `${added.length - now.length} planned` : '', kept ? `${kept} kept pick${kept > 1 ? 's' : ''} back in use` : ''].filter(Boolean).join(' · ')
      : ['Automatic bonuses gone', kept ? `${kept} pick${kept > 1 ? 's' : ''} dormant until you turn it back on` : ''].filter(Boolean).join(' · ')
    vs.toast = { message: `Automatic bonus progression ${on ? 'on' : 'off'}`, caption, at: Date.now() }
    return
  }
  const r = RULES[key]
  const mine = () => state.slots.filter((s) => ruleOfSlot(s) === key)
  const before = new Set(mine().map((s) => s.id))
  setVariant(key, on, r.name)
  const added = mine().filter((s) => !before.has(s.id))
  const now = added.filter((s) => s.level <= state.level)
  const kept = rulePicks(key)
  const caption = on
    ? [now.length ? `${now.length} new slot${now.length > 1 ? 's' : ''} to fill (level ${now.map((s) => s.level).join(', ')})` : '', added.length - now.length ? `${added.length - now.length} planned` : '', kept.length ? `${kept.length} kept pick${kept.length > 1 ? 's' : ''} back in use` : ''].filter(Boolean).join(' · ')
    : kept.length ? `${kept.length} pick${kept.length > 1 ? 's' : ''} dormant until you turn it back on` : 'Its empty slots are gone'
  vs.toast = { message: `${r.name} ${on ? 'on' : 'off'}`, caption, at: Date.now() }
}
