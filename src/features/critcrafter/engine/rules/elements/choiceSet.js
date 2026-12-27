// A choice inside an entry. When the entry also grants what is chosen (a class feature's options, General Training's
// feat), the choice is a slot of its own that holds the granted entry: "granted:<home>". Any other answer is kept in the
// home entry's `selections`, and its step in the plan is "<home>#<flag>".
import { injectPredicate, injection } from '../inject.js'
import { weaponInnovationOptions } from '../../gear/innovation.js'
import { test } from '../predicate.js'
import { getPath, setPath } from '../paths.js'
import { optionLabel, words, SKILLS, skillName, isLore } from '../../text/labels.js'
import { choiceId, refOf } from '../../character.js'
import { PHASE } from '../../build/levels.js'
import { shownName } from '../../gear/inventory.js'
import { isThrown } from '../../gear/items.js'

const camel = (s) => { const w = s.split(/[^A-Za-z0-9]+/).filter(Boolean); return w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x[0].toLowerCase() + x.slice(1))).join('') }
const flagLists = new WeakMap()
/** The name a choice is kept under: its flag, or as in Foundry the rule's or else the entry's slug. A second choice of the entry with the same name goes by its roll option, or a number. */
function flagOf(rule, entry) {
  if (!flagLists.has(entry)) {
    const flags = new Map()
    const free = (name) => ![...flags.values()].includes(name)
    for (const r of (entry.system.rules || []).filter((x) => x.key === 'ChoiceSet')) {
      const own = camel(r.flag || r.slug || entry.id.split(':')[1])
      let name = free(own) ? own : camel(r.rollOption || own)
      for (let n = 2; !free(name); n++) name = own + n
      flags.set(r, name)
    }
    flagLists.set(entry, flags)
  }
  return flagLists.get(entry).get(rule)
}
const mentions = (value, flag) => typeof value === 'string' && value.includes(`rulesSelections.${flag}}`)

// Choices Foundry names instead of listing: { list(build), custom } by name.
const named = (ids) => ids.map((value) => ({ value, label: words(value) }))

/** What a choice over carried items asks besides the entry's own options. */
function ownedOptions({ system: s }) {
  const bulk = s.bulk?.value
  return [...(s.damage?.damageType ? [`item:damage:type:${s.damage.damageType}`] : []), ...(isThrown({ system: s }) ? ['item:thrown'] : []), ...(bulk === 0 ? ['item:bulk:negligible'] : bulk === 0.1 ? ['item:bulk:light'] : [])]
}
/** The things the character carries that a choice asks for, by uid. */
function owned(build, inst, { types = [], predicate }) {
  const filter = injectPredicate(predicate, injection(build, inst))
  return build.gear.filter((g) => types.includes(g.entry.foundry.type) && test(filter, build.options.with([...build.book.itemOptions(g.entry).set, ...ownedOptions(g.entry)])) !== false)
    .map((g) => ({ value: g.uid, label: shownName(g) }))
}
/** What a choice over carried items asks for, said when the character has nothing that will do: the entry's "Usage" line, if it has one. */
function needs({ name, description }, { types = [] }) {
  const text = description?.match(/<strong>Usage<\/strong>([^<]+)/)?.[1].trim()
  return { from: name, ...(text && { text }), types }
}
/** Options written as a list: an option whose value is an entry goes by the entry's name. */
const listed = (build, list) => distinct(list.map((o) => {
  if (!o || typeof o !== 'object') return { value: o, label: optionLabel(null, o) }
  const entry = typeof o.value === 'string' ? build.book.get(o.value) : null
  return { value: o.value, id: answerId(o, list), label: entry?.name || optionLabel(o.label, o.value), predicate: o.predicate, entry }
}))
const CONFIG = {
  skills: { list: (build) => [...Object.keys(SKILLS), ...Object.keys(build.at(build.level).skills).filter(isLore)].map((id) => ({ value: id, label: skillName(id) })), skills: true },
  saves: { list: () => ['fortitude', 'reflex', 'will'].map((id) => ({ value: id, label: words(id) })) },
  weaponGroups: { list: (build) => build.book.weaponGroups.map((id) => ({ value: id, label: words(id) })) },
  baseWeaponTypes: { list: (build) => named([...new Set(build.book.ofType('weapon').map((e) => e.system.baseItem).filter(Boolean))].sort()) },
  creatureTraits: { list: (build) => named(build.book.creatureTraits) },
  // Player Core, "Damage Types" and "Magic Traditions".
  damageTypes: { list: () => named(['acid', 'bleed', 'bludgeoning', 'cold', 'electricity', 'fire', 'force', 'mental', 'piercing', 'poison', 'slashing', 'sonic', 'spirit', 'vitality', 'void']) },
  magicTraditions: { list: () => named(['arcane', 'divine', 'occult', 'primal']) },
  specificLore: { list: (build) => build.book.lores.map((id) => ({ value: id, label: skillName(id) })), custom: 'lore' },
}

/**
 * What the character keeps for an option: its value, or for one that is a set of data (a weapon's damage and traits) a word for it, so that
 * a saved character holds a name and never rules data. Of two options with one word (the draconic bloodline's Sky dragons) it takes more words.
 */
export function answerId({ value, label }, all = []) {
  if (!value || typeof value !== 'object') return value
  const word = (o) => o.value?.slug || o.label?.split('.').filter((p) => !/^(label|title|name)$/i.test(p)).pop()
  const said = word({ value, label })
  const own = said && all.filter((o) => word(o) === said).length < 2
  return (own ? said : Object.values(value).filter((v) => typeof v === 'string').join('-')).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
/** The option of a listed choice that an answer names, when options are sets of data. */
const dataOption = (rule, answer) => (Array.isArray(rule.choices) ? rule.choices.find((o) => o.value && typeof o.value === 'object' && answerId(o, rule.choices) === answer) : undefined)

/** Every option (or only the one that is entry `only`) as { value, label, predicate, entry? }, or null when the engine can't list them (owned items, weapon groups…). */
function listOptions(build, inst, rule, only) {
  const c = rule.choices
  if (typeof c === 'string') {
    if (CONFIG[c]) return CONFIG[c].list(build)
    // Kinetic elements and implements are those of the choice's own level: one gained later isn't one of them yet.
    const v = getPath(build.at(/^flags\.system\.(kineticist|thaumaturge)\./.test(c) ? inst.level : build.level).data, c)
    const list = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : null
    if (!list) return null
    const parent = (inst.entry.system.traits?.otherTags || []).map((t) => `parent:tag:${t}`)
    const asking = build.options.with(parent)
    asking.known = [...asking.known, 'parent:tag:']
    // An option that is an entry's slug goes by the entry's name, not by Foundry's localisation key.
    // Only what asks about the granter is left out; a predicate about what is already had still lists, for the pick to judge.
    const barred = (o) => JSON.stringify(o.predicate ?? []).includes('parent:tag:') && test(o.predicate, asking) === false
    return listed(build, list).filter((o) => !barred(o)).map((o) => ({ ...o, label: build.book.get(`classFeature:${o.value}`)?.name || o.label }))
  }
  if (Array.isArray(c)) return listed(build, c)
  if (c?.ownedItems) return owned(build, inst, c)
  if (c?.config) return CONFIG[c.config]?.list(build).map((o) => ({ ...o, predicate: c.predicate })) ?? null
  if (c?.filter) {
    const pool = build.book.ofType(c.itemType)?.filter((e) => !only || e === only)
    if (!pool) return null
    const filter = injectPredicate(c.filter, injection(build, inst))
    const number = (t) => (t === 'parent:granter:level' ? inst.level : null)
    return pool.filter((e) => { const o = build.book.itemOptions(e); return test(filter, build.options.with([...o.set, ...(inst.counted || [])], (t) => number(t) ?? o.lookup(t))) === true })
      .map((entry) => ({ value: c.slugsAsValues ? entry.id.split(':')[1] : entry.id, label: entry.name, entry }))
  }
  return null
}
/** Options with the same label and details of their own are told apart by the first detail that differs ("Sky (spirit)", "Sky (electricity)"). */
function distinct(list) {
  return list.map((o) => {
    const twin = o.value && typeof o.value === 'object' && list.find((x) => x !== o && x.label === o.label)
    const key = twin && Object.keys(o.value).find((k) => typeof o.value[k] === 'string' && o.value[k] !== twin.value?.[k])
    return key ? { ...o, label: `${o.label} (${words(o.value[key]).toLowerCase()})` } : o
  })
}
/** Two options that read the same are one choice whose effect depends on the character ("Deception": trained, or expert if already trained). The one that fits now. */
export function fitting(options, value, fits) {
  const mine = options.find((o) => o.value === value)
  if (!mine || mine.entry || fits(mine)) return value
  return options.find((o) => o.label === mine.label && fits(o))?.value ?? value
}
const listable = (build, rule) => {
  const c = rule.choices
  if (typeof c === 'string') return !!CONFIG[c] || getPath(build.at(build.level).data, c) !== undefined
  return Array.isArray(c) || !!c?.ownedItems || (c?.config ? !!CONFIG[c.config] : !!c?.filter && !!build.book.ofType(c.itemType))
}

const atoms = (p) => (typeof p === 'string' ? [p] : Array.isArray(p) ? p.flatMap(atoms) : p && typeof p === 'object' ? Object.entries(p).flatMap(([k, v]) => (k === 'nor' || k === 'not' ? [] : atoms(v))) : [])
/** Whether the choice asks about skill ranks: the skills list, or listed options whose predicate tests that option's own value as a skill's rank. */
const asksSkillRank = (rule) => {
  const c = rule.choices
  return c?.config === 'skills' || c === 'skills' || (Array.isArray(c) && c.some((o) => {
    const own = `skill:${o?.value}:rank`
    return atoms(o?.predicate).some((t) => t === 'skill:{choice|value}:rank' || (typeof t === 'string' && t === own))
  }))
}
/** What the choice asks for: { kind: 'feat' | 'pick', category } of the entries it grants. */
function granted(rule) {
  const c = rule.choices
  const said = atoms(c?.filter || [])
  if (typeof c === 'string' || Array.isArray(c) || said.some((s) => s.startsWith('item:tag:') || s === 'item:type:feature')) return { kind: 'pick', category: 'feature' }
  if (c?.itemType && c.itemType !== 'feat') return { kind: 'pick', category: c.itemType }
  const category = said.find((s) => s.startsWith('item:category:'))?.split(':')[2] || (said.includes('item:trait:general') ? 'general' : said.includes('item:trait:skill') ? 'skill' : said.includes('item:trait:archetype') ? 'archetype' : null)
  return { kind: 'feat', category }
}

export default {
  walk({ build, inst, rule }) {
    const { entry, home } = inst
    const flag = flagOf(rule, entry)
    const ctx = injection(build, inst)
    // "elsewhere:skill:society:rank" is the rank without this entry: whether it was trained already.
    // "own:junction:skill" is an answer this entry has had already, not one of another copy's.
    const own = Object.entries(inst.selected).map(([k, v]) => `own:${k}:${v}`)
    if (test(injectPredicate(rule.predicate, ctx), build.options.with(own, build.elsewhere(inst))) !== true) return
    if (rule.rollOption) build.options.close(`${rule.rollOption}:`)
    if (entry.id === 'classFeature:weapon-innovation' && flag === 'weaponInnovation') build.options.close('weapon-innovation:')
    const isGrant = (entry.system.rules || []).some((r) => r.key === 'GrantItem' && mentions(r.uuid, flag))
    let value
    if (inst.preset?.[flag] !== undefined) value = inst.preset[flag]
    else if (!listable(build, rule)) { build.unmodelled.push({ entry, key: `ChoiceSet ${flag}` }); return }
    else {
      const level = build.level
      // The options are listed when a picker opens, with the character as it is then (see build/kinds).
      const options = (only) => listOptions(build, inst, rule, only).map((o) => ({ ...o, predicate: injectPredicate(o.predicate, { ...ctx, choice: { value: o.value } }) }))
      if (isGrant) {
        const many = entry.system.rules.filter((r) => r.key === 'GrantItem' && /rulesSelections\./.test(r.uuid || '')).length > 1
        const id = `granted:${home}${many ? ':' + flag : ''}`
        value = refOf(build.character, id)?.id
        ;(inst.grantSlots ??= {})[flag] = { id, entryId: value }
        const what = granted(rule)
        // Ancient Elf chooses a multiclass dedication "even though you don't meet its level prerequisite" (Player Core).
        const maxLevel = entry.id === 'heritage:ancient-elf' ? 2 : undefined
        build.addSlot({ id, level, inst, ...what, ...(maxLevel && { maxLevel }), phase: what.kind === 'feat' ? Math.max(inst.phase, PHASE.feats) : inst.phase, grantedBy: home, from: entry.name, options,
          label: what.kind === 'feat' && what.category ? `${words(what.category)} feat` : label(entry, flag, rule) })
      } else {
        value = inst.selections[flag]
        if (value !== undefined && Array.isArray(rule.choices)) value = fitting(options(), value, (o) => test(o.predicate, build.options) === true)
        build.addSlot({ id: choiceId(home, flag), level, inst, flag, rollOption: rule.rollOption, kind: 'choice', needs: rule.choices?.ownedItems ? needs(entry, rule.choices) : undefined, phase: inst.phase, grantedBy: home, from: entry.name, options, custom: rule.allowCustom ? CONFIG[rule.choices.config]?.custom || 'text' : null,
          distinct: rule.distinct, ranks: asksSkillRank(rule), trains: rule.choices?.config === 'skills' && atoms(rule.choices.predicate || []).includes('skill:{choice|value}:rank:0'), label: label(entry, flag, rule) })
      }
    }
    if (value === undefined || value === null) return
    const data = dataOption(rule, value)
    if (data) value = data.value
    inst.selected[flag] = value
    inst.labels[flag] = build.book.get(value)?.name || (typeof value === 'string' && (SKILLS[value] || isLore(value)) ? skillName(value) : optionLabel(data?.label, value))
    const option = rolled(build, rule.rollOption, value)
    if (option) build.gain(option, inst)
    if (entry.id === 'classFeature:weapon-innovation' && flag === 'weaponInnovation' && build.book.get(value)) for (const o of weaponInnovationOptions(build.book, build.book.get(value))) build.gain(o, inst)
    if (rule.actorFlag) setPath(build.flags, flag, value)
    build.changed() // the entry's other rule elements may use the answer
  },
}

/** The rule elements of an entry that wait for one of its choices or for a later one of its choices. */
export function dueTo(entry, flag) {
  const rules = entry.system.rules || []
  const sets = rules.filter((r) => r.key === 'ChoiceSet')
  const words = sets.slice(sets.findIndex((r) => flagOf(r, entry) === flag)).flatMap((r) => [`rulesSelections\\.${flagOf(r, entry)}\\b`, ...(r.rollOption ? [`"${r.rollOption}:`] : [])])
  return new Set(rules.filter((r) => { const text = JSON.stringify(r); return r.key !== 'ChoiceSet' && words.some((w) => new RegExp(w).test(text)) }))
}

/** The roll option an answer sets ("additional-lore:lore:Engineering"), or null. */
export function rolled(build, rollOption, value) {
  const word = typeof value === 'string' ? build.book.get(value)?.id.split(':')[1] || value : value?.slug
  return rollOption && word ? `${rollOption}:${word}` : null
}

function label(entry, flag, rule) {
  const text = shortLabel(entry, flag, rule)
  // Several choices that would read the same go by their own names ("skill one", "skill two").
  const again = entry.system.rules.some((r) => r !== rule && r.key === 'ChoiceSet' && shortLabel(entry, flagOf(r, entry), r) === text)
  return again ? `${entry.name}: ${words(flag).toLowerCase()}` : text
}
/** The element of a kinetic gate ("Air Gate"), whose every impulse choice its flag names alike. */
const GATE = 'kineticist-kinetic-gate'
const elementOf = (entry) => (entry.system.traits?.otherTags?.includes(GATE) ? words(entry.id.split(':')[1].replace(/-gate$/, '')) : null)
function shortLabel(entry, flag, rule) {
  const same = flag === camel(entry.id.split(':')[1])
  if (rule.choices?.ownedItems && flag.endsWith('Item')) return `${entry.name}: your item`
  // A gate's impulses go by their element, so that a dual gate's two read apart ("Impulse one (Air)", "Impulse one (Earth)").
  const element = same ? null : elementOf(entry)
  if (['class', 'classFeature'].includes(entry.category)) return element ? `${words(flag)} (${element})` : same ? entry.name : words(flag)
  const what = rule.choices?.config === 'skills' || flag === 'skill' ? 'skill' : same ? 'choice' : words(flag).toLowerCase()
  return `${entry.name}: ${what}`
}
