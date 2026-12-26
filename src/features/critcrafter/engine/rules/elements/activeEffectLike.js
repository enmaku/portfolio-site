// Foundry's ActiveEffectLike: change one value of the actor data ("system.skills.arcana.rank"). Applied by mode in Foundry's
// order (multiply, add, downgrade, upgrade, override) unless the rule names its own priority.
import { getPath, setPath } from '../paths.js'
import { inject, injectPredicate } from '../inject.js'
import { test } from '../predicate.js'
import { evaluate, isFormula } from '../formula.js'

const PRIORITY = { multiply: 10, add: 20, subtract: 20, remove: 20, downgrade: 30, upgrade: 40, override: 50 }
const MODES = {
  add: (now, v) => (Array.isArray(now) ? [...now, v] : typeof now === 'number' || now === undefined ? (typeof v === 'number' ? (now || 0) + v : [v]) : now),
  subtract: (now, v) => (now || 0) - v,
  multiply: (now, v) => (now || 0) * v,
  upgrade: (now, v) => Math.max(now || 0, v),
  downgrade: (now, v) => Math.min(now || 0, v),
  override: (now, v) => v,
  remove: (now, v) => (Array.isArray(now) ? now.filter((x) => x !== v) : now),
}

const ANSWER = 'item.flags.system.rulesSelections.'
/** Formulas inside a value (an object's fields too) worked out. They may name the entry's own answers ("@item.flags.system.rulesSelections.rank"). */
function resolve(value, actor, inst) {
  if (typeof value === 'string' && isFormula(value)) return evaluate(value, (path) => (path.startsWith(ANSWER) ? getPath(inst.selected, path.slice(ANSWER.length)) : actor.lookup(path))) ?? undefined
  if (value && typeof value === 'object' && !Array.isArray(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, actor, inst)]))
  return value
}

export default {
  priority: (rule) => rule.priority ?? PRIORITY[rule.mode] ?? 50,
  apply({ actor, rule, inst, injection }) {
    let path = inject(rule.path, injection)
    const value = resolve(inject(rule.value, injection), actor, inst)
    if (!path || value === undefined || !MODES[rule.mode]) return
    if (test(injectPredicate(rule.predicate, injection), actor.options) !== true) return
    // A skill named without its field means its rank (Officer's Education).
    if (typeof value === 'number' && /^system\.skills\.[^.]+$/.test(path)) path += '.rank'
    const before = getPath(actor.data, path)
    const next = MODES[rule.mode](before, value)
    setPath(actor.data, path, next)
    // A path the entry spells out is a fixed training; one it asks the player for isn't.
    actor.noteRank(path, next, before, { inst, fixed: !rule.path.includes('{') || ['ancestry', 'heritage', 'background', 'class'].includes(inst.entry.category) })
  },
}
