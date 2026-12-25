// PROTOTYPE, THROWAWAY (#666). Play actions for conditions over the editor prototype's toy store. Every change goes
// through the store's undo stack (one stack for edits and play actions, #661). Toasts go through state.notice.
import { reactive, watchEffect } from 'vue'
import { state, engine, commit, curHp, maxHp, hpDamage, hpHeal, hpSetTemp, doRest, PETS, petName } from '../editor-prototype/store.js'
import { BY_ID, condLabel, setCondition, removeCondition, restConditions, hpOffer, resolveActive, linesFor } from './conditions.js'

// #663: the creatures with their own stats follow the character's pets (a follower has none) and their live names.
export const WHO = reactive([])
watchEffect(() => { WHO.splice(0, WHO.length, { id: 'self', name: 'Ysolde' }, ...PETS.filter((p) => state.pets[p.id]).map((p) => ({ id: p.id, name: petName(p.id) }))) })
export const whoName = (who) => (who === 'self' ? (state.ch?.details.name || 'Character').split(' ')[0] : petName(who))

// ---- HP per creature (eidolon shares the character's) ----
const OWN_HP = ['companion', 'familiar']
const petMax = (who) => engine.value.byKey[`pet:${who}:hp`].value
export function hpOf(who) {
  if (OWN_HP.includes(who)) { const m = petMax(who); return { cur: state.petHp[who] == null ? m : Math.min(state.petHp[who], m), max: m, temp: 0 } }
  return { cur: curHp(), max: maxHp(), temp: state.hpTemp }
}
function setCur(who, n) { if (OWN_HP.includes(who)) state.petHp[who] = Math.max(0, n); else state.hpCur = Math.max(0, n) }

/** Add, change (value 0 removes) a condition. Drained's HP loss happens here, on the increase only. */
export function setCond(who, id, value, detail) {
  const before = state.conds[who]
  const old = before.find((c) => c.id === id && c.detail === (BY_ID[id].detail ? detail : undefined))
  const next = setCondition(before, id, value, detail)
  const now = next.find((c) => c.id === id && c.detail === (BY_ID[id].detail ? detail : undefined))
  commit(now ? `${condLabel(now)} on ${whoName(who)}` : `${BY_ID[id].name} removed from ${whoName(who)}`)
  const hpBefore = who === 'eidolon' ? null : hpOf(who)
  state.conds[who] = next
  if (id === 'drained' && who !== 'eidolon') {
    const up = (now?.value || 0) - (old?.value || 0)
    if (up > 0) {
      const loss = up * engine.value.L
      setCur(who, hpBefore.cur - loss)
      state.notice = `Drained ${now.value}: ${whoName(who)} loses ${loss} HP; max HP ${hpBefore.max} → ${hpOf(who).max}`
    } else if (!now || up < 0) state.notice = `Max HP back to ${hpOf(who).max}; current HP stays ${hpOf(who).cur}`
  }
  if (id === 'drained' && who === 'eidolon' && now) state.notice = 'The eidolon shares Ysolde\'s HP: its drained lowers its Fortitude only.'
}
export const stepCond = (who, c, d) => setCond(who, c.id, (c.value || 0) + d, c.detail)
export function removeCond(who, c) {
  commit(`${condLabel(c)} removed from ${whoName(who)}`)
  state.conds[who] = removeCondition(state.conds[who], c)
}

/** HP change from the keypad, then the 0 HP offer (dying is offered, never applied by itself). */
export function applyHp(who, mode, n) {
  const before = hpOf(who).cur
  commit(`${whoName(who)}: ${mode} ${n}`)
  if (OWN_HP.includes(who)) {
    const { cur, max } = hpOf(who)
    state.petHp[who] = mode === 'damage' ? Math.max(0, cur - n) : mode === 'heal' ? Math.min(max, cur + n) : cur
  } else if (mode === 'damage') hpDamage(n)
  else if (mode === 'heal') hpHeal(n)
  else hpSetTemp(n)
  const offer = hpOffer(state.conds[who], before, hpOf(who).cur)
  state.offer = offer ? { ...offer, who } : null
}
export function takeOffer(opt) {
  const who = state.offer.who
  commit(`${whoName(who)}: ${opt.label}`)
  state.conds[who] = opt.apply(state.conds[who])
  state.offer = null
}

/** A rest, one undo entry: HP, slots, focus, and what the rules say a rest does to conditions, all in one toast. */
export function restAll(r) {
  commit(`${r.label} rest`)
  const hp0 = hpOf('self').cur
  doRest(r.kind)
  const healed = hpOf('self').cur - hp0
  const parts = []
  for (const w of WHO) {
    if (OWN_HP.includes(w.id) && r.kind !== 'refocus') {
      const { cur, max } = hpOf(w.id)
      state.petHp[w.id] = r.kind === 'extended' ? max : Math.min(max, cur + (r.kind === '24h' ? 2 : 1) * engine.value.L * (w.id === 'familiar' ? 1 : 2))
    }
    const full = r.kind === 'extended' || (w.id === 'eidolon' ? hpOf('self').cur === hpOf('self').max : hpOf(w.id).cur === hpOf(w.id).max)
    const { list, changes, kept } = restConditions(state.conds[w.id], r.kind, { fullHpAfter: full })
    state.conds[w.id] = list
    if (r.kind === 'extended') { if (w.id === 'self') state.hpCur = maxHp(); if (OWN_HP.includes(w.id)) state.petHp[w.id] = petMax(w.id) }
    if (changes.length || kept.length) parts.push(`${w.name}: ${[...changes, ...(kept.length ? [`kept ${kept.join(', ')}`] : [])].join('; ')}`)
  }
  const offer = hpOffer(state.conds.self, hp0, hpOf('self').cur)
  state.offer = offer ? { ...offer, who: 'self' } : null
  return { message: `${r.label}: ${r.text}${healed > 0 ? ` (+${healed} HP)` : ''}`, caption: parts.join(' · ') || 'No conditions to change.' }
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
