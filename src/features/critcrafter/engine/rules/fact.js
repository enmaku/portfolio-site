// What a rule element gives the sheet besides modifiers and ranks: a sense, a resistance, a size. Handlers keep it on the actor as
// a fact, with its predicate; numbers/facts.js asks the predicate when the sheet is read, so "depends on play" stays visible.
import { inject, injectPredicate } from './inject.js'
import { test } from './predicate.js'
import { evaluate } from './formula.js'

export function addFact({ actor, rule, inst, injection }, fact) {
  actor.facts.push({ predicate: injectPredicate(rule.predicate, injection), entry: inst.entry.id, from: inst.entry.name, ...fact })
}

/** Whether an element that changes a value applies. One that depends on play is kept as situational instead. */
export function holds(ctx, what) {
  const answer = test(injectPredicate(ctx.rule.predicate, ctx.injection), ctx.actor.options)
  if (answer === null) addFact(ctx, { kind: 'change', what })
  return answer === true
}

/** The paths formulas use: the actor's, and what the entry itself answers ("@item.level"). */
export const lookupFor = (actor, inst) => (path) => {
  if (path === 'item.level') return inst.entry.system.level?.value ?? inst.entry.system.level ?? inst.level
  if (path === 'item.timesTaken') return Math.max(1, actor.copies(inst.entry))
  if (path === 'item.flags.system.rulesSelections.rank') return inst.selected?.rank ?? null
  // Runes aren't in the engine yet (#735).
  if (/^armor\.system\.runes\./.test(path)) return 0
  // A rank or flag nothing has set is none, as in Foundry.
  return actor.lookup(path) ?? (/^actor\.(system\.proficiencies\..+\.rank|flags\.system\..+)$/.test(path) ? 0 : null)
}

/** Whether a rule names an answer the player hasn't given: nothing to report, the choice's own step asks for it. */
export const waitsOnChoice = (rule) => /rulesSelections|flags\.system\.resistance\.|flags\.system\.draconicBenefactor|flags\.system\.dragonblood/.test(JSON.stringify([rule.selector, rule.type, rule.value, rule.path]))

/** Whether a formula asks what only play knows: a condition's value, a spell's rank, a target. */
const ofPlay = (rule) => /@(actor\.conditions|item\.badge|spell\.|blast\.|target\.|actor\.system\.attributes\.classDC|actor\.masterAttributeModifier)/.test(JSON.stringify(rule))

/** An element the engine can't work out: left to its choice, shown as situational when it is play's to say, or else reported. */
export function cannot(ctx, key = ctx.rule.key) {
  if (waitsOnChoice(ctx.rule)) return
  if (ofPlay(ctx.rule) || test(injectPredicate(ctx.rule.predicate, ctx.injection), ctx.actor.options) === null) {
    addFact(ctx, { kind: 'change', what: `${[ctx.rule.selector ?? ctx.rule.selectors ?? ctx.rule.type].flat().filter(Boolean).join(', ') || key}: depends on play` })
  } else ctx.actor.skip(ctx.inst, key)
}

export const number = (value, { actor, inst, injection }) => evaluate(inject(value, injection), lookupFor(actor, inst))
