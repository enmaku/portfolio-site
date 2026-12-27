// Foundry's ActiveEffectLike: change one value of the actor data ("system.skills.arcana.rank"). Applied by mode in Foundry's
// order (multiply, add, downgrade, upgrade, override) unless the rule names its own priority.
import { getPath, setPath } from '../paths.js'
import { inject, injectPredicate } from '../inject.js'
import { evaluate, isFormula } from '../formula.js'
import { holds, lookupFor } from '../fact.js'
import { test } from '../predicate.js'
import { loreId, words } from '../../text/labels.js'

const PRIORITY = { multiply: 10, add: 20, subtract: 20, remove: 20, downgrade: 30, upgrade: 40, override: 50 }
// Paths with no field of their own on the sheet, said in the rules' words when play decides them.
const PLAIN = { 'system.initiative.tiebreakPriority': 'You go first when you tie an initiative roll' }
const MODES = {
  add: (now, v) => (Array.isArray(now) ? [...now, v] : typeof now === 'number' || now === undefined ? (typeof v === 'number' ? (now || 0) + v : [v]) : now),
  subtract: (now, v) => (now || 0) - v,
  multiply: (now, v) => (now || 0) * v,
  upgrade: (now, v) => Math.max(now || 0, v),
  downgrade: (now, v) => Math.min(now || 0, v),
  override: (now, v) => v,
  remove: (now, v) => (Array.isArray(now) ? now.filter((x) => x !== v) : now),
}

/** Formulas inside a value (an object's fields too) worked out. */
function resolve(value, actor, inst) {
  if (typeof value === 'string' && isFormula(value)) return evaluate(value, lookupFor(actor, inst)) ?? undefined
  if (value && typeof value === 'object' && !Array.isArray(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, actor, inst)]))
  return value
}

/** "parent:…" is the entry that has the rule, "parent:granter:…" the one that gave it (a gate a threshold opens). */
function parentage(inst) {
  const slug = (e) => e?.entry.id.split(':')[1]
  return [[`parent:`, slug(inst)], [`parent:granter:`, slug(inst.parent)]].flatMap(([p, s]) => (s ? [`${p}${s}`, `${p}slug:${s}`] : []))
}

function applies(ctx, path, value) {
  const { actor, rule, inst, injection } = ctx
  const predicate = injectPredicate(rule.predicate, injection)
  const asks = JSON.stringify(predicate || [])
  // What an Elemental Blast is, is worked out as when it is made: with the kinetic aura active, and in no battle form.
  const blast = path.startsWith('flags.system.kineticist.elementalBlast.')
  if (!blast && !asks.includes('parent:')) return holds(ctx, PLAIN[path] ?? `${path.split('.').slice(1).join(' ')}: ${typeof value === 'object' ? 'changed' : value}`)
  const options = actor.options.with([...parentage(inst), ...(blast ? ['self:effect:kinetic-aura'] : [])])
  options.close('parent:')
  options.close('battle-form')
  return test(predicate, options) === true
}

export default {
  priority: (rule) => rule.priority ?? PRIORITY[rule.mode] ?? 50,
  // Crafting slots and vials follow skill ranks, which this level's increases still change.
  late: (rule) => /^system\.(crafting|resources\.versatileVials|build\.languages)\./.test(rule.path),
  apply(ctx) {
    const { actor, rule, inst, injection } = ctx
    let path = inject(rule.path, injection)
    const value = resolve(inject(rule.value, injection), actor, inst)
    if (!path || value === undefined || !MODES[rule.mode]) return
    if (!applies(ctx, path, value)) return
    // A Lore an entry names itself ("system.skills.bardic-lore") is that Lore skill.
    const [, lore, field = ''] = path.match(/^system\.skills\.([^.:]+)-lore(\.rank)?$/) || []
    if (lore) path = `system.skills.${loreId(words(lore))}${field}`
    // A skill named without its field means its rank (Officer's Education).
    if (typeof value === 'number' && /^system\.skills\.[^.]+$/.test(path)) path += '.rank'
    const before = getPath(actor.data, path)
    const next = MODES[rule.mode](before, value)
    setPath(actor.data, path, next)
    // A path the entry spells out is a fixed training; one it asks the player for isn't.
    actor.noteRank(path, next, before, { inst, fixed: !rule.path.includes('{') || ['ancestry', 'heritage', 'background', 'class'].includes(inst.entry.category) })
  },
}
