// PROTOTYPE, THROWAWAY (#664 level-up and creation flow). Toy build logic: the slot progression to level 20, prerequisites
// checked at each slot's own level (not the character's current level), the reasons and one-click repairs shown for a
// broken chain, slots granted by a choice (and orphaned when it goes), retraining, and the consequences of a change.
// The real editor gets all of this from the rules engine (#656) and the selections-by-slot record (#657).
import { reactive, computed } from 'vue'
import { state, commit, snapshot, engine } from '../editor-prototype/store.js'
import { FEATS, BY_NAME, PICKS } from './catalog.js'
import { tally, complete, summary } from './boosts.js'
import { SKILL_NAMES, LANGUAGES, CLASS_SKILLS, CLASS_CHOICES, CLASS_PICKS, BACKGROUND_GRANTS, classFeatLevels, skillFeatLevels, skillIncreaseLevels } from './progression.js'
Object.assign(PICKS, CLASS_PICKS)
// #669 choices prototype: extra plan rows (take A: spellbook, sub-choice and details steps; take B: class-features steps) and lores.
import { cx, subVal, learnStatus, SUBS } from '../choices-prototype/choices.js'
// #675 variant rules prototype: Free Archetype and Ancestry Paragon slots, dormant picks (take B), off-rule repairs.
import { vs, RULES, slotLabel, dormantTake, isDormant, moveTargets, targetLabel, moveTo, removePick, setRule, ops } from '../variants-prototype/variants.js'

// UI state of the level-up prototype. variant: A planner + attention list, B guided level-up, C timeline + consequences.
export const lv = reactive({ variant: 'A', guide: null, ripple: null, quick: false, focus: null, fresh: null, broke: null, retrainMode: 'ask' })

const RANK = { 0: 'untrained', 2: 'trained', 4: 'expert', 6: 'master', 8: 'legendary' }

/* ---------- slots ---------- */
const mk = (id, level, kind, cat, label, extra = {}) => ({ id, level, kind, cat, label, value: kind === 'boost' ? {} : ['skills', 'langs'].includes(kind) ? [] : null, imported: false, ack: null, retrains: [], ...extra })
export function progression() {
  return [mk('anc', 1, 'pick', 'ancestry', 'Ancestry'), mk('her', 1, 'pick', 'heritage', 'Heritage'), mk('bg', 1, 'pick', 'background', 'Background'), mk('cls', 1, 'pick', 'class', 'Class'), mk('b1', 1, 'boost', null, 'Level 1 ability boosts')]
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

// The slot list the current choices call for, in the order they have to be made: whatever a later choice can depend on
// comes first (ancestry, background, class, boosts, then skills and languages, then feats).
function wanted() {
  const v = (id) => { const s = slotById(id); return s ? valNow(s) : null }
  const her = v('her'); const bg = v('bg'); const cls = v('cls')
  const out = []
  const add = (id, level, kind, cat, label, extra = {}) => out.push({ id, level, kind, cat, label, extra })
  const grant = (byId, level) => {
    const by = slotById(byId)
    const g = by && ['pick', 'feat'].includes(by.kind) ? entryFor(by, valNow(by))?.grants : null
    if (g) add('g:' + byId, level, 'feat', g.cat, g.label, { grantedBy: byId })
  }
  const intMod = (L) => Math.floor((scoresAt(state.slots, L).Int - 10) / 2)
  // #675: a variant slot exists while its rule is on, or while it still holds a pick after the rule went off (offBy).
  const vslot = (key, L) => {
    const r = RULES[key]; const id = r.id(L); const ex = slotById(id)
    if (!r.levels.includes(L)) return
    const on = !!state.variants[key]
    if (!on && !(ex && ex.value)) return
    const sib = key === 'freeArchetype' ? 'cf' + L : L === 1 ? 'af1' : null
    add(id, L, 'feat', r.cat, slotLabel(key), { offBy: on ? null : key, nestUnder: vs.variant === 'C' && sib && out.some((x) => x.id === sib) ? sib : null })
    if (on || slotById('g:' + id)?.value) grant(id, L)
  }
  const inPlace = !dormantTake()
  for (let L = 1; L <= 20; L++) {
    if (L === 1) {
      add('anc', 1, 'pick', 'ancestry', 'Ancestry'); add('her', 1, 'pick', 'heritage', 'Heritage'); add('bg', 1, 'pick', 'background', 'Background'); add('cls', 1, 'pick', 'class', 'Class')
      for (const [key, label] of CLASS_CHOICES[cls] || []) add('cls:' + key, 1, 'pick', `${cls}-${key}`, label)
      add('b1', 1, 'boost', null, 'Level 1 ability boosts')
      if (her === 'Skilled Human') add('sk:her', 1, 'skills', 'heritage', 'Heritage skill')
      if (BACKGROUND_GRANTS[bg]?.choose) add('sk:bg', 1, 'skills', 'background', 'Background skill')
      add('train', 1, 'skills', 'class', 'Trained skills')
      add('lang', 1, 'langs', 'start', 'Languages')
      add('af1', 1, 'feat', 'ancestry-feat', 'Ancestry feat'); grant('af1', 1)
      if (inPlace) vslot('ancestryParagon', 1)
      if (classFeatLevels(cls).includes(1)) add('cf1', 1, 'feat', 'class-feat', 'Class feat')
      if (skillFeatLevels(cls).includes(1)) add('sf1', 1, 'feat', 'skill-feat', 'Skill feat')
      grant('her', 1)
      if (!inPlace) { vslot('ancestryParagon', 1) }
      continue
    }
    if (L % 5 === 0) {
      add('b' + L, L, 'boost', null, `Level ${L} ability boosts`)
      if (cls && intMod(L) > intMod(L - 1)) { add('int:sk' + L, L, 'skills', 'int', 'New trained skill (Intelligence)'); add('int:lang' + L, L, 'langs', 'int', 'New language (Intelligence)') }
    }
    if (skillIncreaseLevels(cls).includes(L)) add('si' + L, L, 'skill', null, 'Skill increase')
    if ([5, 9, 13, 17].includes(L)) { add('af' + L, L, 'feat', 'ancestry-feat', 'Ancestry feat'); grant('af' + L, L) }
    if (inPlace) vslot('ancestryParagon', L)
    if (classFeatLevels(cls).includes(L)) add('cf' + L, L, 'feat', 'class-feat', 'Class feat')
    if (inPlace) vslot('freeArchetype', L)
    if (skillFeatLevels(cls).includes(L)) add('sf' + L, L, 'feat', 'skill-feat', 'Skill feat')
    if ([3, 7, 11, 15, 19].includes(L)) add('gf' + L, L, 'feat', 'general-feat', 'General feat')
    if (!inPlace) { vslot('ancestryParagon', L); vslot('freeArchetype', L) }
  }
  return withChoiceRows(out, cls)
}
// #669: rows the choices prototype adds. A: "Name and details" first, a spellbook step per level before its feats, and a
// step for each choice inside a feat right under that feat. B: one "class features" step per level (spells sit inside it).
function withChoiceRows(out, cls) {
  const res = []
  const firstFeat = new Set()
  for (const x of out) if (x.kind === 'feat' && !firstFeat.has(x.level)) { firstFeat.add(x.level); x.firstFeat = true }
  const lastAt = new Map(out.map((x, i) => [x.level, i]))
  out.forEach((x, i) => {
    const L = x.level
    if (cx.variant === 'A' && L === 1 && i === 0) res.push({ id: 'details', level: 1, kind: 'details', cat: null, label: 'Name and details', extra: {} })
    if (cx.variant === 'B' && cls === 'Wizard' && (L === 1 ? x.id === 'b1' : (i === 0 || out[i - 1].level !== L))) res.push({ id: 'feature' + L, level: L, kind: 'feature', cat: null, label: `${cls} ${L} class features`, extra: {} })
    if (cx.variant === 'A' && cls === 'Wizard' && x.firstFeat) res.push({ id: 'spl' + L, level: L, kind: 'spells', cat: null, label: L === 1 ? 'Spellbook: starting spells' : 'Spellbook: new spells', extra: {} })
    res.push(x)
    const sl = slotById(x.id)
    if (cx.variant === 'A' && x.kind === 'feat' && sl && SUBS[valNow(sl)]) res.push({ id: 'sub:' + x.id, level: L, kind: 'sub', cat: null, label: `${valNow(sl)}: ${SUBS[valNow(sl)].label.toLowerCase()}`, extra: { grantedBy: x.id } })
    if (cx.variant === 'A' && cls === 'Wizard' && lastAt.get(L) === i && !firstFeat.has(L)) res.push({ id: 'spl' + L, level: L, kind: 'spells', cat: null, label: 'Spellbook: new spells', extra: {} })
  })
  return res
}
// Brings the slot list in line with the choices. Kept slots keep their picks. A feat slot nothing grants any more stays,
// flagged, if it holds a pick; other slots that no longer apply go away.
export function syncGrants() {
  const specs = wanted()
  const have = new Map(state.slots.map((s) => [s.id, s]))
  const next = specs.map(({ id, level, kind, cat, label, extra }) => {
    const s = have.get(id)
    if (!s || (s.cat !== cat && kind === 'pick')) return mk(id, level, kind, cat, label, extra)
    s.label = label; s.cat = cat; s.orphan = false
    s.offBy = extra.offBy || null; s.nestUnder = extra.nestUnder || null // #675
    return s
  })
  const ids = new Set(specs.map((x) => x.id))
  for (const s of state.slots) {
    if (ids.has(s.id) || s.kind !== 'feat' || !s.value) continue
    s.orphan = true
    let at = next.findIndex((x) => x.level > s.level)
    next.splice(at < 0 ? next.length : at, 0, s)
  }
  if (next.length !== state.slots.length || next.some((s, i) => s !== state.slots[i])) state.slots = next
}

/* ---------- skills and languages ---------- */
const intModAt = (L) => Math.floor((scoresAt(state.slots, L).Int - 10) / 2)
// Ranks at level L. `from` names what trained each skill. `skip` leaves one slot out (the one being chosen for).
export function skillsAt(L, skip) {
  const { bg, cls } = whoAt(L)
  const ranks = {}; const from = {}
  const train = (k, why) => { if (!ranks[k]) { ranks[k] = 2; from[k] = why } }
  for (const k of CLASS_SKILLS[cls]?.[0] || []) train(k, cls)
  for (const k of BACKGROUND_GRANTS[bg]?.skills || []) train(k, bg)
  if (BACKGROUND_GRANTS[bg]?.lore) train(BACKGROUND_GRANTS[bg].lore, bg) // #669: the background's Lore is automatic
  const act = state.slots.filter((s) => s.level <= L && s.id !== skip && !isDormant(s))
  for (const s of act) if (s.kind === 'skills') for (const k of valAt(s, L) || []) train(k, `${s.label} (L${s.level})`)
  // #669: choices inside feats that train a skill or Lore; Additional Lore rises on its own at 3, 7 and 15.
  for (const s of act) {
    const f = valAt(s, L); const v = s.kind === 'feat' && f && SUBS[f] && state.ch?.subs[`${s.id}:${f}`]
    if (!v || SUBS[f].need === 'trained' || SUBS[f].kind === 'cantrip') continue
    train(v, `${f} (L${s.level})`)
    if (f === 'Additional Lore') ranks[v] = L >= 15 ? 8 : L >= 7 ? 6 : L >= 3 ? 4 : 2
  }
  for (const l of state.ch?.lores || []) train(l.name, l.from) // take C: added on the sheet
  const her = slotById('sk:her')
  if (L >= 5 && her && her.id !== skip) for (const k of her.value) if (ranks[k] === 2) ranks[k] = 4
  for (const s of act.filter((x) => x.kind === 'skill').sort((a, b) => a.level - b.level)) { const k = valAt(s, L); if (k) ranks[k] = Math.min(8, (ranks[k] || 0) + 2) }
  return { rank: (k) => ranks[k] || 0, from: (k) => from[k], lores: () => Object.keys(ranks).filter((k) => k.endsWith(' Lore')) }
}
const RANK_NAME = (r) => RANK[r]
// What a skill, language or skill increase slot offers: { count, options: [{ name, why, note }], notes }.
export function skillOptions(sl) {
  const { anc, bg, cls } = whoAt(sl.level)
  const notes = []
  if (sl.kind === 'skill') {
    const have = skillsAt(sl.level, sl.id)
    const cap = sl.level >= 15 ? 8 : sl.level >= 7 ? 6 : 4
    notes.push(`One skill goes up a step. Highest rank at level ${sl.level}: ${RANK_NAME(cap)}.`)
    const lores = cx.variant === 'C' ? [] : have.lores() // #669: a Lore you have can take a skill increase (not in take C)
    return { count: 1, notes, options: [...SKILL_NAMES, ...lores].map((name) => { const r = have.rank(name); return { name, rank: r, why: r + 2 > cap ? `Already ${RANK_NAME(r)}` : '' } }) }
  }
  if (sl.kind === 'langs') {
    const known = new Set(['Common', ...(anc === 'Elf' ? ['Elven'] : anc === 'Dwarf' ? ['Dwarven'] : [])])
    for (const s of state.slots) if (s.kind === 'langs' && s.id !== sl.id && s.level <= sl.level) for (const k of s.value) known.add(k)
    const count = sl.cat === 'int' ? intModAt(sl.level) - intModAt(sl.level - 1) : anc ? (anc === 'Human' ? 1 : 0) + Math.max(0, intModAt(1)) : 0
    if (!anc) notes.push('Choose an ancestry first.')
    return { count: Math.max(0, count), notes, options: [...[...known].map((name) => ({ name, why: 'Already known' })), ...[...new Set([...LANGUAGES, ...sl.value])].filter((name) => !known.has(name)).map((name) => ({ name, why: '' }))] }
  }
  const have = skillsAt(sl.level, sl.id)
  const b = BACKGROUND_GRANTS[bg]
  let count = 1; let allowed = SKILL_NAMES
  if (sl.cat === 'background') { allowed = b?.choose || []; if (b) notes.push(`${bg} also gives ${b.lore} and the ${b.feat} feat.`) }
  else if (sl.cat === 'int') count = intModAt(sl.level) - intModAt(sl.level - 1)
  else if (sl.cat === 'class') {
    const c = CLASS_SKILLS[cls]
    if (!c) return { count: 0, notes: ['Choose a class first.'], options: [] }
    // A fixed class skill you already have from elsewhere becomes one more free choice.
    const others = new Set([...(b?.skills || []), ...['sk:her', 'sk:bg'].flatMap((id) => slotById(id)?.value || [])])
    const doubled = c[0].filter((k) => others.has(k)).length
    count = c[1] + Math.max(0, intModAt(1)) + doubled
    notes.push(`${cls}: ${c[1]} + Intelligence modifier${doubled ? ` + ${doubled} for a skill you'd get twice` : ''}.`)
  }
  const got = SKILL_NAMES.filter((k) => have.rank(k))
  if (got.length) notes.push(`Already trained: ${got.map((k) => `${k} (${have.from(k) || 'skill increase'})`).join(', ')}.`)
  if (cx.variant !== 'C' && sl.cat !== 'background') allowed = [...allowed, ...(sl.value || []).filter((k) => k.endsWith(' Lore'))] // #669: Lores added here
  return { count: Math.max(0, count), notes, options: allowed.map((name) => ({ name, rank: have.rank(name), why: have.rank(name) && !(['background', 'heritage'].includes(sl.cat) && have.from(name) === cls) ? 'Already trained' : '', note: have.from(name) === cls && ['background', 'heritage'].includes(sl.cat) ? `${cls} trains it: you get another class pick` : '' })) }
}
const multiDone = (s) => { const i = skillOptions(s); return i.count > 0 && s.value.filter((x) => i.options.some((o) => o.name === x && !o.why)).length >= i.count }

// Whether `value` would finish this slot (used for the slot's status and for a choice not yet applied).
export function filled(s, value) {
  const t = { ...s, value }
  if (s.kind === 'spells' || s.kind === 'feature') return !!learnStatus(s.level)?.done
  if (s.kind === 'sub') { const by = slotById(s.grantedBy); return !!(by && subVal(by)) }
  if (s.kind === 'details') return !!state.ch?.details.name
  if (cx.variant === 'B' && s.kind === 'feat' && value && SUBS[value]) return !!state.ch?.subs[`${s.id}:${value}`] // B: the feat's own step holds its choice
  return s.kind === 'boost' ? complete(t, whoAt(s.level)) : ['skills', 'langs'].includes(s.kind) ? multiDone(t) : !!value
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
  const act = state.slots.filter((s) => s.level <= L && s.id !== exclude && !isDormant(s))
  const scores = scoresAt(act, L)
  const mods = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, Math.floor((v - 10) / 2)]))
  const feats = new Map()
  for (const s of act) if (s.kind === 'feat' && valAt(s, L)) feats.set(valAt(s, L), s)
  const gift = BACKGROUND_GRANTS[valAt(slotById('bg') || {}, L)]?.feat
  if (gift && !feats.has(gift)) feats.set(gift, slotById('bg'))
  const incs = (sk) => act.filter((s) => s.kind === 'skill' && valAt(s, L) === sk)
  const rank = skillsAt(L, exclude).rank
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
    const list = p.anySkill ? (p.anySkill[0] === 'any skill' ? SKILL_NAMES : p.anySkill) : [p.skill]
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
    if (need === 1 && ctx.rank(target) === 0) fixes.unshift({ label: `Open Trained skills (L1) to train ${target}`, run: () => (state.picking = 'train') })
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
  // #675 takes A and C: a pick whose rule is off still counts, flagged, with repairs.
  if (s.offBy && !dormantTake()) {
    const name = RULES[s.offBy].name; const key = s.offBy
    out.push({ ok: false, text: `${name} is off`, why: `this slot only exists with ${name} on`, fixes: [
      ...moveTargets(s, e?.lvl).slice(0, 2).map((t) => ({ label: `Move to ${targetLabel(t)}`, run: () => moveTo(s, t) })),
      { label: `Turn ${name} back on`, run: () => setRule(key, true) },
      { label: 'Remove this pick', danger: true, run: () => removePick(s) }] })
  }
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
const fitsCat = (cat, e) => ({ 'class-feat': ['class', 'archetype'], 'skill-feat': ['skill'], 'general-feat': ['general', 'skill'], 'ancestry-feat': ['ancestry'], 'free-archetype': ['archetype'], 'ancestry-paragon': ['ancestry'] }[cat] || []).includes(e.cat)

// Status of every slot, recomputed on any change. `shaky`: the pick is fine itself but leans on a flagged pick (the chain).
export const analysis = computed(() => {
  const out = {}
  for (const s of state.slots) {
    if (s.unsupported) { out[s.id] = { status: 'unsupported', problems: [] }; continue }
    if (isDormant(s)) { out[s.id] = { status: 'dormant', problems: [] }; continue } // #675 take B
    const v = valNow(s)
    const empty = !filled(s, s.kind === 'boost' || ['skills', 'langs'].includes(s.kind) ? s.value : v)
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
  s.imported = false; s.ack = null; delete s.unsupported; delete s.guessed
}
const describe = (sl, value, retrainAt) => (retrainAt ? `Retrain ${sl.label} (L${sl.level}) at level ${retrainAt}: ${value || 'cleared'}` : `${sl.label}${sl.level > 1 ? ' (L' + sl.level + ')' : ''}: ${Array.isArray(value) ? value.join(', ') || 'cleared' : value && typeof value === 'object' ? summary(Object.values(value).filter(Array.isArray).flat()) || 'cleared' : value || 'cleared'}`)

// The one entry point for changing a pick. Variant C asks first when the change has consequences or rewrites history.
export function requestChange(sl, value, opts = {}) {
  sl = slotById(sl.id)
  const rewrites = sl.level < state.level && (sl.value && typeof sl.value === 'object' ? Object.values(sl.value).flat().length : !!valNow(sl)) && !lv.guide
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
export function clearPick(sl) { requestChange(sl, sl.kind === 'boost' ? {} : ['skills', 'langs'].includes(sl.kind) ? [] : null) }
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
ops.sync = syncGrants; ops.statsNow = statsNow; ops.statDeltas = statDeltas // #675
