// #704: what the two files say about an item's runes, and reading them back.
// - Native (#681 shape): runes as numbers, `property` as an ordered list of refs, the active ones first. Dormancy is not
//   stored: the first N (slots) are active. Potency is the item's own even under automatic bonus progression.
// - Pathbuilder: every property rune in the same order, so a tool that keeps the first N (Foundry) keeps the right ones.
//   Pathbuilder has no dormancy and counts them all. `extraDamage` and `display` carry only the active ones. Under automatic
//   bonus progression `pot`, `str` and `res` are the level's values, as Pathbuilder writes them (#680).
// Field names and rune spellings follow the real captures (#678); fields that have nothing to do with runes are left out.
import { abpAt } from '../../engine/index.js'
import { RUNES } from './runeData.js'
import { itemInfo } from '../gear/catalog.js'
import { kindOf, baseName, energyOf, propStatus, activeProps } from './runeRules.js'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const cap = (s) => s.replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase())
const STR = ['', 'striking', 'greaterStriking', 'majorStriking']
const RES = ['', 'resilient', 'greaterResilient', 'majorResilient']

export function nativeItem(it) {
  const k = kindOf(it); const r = it.runes || {}
  const out = { uid: it.uid, item: { id: 'item:' + slug(itemInfo(it.id)?.name || it.name), name: itemInfo(it.id)?.name || it.name }, qty: it.qty || 1 }
  if (it.nick) out.nickname = it.nick
  if (k === 'shield' && r.reinf) out.runes = { reinforcing: r.reinf }
  if ((k === 'weapon' || k === 'armor') && (r.pot || r.str || r.props?.length)) {
    out.runes = { potency: r.pot || 0, [k === 'weapon' ? 'striking' : 'resilient']: r.str || 0, property: (r.props || []).map((p) => ({ id: 'rune:' + slug(baseName(p)), name: baseName(p), ...(energyOf(p) ? { selections: { damageType: energyOf(p) } } : {}) })) }
  }
  return out
}
export const nativeProps = (o) => (o.runes?.property || []).map((p) => p.name + (p.selections?.damageType ? ` (${p.selections.damageType})` : ''))

// "Greater flaming" is "Flaming (Greater)"; "Greater energy-resistant (cold)" is "Energy Resistant (Greater) - Cold".
function pbName(p) {
  const e = energyOf(p); const g = /^Greater /.test(p)
  return cap(baseName(p).replace(/^Greater /, '').replace('nergy-resistant', 'nergy Resistant')) + (g ? ' (Greater)' : '') + (e ? ' - ' + cap(e) : '')
}
function fromPb(s, k) {
  const [, base, g, e] = s.match(/^(.*?)( \(Greater\))?(?: - (\w+))?$/)
  const want = ((g ? 'greater ' : '') + base).toLowerCase().replace('energy resistant', 'energy-resistant')
  return (RUNES[k].props.find((x) => x.name.toLowerCase() === want)?.name || base) + (e ? ` (${e.toLowerCase()})` : '')
}
export function pbRow(it, st) {
  const k = kindOf(it); const r = it.runes; const a = st.abp ? abpAt(st.level) : null
  const pot = a ? (k === 'weapon' ? a.attack : a.defense) : r.pot || 0
  const tier = a ? (k === 'weapon' ? a.dice - 1 : a.save) : r.str || 0
  const act = activeProps(it, st)
  const fund = [pot ? '+' + pot + (k === 'armor' ? ' Armor' : '') : '', tier ? cap(['', '', ' (Greater)', ' (Major)'].map((x) => (k === 'weapon' ? 'Striking' : 'Resilient') + x)[tier]) : '']
  const row = { name: itemInfo(it.id)?.name || it.name, qty: 1, pot, [k === 'weapon' ? 'str' : 'res']: (k === 'weapon' ? STR : RES)[tier], display: it.nick || [...fund, ...act.map((x) => pbName(x.name)), it.name].filter(Boolean).join(' '), runes: r.props.map(pbName) }
  if (k === 'weapon') row.extraDamage = act.filter((x) => x.def?.dmg).map((x) => cap(x.def.dmg).replace(/D6/i, 'd6'))
  return row
}

/** Parse a file's text again and say which runes it makes active: the first N, N being the item's slots after reading. */
export function readBack(it, text, kind, st) {
  const o = JSON.parse(text); const k = kindOf(it)
  const runes = kind === 'native' ? { pot: o.runes.potency, props: nativeProps(o) } : { pot: o.pot, props: o.runes.map((x) => fromPb(x, k)) }
  const ps = propStatus({ ...it, runes: { ...it.runes, ...runes } }, st)
  const names = (d) => ps.filter((x) => (x.status === 'dormant') === d).map((x) => x.name)
  const now = propStatus(it, st)
  return { active: names(false), dormant: names(true), same: JSON.stringify(ps.map((x) => [x.name, x.status])) === JSON.stringify(now.map((x) => [x.name, x.status])) }
}
