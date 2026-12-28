// What an item in use adds besides its numbers' rule elements: the choices it asks its owner for, the roll options it sets,
// the conditions it brings its wearer (Unholy Plate), and, for an apex item, a higher attribute (GM Core, "Apex Items").
import { isEquipmentInUse } from './inUse.js'
import { shownName } from './inventory.js'
import { hasTrait } from './items.js'
import { test } from '../rules/predicate.js'
import { ATTRIBUTE_NAME, SKILLS, skillName, optionLabel, words } from '../text/labels.js'

/** An activated or consumed effect is read on the item, not worked into the sheet. */
const spent = (g) => g.entry.foundry.type !== 'weapon' && (g.entry.foundry.type === 'consumable' || g.entry.foundry.type === 'ammo' || hasTrait(g.entry, 'consumable'))

/** The items in use as the rule elements see them: under the name shown, with the choices made on them. */
export const itemInstances = (gear) => gear.filter((g) => isEquipmentInUse(g) && !spent(g))
  .map((g) => ({ entry: g.nickname ? { ...g.entry, name: shownName(g) } : g.entry, uid: g.uid, level: 1, selected: { ...g.selections }, labels: {}, selections: {} }))

/** A condition an item grants ("you're Drained 2 while holding a chalice of justice"): { id, value?, auto } — `auto` names the item. */
const granted = (rule, item) => {
  const badge = rule.alterations?.find((a) => a.property === 'badge-value')?.value
  return { id: rule.uuid.slice(10), ...(badge ? { value: Number(badge) } : {}), auto: item }
}

/**
 * The conditions applied, and those the items in use bring besides (Unholy Plate drains a holy wearer): a grant of a condition
 * entry whose predicate the character meets. Each condition is listed once; what an item brings is worked out, never stored.
 */
export function withItemConditions(applied, gear, actor) {
  // A trait of the character is a roll option: a champion's sanctification is what "self:trait:unholy" asks about.
  const options = actor.options.with([...actor.traits].map((t) => `self:trait:${t}`))
  const brought = itemInstances(gear).flatMap(({ entry }) => (entry.system.rules || [])
    .filter((r) => r.key === 'GrantItem' && r.uuid?.startsWith('condition:') && test(r.predicate, options) === true)
    .map((r) => granted(r, entry.name)))
  return brought.length ? [...applied, ...brought.filter((c) => !applied.some((x) => x.id === c.id))] : applied
}

/** Roll options items set for good (a thaumaturge's implement, a religious symbol carried). Toggles are play. */
export function itemOptions(gear) {
  const inUse = new Set(gear.filter(isEquipmentInUse))
  return gear.filter((g) => g.carried && g.entry).flatMap((g) => (g.entry.system.rules || [])
    .filter((r) => r.key === 'RollOption' && !r.toggleable && !r.suboptions && !r.predicate && !r.option.includes('{') && (r.requiresEquipped === false || inUse.has(g)))
    .map((r) => r.option))
}

const camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase())
const skills = () => Object.keys(SKILLS).map((value) => ({ value, label: skillName(value) }))

function choiceOf(entry, rule) {
  if (rule.key === 'ChoiceSet') {
    const options = rule.choices === 'skills' || rule.choices?.config === 'skills' ? skills()
      : Array.isArray(rule.choices) ? rule.choices.map((o) => ({ value: o.value, label: optionLabel(o.label, o.value) })) : null
    return options && { flag: rule.flag || camel(entry.id.split(':')[1]), options }
  }
  // A RollOption the item always has on is a choice made once ("When you invest this item, choose").
  if (rule.key === 'RollOption' && rule.alwaysActive && rule.suboptions) return { flag: camel(rule.option), options: rule.suboptions.map((o) => ({ value: o.value, label: optionLabel(o.label, o.value) })) }
  return null
}

/** The choices an item asks for: [{ flag, label, options: [{ value, label }], value }]. */
export function itemChoices(g) {
  // A dual-form innovation asks which weapon it is now.
  const forms = g?.forms ? [{ flag: 'configuration', label: 'Configuration', options: g.forms, value: g.entry.id }] : []
  const found = (g?.entry?.system.rules || []).map((r) => choiceOf(g.entry, r)).filter(Boolean)
  const labels = found.map((c) => (c.options.every((o) => o.value in SKILLS) ? 'Skill' : words(c.flag)))
  return [...forms, ...found.map((c, i) => ({ ...c, label: labels.filter((l) => l === labels[i]).length > 1 ? `${labels[i]} ${labels.slice(0, i + 1).filter((l) => l === labels[i]).length}` : labels[i], value: g.selections?.[c.flag] ?? null }))]
}

/** The invested apex items the character could use, in inventory order. Only the first one works. */
const apexItems = (gear, level) => gear.filter((x) => x.entry?.system.apex && x.carried && x.invested && (x.worn || x.held > 0) && level >= x.entry.system.level.value)

/** The attribute an invested apex item raises: to +4, or by 1, whichever is higher. */
export function applyApex(gear, level, attributes) {
  const [g] = apexItems(gear, level)
  if (!g) return
  const attribute = attributes[g.entry.system.apex.attribute]
  const value = Math.max(attribute.modifier + 1, 4) - attribute.modifier
  attribute.modifier += value
  attribute.from = [...attribute.from, { label: shownName(g), value }]
}

/** With two or more apex items invested, where one of them stands: { attribute, applying, applier }. Otherwise null. */
export function apexOf(gear, level, uid) {
  const all = apexItems(gear, level)
  const g = all.find((x) => x.uid === uid)
  if (!g || all.length < 2) return null
  return { attribute: ATTRIBUTE_NAME[g.entry.system.apex.attribute], applying: g === all[0], applier: shownName(all[0]) }
}
