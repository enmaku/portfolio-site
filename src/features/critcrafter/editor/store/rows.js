// A number's row on the sheet: its lines, with the lines conditions add (#666, toy until the condition ticket), and the total.
import { state } from './state.js'
import { linesFor, condColor } from '../conditions/conditions.js'

/** The engine's lines as a row's. */
export const line = ({ label, value, type, struck, note, custom }) => ({ label, v: value, type, ...(struck ? { struck, note } : {}), ...(custom ? { override: true, note } : {}) })
export const situational = ({ label, value, type }) => ({ label: `${label}: ${value >= 0 ? '+' : ''}${value}${type === 'untyped' ? '' : ` ${type}`}`, roots: [] })

/** What kind of number this is, so conditions know whether they apply. */
export const target = (kind, abil, ...tags) => ({ kind, abil, tags })

/** Collects rows. `activeBy`: the conditions in effect per creature. */
export function rowBuilder(activeBy, level) {
  const rows = []; const byKey = {}
  /** `who`: whose conditions act on it. `parts`: lines { label, v, struck?, note?, type? }. */
  function add(key, label, parts, extra = {}, aim = null, who = 'self', ctx = { level }) {
    const custom = who === 'self' ? state.overrides.filter((o) => o.stat === key && !parts.some((p) => p.override)) : [] // a toy number's; the engine lists its own
    const cl = aim ? linesFor(aim, activeBy[who], ctx) : { winners: [], losers: [], situational: [], delta: 0 }
    const lines = [...parts, ...custom.map((o) => ({ label: o.label || 'Custom modifier', v: o.delta, override: true })),
      ...cl.winners.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, color: condColor({ id: w.cond }) })),
      ...cl.losers.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, struck: true, note: `doesn't stack with ${w.beatenBy}` }))]
    // Colour of the number: the condition with the biggest winning line (CondNum cycles when several act on it).
    const top = [...cl.winners].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0]
    const { situational = [], ...rest } = extra
    const row = {
      key, label, value: lines.filter((l) => !l.struck).reduce((t, p) => t + p.v, 0), lines, situational: [...situational, ...cl.situational], condDelta: cl.delta,
      condIds: new Set([...cl.winners, ...cl.losers, ...cl.situational].flatMap((x) => x.roots)), condColor: top ? condColor({ id: top.cond }) : null, condTopId: top ? top.cond : null,
      condCount: new Set(cl.winners.map((w) => w.cond)).size, target: aim, who, flat: !!aim && ['ac', 'dc', 'maxhp', 'speed'].includes(aim.kind), ...rest,
    }
    rows.push(row); byKey[key] = row
    return row
  }
  return { rows, byKey, add }
}
