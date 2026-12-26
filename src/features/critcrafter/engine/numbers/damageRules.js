// DamageDice and DamageAlteration elements against one Strike: its die after them, the dice they add, and those that
// hold only in some situation.
import { inject, injectPredicate } from '../rules/inject.js'
import { test } from '../rules/predicate.js'
import { evaluate } from '../rules/formula.js'
import { stepDie } from './alter.js'

const faces = (size) => (size ? Number(String(size).slice(1)) || null : null)

/** `w`: a Strike as strikes.js reads it. Returns { number, faces, type, extra: [dice], situational: [lines] }. */
export function damageRules(actor, w, selectors) {
  const own = { number: w.faces ? w.dice : 0, faces: w.faces, type: w.type }
  const extra = []
  const situational = []
  const options = actor.options.with(w.options, w.numbers)
  const read = ({ rule, inst }) => {
    const injection = { inst, actor: actor.data }
    const named = [rule.selectors ?? rule.selector].flat().map((s) => inject(s, injection))
    if (!named.some((s) => selectors.includes(s))) return null
    const holds = test(injectPredicate(rule.predicate, injection), options)
    const read = (v) => { const x = inject(v, injection); return typeof x === 'string' ? evaluate(x, w.lookup) ?? x : x }
    return holds === false ? null : { holds, read, name: rule.label && !/^PF2E\./.test(rule.label) ? rule.label : inst.entry.name }
  }

  for (const each of actor.damageDice || []) {
    const { rule } = each
    const found = read(each)
    if (!found) continue
    const { holds, name } = found
    const o = rule.override
    const count = rule.diceNumber === undefined ? 0 : found.read(rule.diceNumber)
    const size = faces(found.read(rule.dieSize))
    const type = found.read(rule.damageType) || null
    if (holds === null) {
      const what = o ? 'changes the damage die' : `${typeof count === 'number' ? count || 1 : 1}${size ? `d${size}` : ' die'}${type ? ` ${type}` : ''}`
      situational.push({ label: `${name}: ${what}`, value: 0, type: 'untyped' })
    } else if (o) {
      if (own.faces && (o.upgrade || o.downgrade)) own.faces = stepDie(own.faces, o.upgrade ? 1 : -1)
      if (o.dieSize || o.diceFaces) own.faces = faces(o.dieSize || o.diceFaces)
      if (o.damageType) own.type = found.read(o.damageType) || own.type
      if (o.diceNumber) own.number = found.read(o.diceNumber)
    } else if (typeof count === 'number' && count > 0) {
      extra.push({ number: count, faces: size || w.faces, bonus: 0, type: type || w.type, from: name, ...(['persistent', 'splash'].includes(rule.category) ? { category: rule.category } : {}), ...(rule.critical ? { critical: true } : {}), slug: rule.slug })
    }
  }

  for (const each of actor.damageAlterations || []) {
    const { rule } = each
    const found = read(each)
    if (!found || rule.property === 'tags') continue
    const value = found.read(rule.value)
    if (found.holds === null) {
      // Dice of another element that become more or fewer in some moment (a second or third hit) are named with their size.
      const die = rule.property === 'dice-number' && typeof value === 'number' && (actor.damageDice || []).find((x) => x.rule.slug === rule.slug)?.rule.dieSize
      situational.push({ label: die ? `${found.name}: ${value}${die}` : `${found.name}: changes the damage`, value: 0, type: 'untyped' })
      continue
    }
    for (const dice of rule.slug && rule.slug !== 'base' ? extra.filter((x) => x.slug === rule.slug) : [own]) {
      const next = (now) => (rule.mode === 'upgrade' ? Math.max(now || 0, value) : rule.mode === 'downgrade' ? Math.min(now ?? value, value) : rule.mode === 'add' ? (now || 0) + value : value)
      if (rule.property === 'damage-type' && typeof value === 'string') dice.type = value
      if (rule.property === 'dice-number' && typeof value === 'number') dice.number = next(dice.number)
      if (rule.property === 'dice-faces') dice.faces = next(dice.faces)
    }
  }
  return { ...own, extra: extra.filter((x) => !x.critical), situational: [...situational, ...extra.filter((x) => x.critical).map((x) => ({ label: `${x.from}: ${x.number}d${x.faces} ${x.type} on a critical hit`, value: 0, type: 'untyped' }))] }
}
