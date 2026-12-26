// #666: play actions for conditions over the toy store. Every change goes
// through the store's undo stack (one stack for edits and play actions, #661). Toasts go through state.notice.
import { reactive, watchEffect } from 'vue'
import { state, engine, commit, play, curHp, playHp, changeHp, fillsUp, doRest, PETS, petName } from '../store/index.js'
import { BY_ID, condLabel, setCondition, removeCondition, restConditions, hpOffer, resolveActive, linesFor } from './conditions.js'

export const whoName = (who) => (who === 'self' ? (state.ch?.details.name || 'Character').split(' ')[0] : petName(who))
// #663: the creatures with their own stats follow the character's pets (a follower has none) and their live names.
export const WHO = reactive([])
watchEffect(() => { WHO.splice(0, WHO.length, { id: 'self', name: whoName('self') }, ...PETS.filter((p) => state.pets[p.id]).map((p) => ({ id: p.id, name: petName(p.id) }))) })

// ---- HP per creature (eidolon shares the character's) ----
const OWN_HP = ['companion', 'familiar']
const petMax = (who) => engine.value.byKey[`pet:${who}:hp`].value
export function hpOf(who) {
  const hp = playHp(OWN_HP.includes(who) ? { who, max: petMax(who) } : {})
  return { cur: hp.current, max: hp.max, temp: hp.temp }
}
const poolKey = (who) => (OWN_HP.includes(who) ? who : undefined)

/**
 * A creature's new conditions, as one history entry. Where they lower its maximum HP it loses that much (drained, Player Core); where
 * they raise it, current HP stays.
 */
function changeConds(who, label, list) {
  if (who === 'eidolon') { commit(label, { playing: true }); state.conds[who] = list; return }
  const before = hpOf(who)
  const old = state.conds[who]
  // Only the list tells the new maximum, so it is put in place to read it, and taken back so the entry's snapshot has the old one.
  state.conds[who] = list
  const max = hpOf(who).max
  state.conds[who] = old
  if (max === before.max) { commit(label, { playing: true }); state.conds[who] = list; return }
  play(() => {
    state.conds[who] = list
    return { type: 'hp', mode: 'set', amount: before.cur - Math.max(0, before.max - max), who: poolKey(who), max, label }
  })
}

/** Add, change (value 0 removes) a condition. */
export function setCond(who, id, value, detail) {
  const before = state.conds[who]
  const old = before.find((c) => c.id === id && c.detail === (BY_ID[id].detail ? detail : undefined))
  const next = setCondition(before, id, value, detail)
  const now = next.find((c) => c.id === id && c.detail === (BY_ID[id].detail ? detail : undefined))
  const hpBefore = who === 'eidolon' ? null : hpOf(who)
  changeConds(who, now ? `${condLabel(now)} on ${whoName(who)}` : `${BY_ID[id].name} removed from ${whoName(who)}`, next)
  if (id === 'drained' && who !== 'eidolon') {
    const up = (now?.value || 0) - (old?.value || 0)
    if (up > 0) state.notice = `Drained ${now.value}: ${whoName(who)} loses ${hpBefore.max - hpOf(who).max} HP; max HP ${hpBefore.max} → ${hpOf(who).max}`
    else if (!now || up < 0) state.notice = `Max HP back to ${hpOf(who).max}; current HP stays ${hpOf(who).cur}`
  }
  if (id === 'drained' && who === 'eidolon' && now) state.notice = `The eidolon shares ${whoName('self')}'s HP: its drained lowers its Fortitude only.`
}
export const stepCond = (who, c, d) => setCond(who, c.id, (c.value || 0) + d, c.detail)
export function removeCond(who, c) {
  changeConds(who, `${condLabel(c)} removed from ${whoName(who)}`, removeCondition(state.conds[who], c))
}

/** HP change from the keypad, then the 0 HP offer (dying is offered, never applied by itself). */
export function applyHp(who, mode, n) {
  const { cur: before, max } = hpOf(who)
  changeHp(mode, n, { who: poolKey(who), max, label: `${whoName(who)}: ${mode} ${n}` })
  const offer = hpOffer(state.conds[who], before, hpOf(who).cur)
  state.offer = offer ? { ...offer, who } : null
}
export function takeOffer(opt) {
  const who = state.offer.who
  changeConds(who, `${whoName(who)}: ${opt.label}`, opt.apply(state.conds[who]))
  state.offer = null
}

/** A rest, one undo entry: HP, temp HP, slots, focus, and what the rules say a rest does to conditions, all in one toast. */
export function restAll(r) {
  const hp0 = curHp()
  const pets = WHO.filter((w) => OWN_HP.includes(w.id)).map((w) => ({ who: w.id, max: petMax(w.id), con: engine.value.pets.find((p) => p.id === w.id)?.mods?.Con ?? 0 }))
  const full = Object.fromEntries(WHO.map((w) => {
    const id = w.id === 'eidolon' ? 'self' : w.id
    return [w.id, fillsUp(r.kind, hpOf(id), id === 'self' ? engine.value.mods.Con : pets.find((p) => p.who === id).con)]
  }))
  const conds = {}
  const done = doRest(r.kind, {
    pets,
    alongside() {
      for (const w of WHO) {
        const { list, changes, kept } = restConditions(state.conds[w.id], r.kind, { fullHpAfter: full[w.id] })
        state.conds[w.id] = list
        conds[w.id] = [...changes, ...(kept.length ? [`kept ${kept.join(', ')}`] : [])]
      }
      return { max: hpOf('self').max, pets: Object.fromEntries(pets.map((p) => [p.who, petMax(p.who)])) }
    },
  })
  const offer = hpOffer(state.conds.self, hp0, curHp())
  state.offer = offer ? { ...offer, who: 'self' } : null
  const parts = WHO.flatMap((w) => {
    const all = [...(done.pets[w.id] || []), ...conds[w.id]]
    return all.length ? [`${w.name}: ${all.join('; ')}`] : []
  })
  return { message: `${r.label}: ${done.changes.join(', ') || (parts.length ? 'see below' : 'nothing to change')}`, caption: parts.join(' · ') }
}

/** Numbers a hypothetical condition list would change for `who`, versus now. For picker previews. */
export function previewDelta(who, list) {
  const act = resolveActive(list)
  const ctx = { level: engine.value.L, sharedHp: who === 'eidolon' }
  return engine.value.rows.filter((r) => r.who === who && r.target).map((r) => {
    const d = linesFor(r.target, act, ctx).delta - r.condDelta
    return { key: r.key, label: short(who, r.label), from: r.value, to: r.value + d, flat: r.flat }
  }).filter((x) => x.from !== x.to)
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
  commit(`All conditions removed from ${whoName(who)}`)
  state.conds[who] = []
  state.notice = `Removed ${n} condition${n === 1 ? '' : 's'} from ${whoName(who)}`
}
