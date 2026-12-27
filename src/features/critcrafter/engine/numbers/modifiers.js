// The FlatModifiers that count toward one statistic, with their adjustments, sorted into what always counts and what depends on the moment.
import { applies } from './actor.js'
import { evaluate } from '../rules/formula.js'
import { whenText } from '../text/when.js'
import { ATTRIBUTE_LABEL } from '../text/labels.js'

/** One of the engine's own lines with a `slug`, after the AdjustModifiers that name it. A suppressed one stays, struck. */
export function adjusted(actor, line, selectors, options = [], numbers = () => null) {
  if (!line.slug) return line
  let out = line
  for (const a of actor.adjustments.filter((x) => x.slug === line.slug && x.selectors.some((s) => selectors.includes(s))).sort((x, y) => x.order - y.order)) {
    if (applies(actor, a, options, numbers) !== true) continue
    const value = a.change(out.value)
    if (value !== out.value) out = { ...out, value, label: `${line.label} (${a.source})` }
  }
  return out
}

/**
 * @param stat { selectors, options, numbers(term), lookup(path)?, damageType? }: `lookup` answers "weapon.system.damage.dice"
 * @returns {{ lines: Line[], situational: Line[], extra: object[] }} `extra`: damage that isn't part of the hit's own (another type, splash, persistent)
 */
export function modifiersFor(actor, { selectors, options, numbers, lookup = () => null, damageType }) {
  const out = { lines: [], situational: [], extra: [] }
  const asked = actor.options.with(options, numbers)
  const defence = selectors.some((s) => s === 'ac' || s === 'saving-throw')
  const whenOf = (label, ...predicates) => {
    const said = [...new Set(predicates.map((p) => whenText(p, asked, defence, label)).filter(Boolean))].join(' and ')
    return said ? { when: said } : {}
  }
  const mine = (x) => x.selectors.some((s) => selectors.includes(s))
  const adjustments = actor.adjustments.filter(mine).sort((a, b) => a.order - b.order)
  for (const m of actor.modifiers) {
    if (!mine(m)) continue
    const given = m.formula ? evaluate(m.formula, lookup) : m.value
    if (given === null) continue
    const answer = applies(actor, m, options, numbers)
    if (answer === false) continue
    // A line that depends on the moment is worked out as in that moment: what an instinct makes of Rage, while raging.
    const then = answer === null ? [...options, ...[m.predicate || []].flat().filter((p) => typeof p === 'string')] : options
    const tagged = (m.tags || []).map((t) => `modifier:tag:${t}`)
    const its = adjustments.filter((a) => a.slug === m.slug).map((a) => ({ a, holds: applies(actor, a, [...then, ...tagged], numbers) }))
    /** The value with every adjustment that holds, and those of one `source` that might. */
    const worked = (source) => its.reduce((v, { a, holds }) => (holds === true || (holds === null && a.source === source) ? a.change(v) : v), given)
    const value = worked(null)
    const label = its.reduce((l, { a, holds }) => (holds === true && a.label) || l, m.label)
    const maybe = [...new Set(its.filter((x) => x.holds === null).map((x) => x.a.source))]
    if (!value && m.type !== 'ability' && !m.keepZero) continue
    const line = { label, value, type: m.type, entry: m.entry, slug: m.slug, modifier: true, ...(m.cursed ? { cond: 'cursebound', roots: ['cursebound'] } : {}), ...(m.note && m.note !== label ? { note: m.note } : {}) }
    const apart = m.category || (m.damageType && damageType && m.damageType !== damageType)
    const what = [m.category === 'persistent' && 'persistent', m.damageType, m.category === 'splash' && 'splash', m.critical && 'on a critical hit'].filter(Boolean).join(' ')
    const depends = () => { for (const source of maybe) if (worked(source) !== value) { const { a } = its.find((x) => x.a.source === source && x.holds === null); out.situational.push({ ...line, label: source, value: worked(source) - value, dependsOn: a.entry, ...whenOf(source, answer === null ? m.predicate : null, a.predicate) }) } }
    if (answer === null || m.critical) {
      // What the same entry takes away in that moment: a bonus that is "instead of" another line.
      const replaces = answer === null ? adjustments.filter((a) => a.entry === m.entry && a.slug !== m.slug && applies(actor, a, options, numbers) !== true && applies(actor, a, then, numbers) === true) : []
      out.situational.push({ ...line, ...(answer === null ? whenOf(label, m.predicate) : {}), ...(replaces.length ? { replaces } : {}), label: [label, m.ability && m.type === 'ability' ? `(${ATTRIBUTE_LABEL[m.ability]} instead)` : what && `(${what})`].filter(Boolean).join(' ') })
      depends()
      continue
    }
    if (apart) out.extra.push({ number: 0, faces: null, bonus: value, type: m.damageType || damageType, ...(m.category ? { category: m.category } : {}), from: label })
    else out.lines.push(m.type === 'ability' ? { ...line, label: `${ATTRIBUTE_LABEL[m.ability] || ''} (${label})`.trim() } : line)
    depends()
  }
  return out
}
