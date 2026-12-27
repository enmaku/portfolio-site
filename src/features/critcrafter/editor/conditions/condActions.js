// #666: play actions for conditions. The engine keeps them as table state and applies their rules; every change is one history entry
// (one stack for edits and play actions, #661). Toasts go through state.notice.
import { reactive, watchEffect } from 'vue'
import { state, engine, apply, curHp, playHp, changeHp, doRest, draft, view, petName } from '../store/index.js'
import { BY_ID, condLabel, setCondition, removeCondition } from './conditions.js'
import { hpOffer } from '../../engine/index.js'
import { withConditions } from '../store/rows.js'

export const whoName = (who) => (who === 'self' ? (state.ch?.details.name || 'Character').split(' ')[0] : petName(who))
// #663: the creatures with their own stats follow the character's pets (one without numbers yet has none) and their live names.
export const WHO = reactive([])
watchEffect(() => { WHO.splice(0, WHO.length, { id: 'self', name: whoName('self') }, ...Object.entries(state.pets).filter(([id, p]) => !p.planned && engine.value.pets.find((x) => x.id === id)?.st).map(([id]) => ({ id, name: petName(id) }))) })

// ---- HP per creature (an eidolon, swarm and horde share the character's) ----
const ownHp = (who) => who !== 'self' && !!engine.value.byKey[`pet:${who}:hp`]
const petMax = (who) => engine.value.byKey[`pet:${who}:hp`].value
export function hpOf(who) {
  const hp = playHp(ownHp(who) ? { who, max: petMax(who) } : {})
  return { cur: hp.current, max: hp.max, temp: hp.temp }
}
/** A creature's card: what it is immune to, whether it shares HP, whether a night's rest heals it. */
export const cardOf = (who) => engine.value.pets.find((p) => p.id === who)
const poolKey = (who) => (ownHp(who) ? who : undefined)

/** A creature's new conditions, as one history entry. Plain copies: the store's are reactive, and the table state kept
 * beside the character is cloned with structuredClone, which a proxy fails (#808). */
const changeConds = (who, label, list) => apply({ type: 'conditions', who, list: list.map((c) => ({ ...c })), label })
/** Offer dying, or waking, where a change took HP to 0 or back from it. */
function offerFor(creature, before) {
  // One that shares the character's HP drops the character.
  const who = cardOf(creature)?.sharedHp ? 'self' : creature
  const offer = hpOffer(state.conds[who], before, hpOf(who).cur, cardOf(who)?.immune)
  if (offer) state.offer = { ...offer, who }
}

/** Add, change (value 0 removes) a condition. */
export function setCond(who, id, value, detail) {
  const before = state.conds[who]
  // Persistent damage is one per type: the last word of its detail.
  const same = (c) => c.id === id && (!BY_ID[id].detail || c.detail?.split(' ').pop() === detail?.split(' ').pop())
  const old = before.find(same)
  const next = setCondition(before, id, value, detail)
  const now = next.find(same)
  const shared = !!cardOf(who)?.sharedHp
  const hpBefore = shared ? null : hpOf(who)
  changeConds(who, now ? `${condLabel(now)} on ${whoName(who)}` : `${BY_ID[id].name} removed from ${whoName(who)}`, next)
  if (id === 'drained' && !shared) {
    const up = (now?.value || 0) - (old?.value || 0)
    if (up > 0) state.notice = `Drained ${now.value}: ${whoName(who)} loses ${hpBefore.max - hpOf(who).max} HP; max HP ${hpBefore.max} → ${hpOf(who).max}`
    else if (!now || up < 0) state.notice = `Max HP back to ${hpOf(who).max}; current HP stays ${hpOf(who).cur}`
  }
  if (id === 'drained' && shared && now) state.notice = `${whoName(who)} shares ${whoName('self')}'s HP: its drained lowers its Fortitude only.`
  if (hpBefore) offerFor(who, hpBefore.cur)
}
export const stepCond = (who, c, d) => setCond(who, c.id, (c.value || 0) + d, c.detail)
export function removeCond(who, c) {
  changeConds(who, `${condLabel(c)} removed from ${whoName(who)}`, removeCondition(state.conds[who], c))
}

/** HP change from the keypad, then the 0 HP offer (dying is offered, never applied by itself). */
export function applyHp(who, mode, n, { via = null, kinds = [] } = {}) {
  const { cur: before, max } = hpOf(who)
  // A construct is Repaired, not healed: the same arithmetic.
  const word = mode === 'heal' && cardOf(who)?.repairOnly ? 'repair' : mode
  changeHp(mode, n, { who: poolKey(who), max, label: `${whoName(via || who)}: ${word} ${n}`, via, kinds })
  state.offer = null
  offerFor(who, before)
}
export function takeOffer(opt) {
  const who = state.offer.who
  changeConds(who, `${whoName(who)}: ${opt.label}`, opt.apply(state.conds[who]))
  state.offer = null
}

/** A rest, one undo entry: HP, temp HP, slots, focus, and what the rules say a rest does to conditions, all in one toast. */
export function restAll(r) {
  const hp0 = curHp()
  const pets = WHO.filter((w) => ownHp(w.id)).map((w) => ({ who: w.id, max: petMax(w.id), con: cardOf(w.id)?.mods?.Con ?? 0, repairOnly: !!cardOf(w.id)?.repairOnly }))
  const done = doRest(r.kind, { pets })
  state.offer = null
  offerFor('self', hp0)
  const parts = WHO.flatMap((w) => {
    const { changes = [], kept = [] } = done.conditions[w.id] || {}
    const all = [...(done.pets[w.id] || []), ...changes, ...(kept.length ? [`kept ${kept.join(', ')}`] : [])]
    return all.length ? [`${w.name}: ${all.join('; ')}`] : []
  })
  return { message: `${r.label}: ${done.changes.join(', ') || (parts.length ? 'see below' : 'nothing to change')}`, caption: parts.join(' · ') }
}

/** Numbers a hypothetical condition list would change for `who`, versus now. For picker previews. */
export function previewDelta(who, list) {
  if (!view.value) return []
  const after = draft({ type: 'conditions', who, list, label: 'preview' }).sheet.stats
  const moved = (r) => {
    if (!r.selectors) return after[r.key] ? (after[r.key].condDelta || 0) - r.condDelta : 0
    return r.who === who ? withConditions(r.parts, r.selectors, list, engine.value.L).condDelta - r.condDelta : 0
  }
  return engine.value.rows.flatMap((r) => { const d = moved(r); return d ? [{ key: r.key, label: short(who, r.label), from: r.value, to: r.value + d, flat: r.flat }] : [] })
}
/** Rows a directly applied condition (or what it implies) touches right now. */
// `delta`: what this condition itself adds to the number; `outweighed`: all its lines there lose to a worse penalty.
export const affectedBy = (who, rootId) => engine.value.rows.filter((r) => r.who === who && r.condIds.has(rootId)).map((r) => {
  const own = r.lines.filter((l) => l.roots?.includes(rootId))
  return { key: r.key, label: short(who, r.label), value: r.value, flat: r.flat, delta: own.filter((l) => !l.struck).reduce((t, l) => t + l.v, 0), outweighed: own.length > 0 && own.every((l) => l.struck), beatenBy: own.find((l) => l.struck)?.note?.replace("doesn't stack with ", '') }
})
const short = (who, label) => (who === 'self' ? label : label.replace(whoName(who) + ' ', ''))

/** Remove every condition from one creature: one undo entry and a plain toast. */
export function clearConds(who) {
  const n = state.conds[who].length
  if (!n) return
  changeConds(who, `All conditions removed from ${whoName(who)}`, [])
  state.notice = `Removed ${n} condition${n === 1 ? '' : 's'} from ${whoName(who)}`
}
