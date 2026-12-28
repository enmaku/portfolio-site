// DamageDice and DamageAlteration elements against one Strike: its die after them, the dice they add, and those that
// hold only in some situation.
import { inject, injectPredicate } from '../rules/inject.js'
import { test } from '../rules/predicate.js'
import { evaluate } from '../rules/formula.js'
import { whenText } from '../text/when.js'
import { lookupFor } from '../rules/fact.js'
import { stepDie } from './alter.js'

const faces = (size) => (size ? Number(String(size).slice(1)) || null : null)

/** `w`: a Strike as strikes.js reads it. Returns { number, faces, type, extra: [dice], situational: [lines] }. */
export function damageRules(actor, w, selectors) {
  const own = { number: w.faces ? w.dice : 0, faces: w.faces, type: w.type }
  const extra = []
  const situational = []
  const options = actor.options.with(w.options, w.numbers)
  // `die`: the die being altered, by its slug ("base" for the weapon's own), for a predicate that asks which it is.
  const read = ({ rule, inst }, die) => {
    const injection = { inst, actor: actor.data }
    const named = [rule.selectors ?? rule.selector].flat().map((s) => inject(s, injection))
    if (!named.some((s) => selectors.includes(s))) return null
    let asked = options
    if (die) { asked = options.with([`dice:slug:${die}`]); asked.close('dice:slug:') }
    const holds = test(injectPredicate(rule.predicate, injection), asked)
    const read = (v) => { const x = inject(v, injection); return typeof x === 'string' ? evaluate(x, (path) => w.lookup(path) ?? (path.startsWith('item.') ? lookupFor(actor, inst)(path) : null)) ?? x : x }
    return holds === false ? null : { holds, read, ...(holds === null ? { when: whenText(injectPredicate(rule.predicate, injection), asked) } : {}), name: rule.label && !/^PF2E\./.test(rule.label) ? rule.label : inst.entry.name }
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
      situational.push({ label: `${name}: ${what}`, value: 0, type: 'untyped', when: found.when })
    } else if (o) {
      if (own.faces && (o.upgrade || o.downgrade)) own.faces = stepDie(own.faces, o.upgrade ? 1 : -1)
      if (o.dieSize || o.diceFaces) own.faces = faces(o.dieSize || o.diceFaces)
      if (o.damageType) own.type = found.read(o.damageType) || own.type
      if (o.diceNumber) own.number = found.read(o.diceNumber)
    } else if (typeof count === 'number' && count > 0) {
      // A die added on a critical hit for the fatal trait is the fatal die.
      const fatal = rule.critical && !size && JSON.stringify(rule.predicate || []).includes('item:trait:fatal') ? faces(w.fatal) : null
      extra.push({ number: count, faces: size || fatal || w.faces, bonus: 0, type: type || w.type, from: name, ...(['persistent', 'splash'].includes(rule.category) ? { category: rule.category } : {}), ...(rule.critical ? { critical: true } : {}), slug: rule.slug })
    }
  }

  for (const each of actor.damageAlterations || []) {
    const { rule } = each
    if (rule.property === 'tags') continue
    const asks = JSON.stringify(rule.predicate || []).includes('dice:slug:')
    const targets = rule.slug && rule.slug !== 'base' ? extra.filter((x) => x.slug === rule.slug) : asks && !rule.slug ? [own, ...extra] : [own]
    const answers = asks ? targets.map((dice) => [dice, read(each, dice === own ? 'base' : dice.slug)]) : targets.map((dice) => [dice, read(each)])
    // A change to dice that only come in some moment is named even when no die is here to take it.
    const unsure = (asks ? answers : [[null, read(each)]]).find(([, found]) => found && found.holds === null)
    if (unsure) {
      // Dice of another element that become more or fewer in some moment (a second or third hit) are named with their size.
      const value = unsure[1].read(rule.value)
      const die = rule.property === 'dice-number' && typeof value === 'number' && (actor.damageDice || []).find((x) => x.rule.slug === rule.slug)?.rule.dieSize
      situational.push({ label: die ? `${unsure[1].name}: ${value}${die}` : `${unsure[1].name}: changes the damage${rule.property === 'dice-faces' ? ' die' : ''}`, value: 0, type: 'untyped', when: unsure[1].when })
    }
    for (const [dice, found] of answers) {
      if (!found || found.holds !== true) continue
      const value = found.read(rule.value)
      const next = (now) => (rule.mode === 'upgrade' ? Math.max(now || 0, value) : rule.mode === 'downgrade' ? Math.min(now ?? value, value) : rule.mode === 'add' ? (now || 0) + value : value)
      if (rule.property === 'damage-type' && typeof value === 'string') dice.type = value
      if (rule.property === 'dice-number' && typeof value === 'number') dice.number = next(dice.number)
      // Without a value, an upgrade or downgrade is one step of the die (Gunslinging Legend: Slinger's Precision to d6).
      if (rule.property === 'dice-faces') dice.faces = value === undefined ? stepDie(dice.faces, rule.mode === 'downgrade' ? -1 : 1) : next(dice.faces)
    }
  }
  return { ...own, extra: extra.filter((x) => !x.critical), situational: [...situational, ...extra.filter((x) => x.critical).map((x) => ({ label: `${x.from}: ${x.number}d${x.faces} ${x.type} on a critical hit`, value: 0, type: 'untyped' }))] }
}
