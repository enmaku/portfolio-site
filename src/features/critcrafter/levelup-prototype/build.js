// PROTOTYPE, THROWAWAY (#664 level-up and creation flow). Toy build logic: the slot progression to level 20, prerequisites
// checked at each slot's own level (not the character's current level), the reasons and one-click repairs shown for a
// broken chain, slots granted by a choice (and orphaned when it goes), retraining, and the consequences of a change.
// The real editor gets all of this from the rules engine (#656) and the selections-by-slot record (#657).
import { reactive, computed } from 'vue'
import { state, commit, snapshot, engine } from '../editor-prototype/store.js'
import { FEATS, BY_NAME, PICKS } from './catalog.js'
import { tally, complete, summary } from './boosts.js'

// UI state of the level-up prototype. variant: A planner + attention list, B guided level-up, C timeline + consequences.
export const lv = reactive({ variant: 'A', guide: null, ripple: null, quick: false, focus: null, fresh: null, autoNext: true, broke: null, retrainMode: 'ask' })

const RANK = { 0: 'untrained', 2: 'trained', 4: 'expert', 6: 'master', 8: 'legendary' }
const BASE_TRAINED = { Arcana: 2, Crafting: 2, Society: 2 } // toy: class + background trainings

/* ---------- slots ---------- */
const mk = (id, level, kind, cat, label, extra = {}) => ({ id, level, kind, cat, label, value: kind === 'boost' ? {} : null, imported: false, ack: null, retrains: [], ...extra })
export function progression() {
  const s = [mk('anc', 1, 'pick', 'ancestry', 'Ancestry'), mk('her', 1, 'pick', 'heritage', 'Heritage'), mk('bg', 1, 'pick', 'background', 'Background'), mk('cls', 1, 'pick', 'class', 'Class'),
    mk('b1', 1, 'boost', null, 'Level 1 ability boosts'), mk('af1', 1, 'feat', 'ancestry-feat', 'Ancestry feat'), mk('cf1', 1, 'feat', 'class-feat', 'Class feat')]
  for (let L = 2; L <= 20; L++) {
    if (L % 2 === 0) s.push(mk('cf' + L, L, 'feat', 'class-feat', 'Class feat'), mk('sf' + L, L, 'feat', 'skill-feat', 'Skill feat'))
    if ([3, 7, 11, 15, 19].includes(L)) s.push(mk('gf' + L, L, 'feat', 'general-feat', 'General feat'))
    if (L % 2 === 1) s.push(mk('si' + L, L, 'skill', null, 'Skill increase'))
    if ([5, 9, 13, 17].includes(L)) s.push(mk('af' + L, L, 'feat', 'ancestry-feat', 'Ancestry feat'))
    if (L % 5 === 0) s.push(mk('b' + L, L, 'boost', null, `Level ${L} ability boosts`))
  }
  return s
}
const slotById = (id) => state.slots.find((s) => s.id === id)
// Retraining keeps history: the slot's value at level L is the latest retrain at or before L, else the original pick.
export function valAt(s, L) {
  let v = s.value
  for (const r of s.retrains || []) if (r.at <= L) v = r.value
  return v
}
export const valNow = (s) => valAt(s, Math.max(state.level, s.level))
const entryFor = (s, v) => (s.kind === 'feat' ? BY_NAME[v] : s.kind === 'pick' ? PICKS[s.cat]?.find((p) => p.name === v) : null)

// A choice that grants a slot (Natural Ambition, General Training, Versatile Human) adds it right after itself. When the
// granting choice goes, the granted slot stays, marked orphaned, if it holds a pick; an empty one just disappears.
export function syncGrants() {
  for (const s of [...state.slots]) {
    const g = s.kind === 'pick' || s.kind === 'feat' ? entryFor(s, valNow(s))?.grants : null
    const gid = 'g:' + s.id
    const have = slotById(gid)
    if (g && (!have || have.cat !== g.cat)) {
      if (have) state.slots.splice(state.slots.indexOf(have), 1)
      state.slots.splice(state.slots.indexOf(s) + 1, 0, mk(gid, s.level, 'feat', g.cat, g.label, { grantedBy: s.id }))
    } else if (g && have) { have.orphan = false; have.label = g.label }
    else if (!g && have) {
      if (have.value) { have.orphan = true } else state.slots.splice(state.slots.indexOf(have), 1)
    }
  }
}

/* ---------- the character at a level ---------- */
export function whoAt(L) {
  const v = (id) => { const s = slotById(id); return s ? valAt(s, L) : null }
  return { anc: v('anc'), bg: v('bg'), cls: v('cls') }
}
export function scoresAt(slots, L) {
  const who = whoAt(L)
  const scores = { Str: 10, Dex: 10, Con: 10, Int: 10, Wis: 10, Cha: 10 }
  const all = slots.filter((s) => s.kind === 'boost' && s.level <= L).sort((a, b) => a.level - b.level).map((s) => tally(s, who, valAt(s, L) || {}))
  for (const t of all) for (const a of t.flaws) scores[a] -= 2
  for (const t of all) for (const a of t.boosts) scores[a] += scores[a] >= 18 ? 1 : 2
  return scores
}
// What the character has at level L, ignoring one slot (the one being checked or picked for).
export function ctxAt(L, exclude) {
  const act = state.slots.filter((s) => s.level <= L && s.id !== exclude)
  const scores = scoresAt(act, L)
  const mods = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, Math.floor((v - 10) / 2)]))
  const feats = new Map()
  for (const s of act) if (s.kind === 'feat' && valAt(s, L)) feats.set(valAt(s, L), s)
  const incs = (sk) => act.filter((s) => s.kind === 'skill' && valAt(s, L) === sk)
  const rank = (sk) => Math.min(8, (BASE_TRAINED[sk] || 0) + 2 * incs(sk).length)
  return { L, mods, feats, rank, incs, cls: valAt(slotById('cls') || {}, L), anc: valAt(slotById('anc') || {}, L) }
}
const sg = (n) => (n >= 0 ? '+' + n : '' + n)
const where = (s) => `${s.label} (L${s.level})`

// Check one prerequisite for a slot at its level. Returns { ok: true | false | null, text, why, fixes }.
// `ok: null` is a prerequisite the editor cannot check (free text), confirmed by the user.
export function checkPre(p, ctx, sl) {
  if (p.feat) {
    const src = ctx.feats.get(p.feat)
    if (src) return { ok: true, text: p.feat, why: `from ${where(src)}`, src: src.id }
    const later = state.slots.find((s) => s.kind === 'feat' && s.level > sl.level && valAt(s, s.level) === p.feat)
    const fixes = []
    if (later && sl.value && later.cat === sl.cat) fixes.push({ label: `Swap with ${where(later)}`, run: () => swapSlots(sl, later) })
    return { ok: false, text: p.feat, why: later ? `${p.feat} is taken at ${where(later)}, after this level-${sl.level} slot` : `you don't have ${p.feat} by level ${sl.level}`, fixes }
  }
  if (p.skill || p.anySkill) {
    const list = p.anySkill ? (p.anySkill[0] === 'any skill' ? Object.keys(BASE_TRAINED) : p.anySkill) : [p.skill]
    const best = list.reduce((b, k) => (ctx.rank(k) > ctx.rank(b) ? k : b), list[0])
    const label = `${RANK[p.rank][0].toUpperCase() + RANK[p.rank].slice(1)} in ${p.anySkill ? (p.anySkill[0] === 'any skill' ? 'a skill' : list.join(', ').replace(/, ([^,]*)$/, ' or $1')) : p.skill}`
    if (ctx.rank(best) >= p.rank) {
      const inc = ctx.incs(best).slice(-1)[0]
      return { ok: true, text: label, why: `${RANK[ctx.rank(best)]} in ${best}${inc ? ' via ' + where(inc) : ''}` }
    }
    const target = p.skill || best
    const need = (p.rank - ctx.rank(target)) / 2
    const candidates = state.slots.filter((s) => s.kind === 'skill' && s.level <= sl.level && s.id !== sl.id && valAt(s, s.level) !== target)
    const fixes = need === 1 ? candidates.slice(0, 2).map((s) => ({ label: `Change ${where(s)}${valAt(s, s.level) ? ' from ' + valAt(s, s.level) : ''} to ${target}`, run: () => requestChange(s, target) })) : []
    const later = state.slots.find((s) => s.kind === 'skill' && s.level > sl.level && valAt(s, s.level) === target)
    return { ok: false, text: label, why: `${RANK[ctx.rank(target)]} in ${target} at level ${sl.level}${later ? `; ${where(later)} trains it, too late` : ''}`, fixes }
  }
  if (p.abil) {
    const m = ctx.mods[p.abil]
    const text = `${p.abil} ${sg(p.mod)}`
    return m >= p.mod ? { ok: true, text, why: `${p.abil} ${sg(m)}` } : { ok: false, text, why: `${p.abil} is ${sg(m)} at level ${sl.level}`, fixes: [{ label: 'Edit level 1 boosts', run: () => (state.picking = 'b1') }] }
  }
  return { ok: null, text: p.text, why: "the editor can't check this; confirm it yourself" }
}

// Everything wrong with one slot's current pick, at the slot's own level.
export function problemsFor(s, v = valNow(s)) {
  if (s.kind !== 'feat' && s.kind !== 'pick') return []
  if (!v) return []
  const out = []
  if (s.orphan) {
    const by = slotById(s.grantedBy)
    out.push({ ok: false, text: 'Slot no longer granted', why: `granted by ${by ? where(by) : 'a choice'}, which is now ${by && valNow(by) ? valNow(by) : 'empty'}`, fixes: [{ label: 'Remove this choice', danger: true, run: () => removeOrphan(s) }] })
  }
  const e = entryFor(s, v)
  if (!e) return out
  const ctx = ctxAt(s.level, s.id)
  if (s.kind === 'pick' && s.cat === 'heritage' && e.anc && ctx.anc && e.anc !== ctx.anc) out.push({ ok: false, text: `${e.anc} heritage`, why: `your ancestry is ${ctx.anc}`, fixes: [] })
  if (s.kind === 'feat') {
    if (e.lvl > s.level) out.push({ ok: false, text: `Level ${e.lvl} feat`, why: `in a level-${s.level} slot`, fixes: [] })
    if (e.cls && ctx.cls && e.cls !== ctx.cls) out.push({ ok: false, text: `${e.cls} feat`, why: `your class is ${ctx.cls}`, fixes: [] })
    if (e.anc && ctx.anc && e.anc !== ctx.anc) out.push({ ok: false, text: `${e.anc} feat`, why: `your ancestry is ${ctx.anc}`, fixes: [] })
    if (!fitsCat(s.cat, e)) out.push({ ok: false, text: `${e.cat} feat`, why: `in a ${s.label.toLowerCase()} slot`, fixes: [] })
    for (const p of e.pre) { const r = checkPre(p, ctx, s); if (r.ok !== true) out.push(r) }
    const dup = state.slots.find((x) => x !== s && x.kind === 'feat' && x.level <= s.level && valAt(x, s.level) === v)
    if (dup) out.push({ ok: false, text: 'Taken twice', why: `also at ${where(dup)}`, fixes: [] })
  }
  return out
}
const fitsCat = (cat, e) => ({ 'class-feat': ['class', 'archetype'], 'skill-feat': ['skill'], 'general-feat': ['general', 'skill'], 'ancestry-feat': ['ancestry'] }[cat] || []).includes(e.cat)

// Status of every slot, recomputed on any change. `shaky`: the pick is fine itself but leans on a flagged pick (the chain).
export const analysis = computed(() => {
  const out = {}
  for (const s of state.slots) {
    if (s.unsupported) { out[s.id] = { status: 'unsupported', problems: [] }; continue }
    const v = valNow(s)
    const empty = s.kind === 'boost' ? !complete(s, whoAt(s.level)) : !v
    if (empty) { out[s.id] = { status: s.orphan ? 'orphan-empty' : 'todo', problems: [] }; continue }
    const problems = problemsFor(s, v)
    const key = problems.map((p) => p.text + p.why).join('|')
    const hard = problems.some((p) => p.ok === false)
    const status = !problems.length ? 'ok' : s.ack === key ? 'acked' : hard ? 'unmet' : 'unchecked'
    out[s.id] = { status, problems, key }
  }
  // The chain: a pick whose prerequisite feat is itself flagged, or itself leans on a flagged pick (followed to the end).
  for (let changed = true; changed;) {
    changed = false
    for (const s of state.slots) {
      if (out[s.id].status !== 'ok' || s.kind !== 'feat') continue
      const e = BY_NAME[valNow(s)]
      for (const p of e?.pre || []) {
        if (!p.feat) continue
        const src = ctxAt(s.level, s.id).feats.get(p.feat)
        if (src && ['unmet', 'unchecked', 'shaky'].includes(out[src.id]?.status)) { out[s.id] = { ...out[s.id], status: 'shaky', leansOn: src.id }; changed = true; break }
      }
    }
  }
  return out
})
export const statusOf = (s) => analysis.value[s.id]?.status || 'todo'
export const activeLevel = (s) => s.level <= state.level
// Visible to the rest of the prototype: flagged picks up to the current level, and open slots up to it.
export const flagged = computed(() => state.slots.filter((s) => activeLevel(s) && ['unmet', 'unchecked', 'orphan-empty'].includes(statusOf(s))))
export const open = computed(() => state.slots.filter((s) => activeLevel(s) && statusOf(s) === 'todo'))

/* ---------- picker options ---------- */
// Every candidate for a slot with its eligibility at the slot's level. Computed once per picker open: about 3,000 entries.
export function candidates(sl) {
  if (sl.kind === 'pick') {
    const anc = ctxAt(1, sl.id).anc
    return (PICKS[sl.cat] || []).map((p) => ({ ...p, lvl: 1, traits: [], src: 'PC1', status: sl.cat === 'heritage' && p.anc !== anc ? 'other' : 'ok', checks: [], why: sl.cat === 'heritage' && p.anc !== anc ? `${p.anc} heritage` : '' }))
  }
  const ctx = ctxAt(sl.level, sl.id)
  const taken = new Set(state.slots.filter((x) => x !== sl && x.kind === 'feat' && valNow(x)).map((x) => valNow(x)))
  return FEATS.map((e) => {
    let status = 'ok'; let why = ''
    const inCat = fitsCat(sl.cat, e) && (!e.cls || e.cls === ctx.cls) && (!e.anc || e.anc === ctx.anc)
    const checks = e.pre.map((p) => checkPre(p, ctx, sl))
    if (!inCat) { status = 'other'; why = e.cls ? `${e.cls} feat` : e.anc ? `${e.anc} feat` : `${e.cat} feat` }
    else if (e.lvl > sl.level) { status = 'high'; why = `Level ${e.lvl}, above this slot` }
    else if (taken.has(e.name)) { status = 'taken'; why = 'Already taken' }
    else if (checks.some((c) => c.ok === false)) { status = 'unmet'; why = checks.filter((c) => c.ok === false).map((c) => `${c.text}: ${c.why}`).join('; ') }
    else if (checks.some((c) => c.ok === null)) { status = 'unchecked'; why = 'Prerequisite the editor cannot check' }
    return { ...e, status, why, checks }
  })
}

/* ---------- changes ---------- */
const statusMap = () => Object.fromEntries(Object.entries(analysis.value).map(([k, v]) => [k, v.status]))
const BAD = ['unmet', 'unchecked', 'orphan-empty', 'shaky']
// Run a change on a copy, report what it would break (with the reason), put everything back. Used by variant C.
export function preview(fn) {
  const saved = JSON.stringify(state.slots); const before = statusMap()
  fn(); syncGrants()
  const after = statusMap(); const slots = JSON.parse(JSON.stringify(state.slots))
  const d = diffStatus(before, after, slots)
  for (const b of d.broken) {
    const a = analysis.value[b.id]
    const src = a.leansOn && slotById(a.leansOn)
    b.why = src ? `Leans on ${valNow(src)} (L${src.level}), which would be flagged` : a.problems[0] ? `${a.problems[0].text}: ${a.problems[0].why}` : 'No longer granted'
  }
  state.slots = JSON.parse(saved)
  return d
}
export const previewChange = (sl, value, retrainAt) => preview(() => apply(slotById(sl.id), value, retrainAt))
function diffStatus(before, after, slots) {
  const byId = Object.fromEntries(slots.map((s) => [s.id, s]))
  const broken = Object.keys(after).filter((k) => BAD.includes(after[k]) && !BAD.includes(before[k] || 'ok') && byId[k]?.kind !== 'boost').map((k) => ({ id: k, status: after[k] }))
  const fixed = Object.keys(after).filter((k) => !BAD.includes(after[k]) && BAD.includes(before[k] || 'ok')).map((k) => ({ id: k }))
  const gone = Object.keys(before).filter((k) => !(k in after)).map((k) => ({ id: k }))
  const added = Object.keys(after).filter((k) => !(k in before)).map((k) => ({ id: k }))
  return { broken, fixed, gone, added }
}
function apply(sl, value, retrainAt) {
  const s = slotById(sl.id)
  if (retrainAt) {
    s.retrains = (s.retrains || []).filter((r) => r.at !== retrainAt)
    if (value !== valAt(s, retrainAt - 1)) s.retrains.push({ at: retrainAt, value })
    s.retrains.sort((a, b) => a.at - b.at)
  } else { s.value = value; s.retrains = [] }
  s.imported = false; s.ack = null; delete s.unsupported
}
const describe = (sl, value, retrainAt) => (retrainAt ? `Retrain ${sl.label} (L${sl.level}) at level ${retrainAt}: ${value || 'cleared'}` : `${sl.label}${sl.level > 1 ? ' (L' + sl.level + ')' : ''}: ${value && typeof value === 'object' ? summary(Object.values(value).filter(Array.isArray).flat()) || 'cleared' : value || 'cleared'}`)

// The one entry point for changing a pick. Variant C asks first when the change has consequences or rewrites history.
export function requestChange(sl, value, opts = {}) {
  sl = slotById(sl.id)
  const rewrites = sl.level < state.level && (sl.kind === 'boost' ? Object.values(sl.value || {}).flat().length : !!valNow(sl)) && !lv.guide
  if (lv.variant === 'C' && !opts.confirmed) {
    const r = preview(() => apply(sl, value, null))
    if (r.broken.length || r.gone.length || rewrites) { lv.ripple = { slotId: sl.id, value, ...r, rewrites, how: rewrites ? 'retrain' : 'rewrite' }; return }
  }
  const before = statusMap()
  commit(describe(sl, value, opts.retrainAt))
  apply(sl, value, opts.retrainAt)
  syncGrants()
  const d = diffStatus(before, statusMap(), state.slots)
  lv.broke = d.broken.length || d.gone.length ? { label: describe(sl, value, opts.retrainAt), ...d, at: Date.now() } : null
}
export function clearPick(sl) { requestChange(sl, sl.kind === 'boost' ? {} : null) }
export function ackPick(sl) { commit(`${sl.label}: warning acknowledged`); slotById(sl.id).ack = analysis.value[sl.id]?.key }
export function swapSlots(a, b) {
  commit(`Swap ${a.label} (L${a.level}) and ${b.label} (L${b.level})`)
  const A = slotById(a.id); const B = slotById(b.id)
  const t = A.value; A.value = B.value; B.value = t; A.ack = null; B.ack = null
  syncGrants()
}
export function removeOrphan(s) { commit(`Remove ${s.label}`); state.slots.splice(state.slots.indexOf(slotById(s.id)), 1) }

/* ---------- levels ---------- */
// Going down keeps every pick: slots above the level become "planned" again. Retrains above the level stop applying.
export function changeLevel(n) {
  n = Math.max(1, Math.min(20, n))
  if (n === state.level) return
  commit(n > state.level ? `Level up to ${n}` : `Level down to ${n}`)
  const up = n > state.level
  state.level = n
  lv.fresh = up ? n : null
}
// Variant B: a guided level-up. The level changes at once (the sheet shows the new numbers live); Finish keeps it as one
// undo entry, Cancel puts everything back.
export function startGuide(to, { creating = false } = {}) {
  const before = JSON.stringify({ slots: state.slots, level: state.level })
  const stats = statsNow()
  state.batching = true
  state.level = Math.max(1, Math.min(20, to))
  lv.guide = { to: state.level, from: creating ? 0 : state.level - 1, before, stats, step: 0, creating }
}
export function finishGuide() {
  const g = lv.guide
  state.batching = false
  state.history.push({ label: g.creating ? 'Create character' : `Level up to ${g.to}`, before: snapLike(g.before) })
  state.future = []
  lv.guide = null; lv.fresh = null
}
export function cancelGuide() {
  const { slots, level } = JSON.parse(lv.guide.before)
  state.slots = slots; state.level = level
  state.batching = false; lv.guide = null
}
// store.js's undo snapshot format, built from the guide's starting point.
function snapLike(beforeJson) {
  const { slots, level } = JSON.parse(beforeJson)
  const cur = { slots: state.slots, level: state.level }
  state.slots = slots; state.level = level
  const s = snapshot()
  state.slots = cur.slots; state.level = cur.level
  return s
}
const WATCH = ['hp', 'ac', 'fort', 'ref', 'will', 'perc', 'spelldc', 'classdc']
export function statsNow() { const e = engine.value; return Object.fromEntries(WATCH.map((k) => [k, { label: e.byKey[k].label, v: e.byKey[k].value }])) }
export function statDeltas(from) {
  const now = statsNow()
  return WATCH.map((k) => ({ k, label: now[k].label, from: from[k].v, to: now[k].v })).filter((d) => d.from !== d.to)
}
export { RANK }
