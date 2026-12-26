// (#673 rune editing). Pure rune rules over the toy catalogue: no store import, so the engine
// (store/engine.js) can use it without a cycle. Rules from the rune research (#672), toy numbers.
//
// - Property-rune slots = the potency rune's value; under automatic bonus progression, the ABP potency bonus (owner).
// - Runes past the slot count stay on the item, dormant (GM Core p. 225); the order of the list says which: the first
//   N are active. The user changes which ones by reordering (or "Make active", which swaps).
// - Only the highest-level copy of the same rune applies; Energy-resistant once per damage type.
// - Shields take only a reinforcing rune. Specific magic items take no property runes (warn and allow).
import { RUNES, abpAt } from '../gear/gearData.js'
import { itemInfo } from '../gear/catalog.js'

export const kindOf = (it) => {
  if (!it) return null
  if (it.kind === 'runestone') return 'stone'
  const c = itemInfo(it.id) || {}
  return c.weapon ? 'weapon' : c.armor ? 'armor' : c.shield ? 'shield' : null
}
export const takesRunes = (it) => ['weapon', 'armor', 'shield'].includes(kindOf(it)) && !it.unsupported
export const baseName = (p) => p.replace(/ \((\w+)\)$/, '')
export const energyOf = (p) => (p.match(/ \((\w+)\)$/) || [])[1] || null
export const runeDef = (k, p) => (RUNES[k]?.props || []).find((r) => r.name === baseName(p))
export const isSpecific = (it) => !!itemInfo(it.id)?.specific
export const fundName = (k, slot, v) => (v ? RUNES[k]?.[slot]?.[v]?.name : '')
export const FUND = { weapon: [['pot', 'Potency'], ['str', 'Striking']], armor: [['pot', 'Potency'], ['str', 'Resilient']], shield: [['reinf', 'Reinforcing']] }

/** Property-rune slots: potency, or ABP potency when ABP is on. */
export function slotCount(it, st) {
  const k = kindOf(it)
  if (k !== 'weapon' && k !== 'armor') return 0
  if (st.abp) { const a = abpAt(st.level); return k === 'weapon' ? a.atk : a.def }
  return it.runes?.pot || 0
}

/** Each property rune with its status: active, dormant (no slot) or outranked (a higher copy applies). */
export function propStatus(it, st) {
  const k = kindOf(it); const n = slotCount(it, st)
  const out = (it.runes?.props || []).map((name, i) => ({ name, i, def: runeDef(k, name), status: i < n ? 'active' : 'dormant' }))
  const key = (x) => (x.def?.base || baseName(x.name)) + (x.def?.energy ? '|' + energyOf(x.name) : '')
  for (const x of out) {
    if (x.status !== 'active') continue
    // A higher-level copy wins; between equal copies (Flaming twice) the first in the list applies.
    const lv = (z) => z.def?.lvl || 0
    const better = out.find((y) => y !== x && y.status === 'active' && key(y) === key(x) && (lv(y) > lv(x) || (lv(y) === lv(x) && y.i < x.i)))
    if (better) { x.status = 'outranked'; x.by = better.name }
  }
  return out
}
export const activeProps = (it, st) => propStatus(it, st).filter((x) => x.status === 'active')
export const statusNote = (x) => (x.status === 'dormant' ? 'Dormant: no property-rune slot' : x.status === 'outranked' ? (x.by === x.name ? 'Not counted: a second copy of the same rune' : `Not counted: ${x.by} applies`) : '')

/** Why a property rune can't go on this item ('' when it can). Usage lines are toy versions of Foundry's usage values. */
export function usageWhy(it, r) {
  const c = itemInfo(it.id) || {}
  if (!r.usage) return ''
  if (r.usage === 'thrown' && !(c.weapon?.traits || []).some((t) => t.startsWith('thrown'))) return 'Thrown weapons only'
  if (r.usage === 'melee' && !c.weapon?.melee) return 'Melee weapons only'
  if (r.usage === 'piercing or slashing melee' && !(c.weapon?.melee && /[PS]/.test(c.weapon.type))) return 'Piercing or slashing melee weapons only'
  if (r.usage === 'light, medium or heavy armor' && c.armor?.cat === 'unarmored') return 'Not on clothing: light, medium or heavy armor only'
  return ''
}

/** Shield numbers with the reinforcing rune (adds, up to the rune's caps). */
export function shieldStats(g) {
  const r = RUNES.shield.reinf[g.runes?.reinf || 0]
  const c = itemInfo(g.id)?.shield || { hardness: g.hardness, hp: g.maxHp, bt: g.bt }
  if (!r) return { hardness: c.hardness, maxHp: c.hp, bt: c.bt, rune: null }
  const maxHp = Math.min(c.hp + r.hp, r.maxHp)
  return { hardness: Math.min(c.hardness + r.hard, r.maxHard), maxHp, bt: Math.floor(maxHp / 2), rune: r }
}

/** Resistances from the worn armor's active Energy-resistant runes: highest per type. */
export function resistances(armor, st) {
  if (!armor) return []
  const best = {}
  for (const x of activeProps(armor, st)) {
    if (!x.def?.energy) continue
    const t = energyOf(x.name); if (!t) continue
    if (!best[t] || best[t].v < x.def.resist) best[t] = { type: t, v: x.def.resist, from: x.name }
  }
  return Object.values(best)
}

/** An item's value and level with its runes (GM Core: the base item's price plus every rune's; its level is the highest
 * of the base item and its runes). Dormant and not-counted runes are still etched, so they count (owner). Fundamental
 * runes set aside by automatic bonus progression don't (owner). A runestone counts the rune it holds.
 * Returns { cp, level, lines: [{ label, cp, lvl }] } for one item (quantity not included). */
export function itemValue(it, st) {
  const c = itemInfo(it.id) || {}
  const lines = [{ label: c.name || it.name, cp: c.price || 0, lvl: c.lvl || 0, base: true }]
  const k = kindOf(it)
  const add = (label, r) => { if (r) lines.push({ label, cp: r.price, lvl: r.lvl }) }
  if (k === 'stone' && it.stone) {
    const s = it.stone
    add(`${s.slot === 'props' ? s.value : RUNES[s.k][s.slot][s.value].name} (held)`, s.slot === 'props' ? runeDef(s.k, s.value) : RUNES[s.k][s.slot][s.value])
  } else if (k === 'shield') {
    add(RUNES.shield.reinf[it.runes?.reinf || 0]?.name, RUNES.shield.reinf[it.runes?.reinf || 0])
  } else if (k === 'weapon' || k === 'armor') {
    for (const [slot] of FUND[k]) { const v = it.runes?.[slot]; if (v && !st.abp) add(RUNES[k][slot][v].name, RUNES[k][slot][v]) }
    for (const x of propStatus(it, st)) add(x.name + (x.status === 'dormant' ? ' (dormant)' : x.status === 'outranked' ? ' (not counted)' : ''), x.def)
  }
  return { cp: lines.reduce((t, l) => t + l.cp, 0), level: Math.max(...lines.map((l) => l.lvl)), lines }
}
