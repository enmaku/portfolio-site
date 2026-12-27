// A number's row on the sheet: its lines and the total. The engine's lines already have what conditions do; a toy number gets it here, from
// the engine, by the names it is known by (its `selectors`).
import { state } from './state.js'
import { conditioned } from '../../engine/index.js'
import { condColor } from '../conditions/conditions.js'

/** The engine's lines as a row's. */
export const line = ({ label, value, type, struck, note, custom, cond, roots }) => ({ label, v: value, type, ...(struck ? { struck, note } : {}), ...(custom ? { override: true, note } : {}), ...(cond ? { cond, roots, color: condColor({ id: cond }) } : {}) })
// A line that only says what something does (`text`, or no amount at all: Sneak Attack's dice, critical specialization's sentence) keeps its
// words; one worth a number says how much, and of what type.
export const situational = ({ label, value, type, text, when, cond, roots = [] }) => {
  const said = text || !value ? label : `${label}: ${value >= 0 ? '+' : ''}${value}${type === 'untyped' ? '' : ` ${type}`}`
  return { label: when ? `${said} ${when}` : said, roots, ...(cond ? { cond } : {}) }
}

/** Toy lines with the conditions on a number known by `selectors`: { lines, situational, condDelta }. */
export function withConditions(parts, selectors, applied, level) {
  const done = conditioned(parts.map(({ v, ...p }) => ({ ...p, value: v })), selectors, applied, level)
  return { lines: done.lines.map((l) => (l.cond ? line(l) : (({ value, ...p }) => ({ ...p, v: value }))(l))), situational: done.situational.map(situational), condDelta: done.delta }
}

/** A Speed, the land one or another kind, a character's or a pet's, is a distance in feet: it reads unsigned and with its unit. */
const SPEED = /(^|:)speed(:|$)/
/** The other flat numbers: AC, HP, DCs. A bonus (saves, Perception) is signed. */
const FLAT = /(^|:)(ac|hp|class-dc)$|^spell-dc:/

/** Collects rows. */
export function rowBuilder(level) {
  const rows = []; const byKey = {}
  /** `selectors`: what a toy number is known by (none for the engine's). `who`: whose conditions act on it. `parts`: lines { label, v, struck?, note?, type? }. */
  function add(key, label, parts, extra = {}, selectors = null, who = 'self') {
    const custom = who === 'self' ? state.overrides.filter((o) => o.stat === key && !parts.some((p) => p.override)) : [] // a toy number's; the engine lists its own
    const own = [...parts, ...custom.map((o) => ({ label: o.label || 'Custom modifier', v: o.delta, override: true }))]
    const cond = selectors ? withConditions(own, selectors, state.conds[who] || [], level) : null
    const lines = cond?.lines || own
    const { situational: listed = [], condDelta = cond?.condDelta || 0, ...rest } = extra
    const all = [...listed, ...(cond?.situational || [])]
    const behind = lines.filter((l) => l.cond)
    // The condition changing the number most.
    const top = behind.filter((l) => !l.struck).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0]
    // #878: a custom modifier is one of the row's own lines; every surface marks it, not the saves and skills alone.
    const changed = lines.some((l) => l.override)
    const row = {
      key, label, value: lines.filter((l) => !l.struck).reduce((t, p) => t + p.v, 0), lines, situational: all, condDelta,
      condIds: new Set([...behind, ...all].flatMap((x) => x.roots || [])), condColor: top ? top.color : null, condTopId: top ? top.cond : null,
      selectors, parts: own, who, flat: FLAT.test(key) || SPEED.test(key), ...(SPEED.test(key) ? { unit: 'ft' } : {}), custom: changed, ...rest,
    }
    rows.push(row); byKey[key] = row
    return row
  }
  return { rows, byKey, add }
}
