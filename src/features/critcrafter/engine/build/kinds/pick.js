// One entry of the bundle: an ancestry, a heritage, a feat, an option of a class feature. The value is a ref
// { id, name, selections? }.
import { test } from '../../rules/predicate.js'
import { optionOf } from '../../rulebook.js'
import { checkPrerequisites, predicatesOf, UNREAD } from '../../prerequisites/check.js'
import { skillAttribute, skillName, ATTRIBUTE_LABEL } from '../../text/labels.js'
import { checkDedication } from '../../prerequisites/dedication.js'

// Pathfinder #202's shared ancestry feats print "This feat gains the trait for your ancestry": they fill any ancestry
// feat slot and their prerequisite decides (the Ardande trait for Quick Root and the like).
const GAINS_ANCESTRY_TRAIT = /This feat gains the trait for your ancestry/
const FEATS = {
  // A class feat slot also takes archetype feats; a general feat slot also takes skill feats (Player Core, "Feats").
  class: (e, t, who) => t.has('archetype') || e.system.category === 'class' && t.has(who.cls),
  skill: (e) => e.system.category === 'skill',
  general: (e) => ['general', 'skill'].includes(e.system.category),
  ancestry: (e, t, who) => e.system.category === 'ancestry' && (GAINS_ANCESTRY_TRAIT.test(e.description || '') || [...who.traits].some((x) => t.has(x))),
  archetype: (e, t) => t.has('archetype'),
}
const traitsOf = (e) => new Set(e.system.traits?.value || [])
const levelOf = (e) => e.system.level?.value ?? 1
function who(build, level) { const a = build.at(level); return { cls: a.data.system.details.class.trait, traits: a.traits } }

/** Whose feat an ancestry feat is, when the character's ancestry is another one: "Human" for a human feat on a dwarf. Null when it fits. */
function otherAncestry(build, entry, level) {
  if (entry.system.category !== 'ancestry') return null
  const traits = traitsOf(entry)
  const mine = [...who(build, level).traits]
  if ([...traits].some((t) => mine.includes(t))) return null
  return build.book.list('ancestry').find((a) => traits.has(a.id.split(':')[1]))?.name ?? null
}

/** The entries a slot chooses from, with whether each belongs there: { entry, fits, why, predicate }. */
function pool(build, slot, only) {
  if (slot.options) return slot.options(only).filter((o) => o.entry).map((o) => ({ entry: o.entry, fits: true, why: '', predicate: o.predicate }))
  if (slot.kind === 'pick') {
    const ancestry = build.entries.find((e) => e.entry.category === 'ancestry')?.entry
    return (only ? [only] : build.book.list(slot.category)).map((entry) => {
      const own = entry.system.ancestry?.slug
      const fits = slot.category !== 'heritage' || !own || own === ancestry?.id.split(':')[1]
      return { entry, fits, why: fits ? '' : `${entry.system.ancestry.name || own} heritage` }
    })
  }
  const me = who(build, slot.level)
  return (only ? [only] : build.book.list('feat')).map((entry) => {
    // A slot for one class's feats (Advanced Maneuver, daily feats) takes those, whatever the character's own class.
    const fits = !!FEATS[slot.category]?.(entry, traitsOf(entry), slot.trait ? { ...me, cls: slot.trait } : me) && (!slot.trait || entry.system.category === 'class' && traitsOf(entry).has(slot.trait)) && (!slot.also || traitsOf(entry).has(slot.also)) && !traitsOf(entry).has(slot.not) && (!slot.only || slot.only.includes(entry.id))
    // A slot that takes no feat of a trait says so ("no wandering feat").
    const why = slot.not && traitsOf(entry).has(slot.not) ? `${capital(slot.not)} feat` : featKind(build, entry, slot)
    return { entry, fits, why: fits ? '' : why }
  })
}
const capital = (s) => s[0].toUpperCase() + s.slice(1)
/** A feat's kind as a row names it: "Archetype feat", "General feat", or "Human feat" when its ancestry is another one. */
function featKind(build, entry, slot) {
  if (traitsOf(entry).has('archetype')) return 'Archetype feat'
  return `${otherAncestry(build, entry, slot.level) || capital(entry.system.category)} feat`
}
/** The article a slot's label takes: "an ancestry feat slot", "a general feat slot". */
const slotPhrase = (label) => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label} slot`

/** Feats already had at a level, and by how many copies. A daily pick counts against daily slots only: it is the one to change. */
function copies(build, slot) {
  const n = new Map()
  for (const e of build.inPlay(slot.level)) if (slot.daily || !e.home.startsWith('daily:')) n.set(e.entry.id, (n.get(e.entry.id) || 0) + 1)
  return n
}
// Foundry leaves maxTakable out for a feat that can be taken once, and gives null for any number of times.
const limit = (e) => (e.system.maxTakable === null ? Infinity : e.system.maxTakable ?? 1)

// Under Free Archetype a character can't have more of the multiclass Resiliency feats than half their level (GM Core p. 84).
const isResiliency = (id) => /^feat:.+-resiliency$/.test(id)
const overLimit = (entry, slot, had, build) => build.character.variants.freeArchetype && slot.kind === 'feat' && isResiliency(entry.id)
  && 1 + [...had].reduce((t, [id, n]) => t + (isResiliency(id) ? n : 0), 0) > Math.floor(slot.level / 2)

/** A slot for skill feats of certain skills, named or by their attribute: true, false, or null when the feat names no skill. */
function ofSkills(entry, slot, book) {
  if (slot.allow?.includes(entry.id)) return true
  const skills = [...JSON.stringify(predicatesOf(book, entry)).matchAll(/"skill:(.+?):rank"/g)].map((m) => m[1])
  const suited = skills.filter((id) => (slot.skills ? slot.skills.includes(id) : slot.attributes.includes(skillAttribute(id)))).length
  // One that names skills of both kinds and asks which is chosen (Assurance) is only known once chosen.
  if (suited && suited < skills.length && entry.system.rules?.some((r) => r.key === 'ChoiceSet' && r.choices?.config === 'skills')) return null
  return skills.length ? suited > 0 : null
}

const ELEMENTS = ['air', 'earth', 'fire', 'metal', 'water', 'wood']
/**
 * An impulse needs each element it names among the kinetic elements (Rage of Elements, "Impulses"); Elemental Overlap's composite
 * is the exception. A gate to an element already channeled can't be opened again, nor an implement taken twice. Returns a bar, or null.
 */
function repeatBar(build, entry, slot) {
  const { traits } = entry.system
  if (traits?.otherTags?.includes('kineticist-kinetic-gate')) {
    const had = build.entries.some((e) => e.entry.id === entry.id && e.home !== slot.id && e.level <= slot.level)
    return had ? { code: 'element-taken', text: 'Element already open', why: 'Already one of your kinetic elements' } : null
  }
  // Each implement is of a different type (Dark Archive, "Second Implement", "Third Implement").
  if (traits?.otherTags?.includes('thaumaturge-implement')) {
    const had = build.entries.some((e) => e.entry.id === entry.id && e.home !== slot.id && e.level <= slot.level)
    return had ? { code: 'implement-taken', text: 'Implement already yours', why: 'Already one of your implements' } : null
  }
  if (!traits?.value?.includes('impulse') || slot.from === 'Elemental Overlap') return null
  const mine = build.at(slot.level).data.flags.system.kineticist?.elements?.map((e) => e.value)
  const missing = mine?.length ? ELEMENTS.filter((e) => traits.value.includes(e) && !mine.includes(e)) : []
  return missing.length ? { code: 'kinetic-element', text: 'Not your element', why: `${missing.map(capital).join(' and ')} isn't one of your kinetic elements` } : null
}

/** A feat imbued into an ikon needs one of a kind it can go into (War of Immortals, "Ikon Feats"): the kinds, when none is had. */
function lacksIkon(build, entry, level) {
  const kinds = (entry.system.traits?.otherTags || []).map((t) => t.match(/^(\w+)-ikon-feat$/)?.[1]).filter(Boolean)
  const has = (kind) => build.inPlay(level).some((e) => e.entry.system.traits?.otherTags?.includes(`exemplar-${kind}-ikon`))
  return kinds.length && !kinds.some(has) ? kinds.join(' or ') : null
}

const CLOSED = 'Not open to this character'
/** What stands against an entry in a slot: { status, why, checks }. */
function judge({ entry, fits, why, predicate }, slot, had, build) {
  const checks = [...checkPrerequisites(build, entry, slot), ...checkDedication(build, entry, slot)]
  const limited = slot.attributes || slot.skills
  const suited = fits && limited ? ofSkills(entry, slot, build.book) : true
  const needs = limited && `${slot.skills ? slot.skills.map(skillName).join(' or ') : slot.attributes.map((a) => ATTRIBUTE_LABEL[a]).join(', ')} skill`
  if (suited === false) return { status: 'other', why: `Not ${slot.skills ? 'a feat for the' : 'an'} ${needs}${slot.skills ? '' : ' feat'}`, checks }
  if (suited === null) checks.push({ code: 'skill-unchecked', ok: null, text: needs, why: UNREAD })
  if (!fits) return { status: 'other', why, checks }
  if (slot.kind === 'feat' && levelOf(entry) > (slot.maxLevel ?? slot.level)) return { status: 'high', why: `Level ${levelOf(entry)}, above this slot`, checks }
  if (slot.chosen?.has(entry.id)) return { status: 'taken', why: 'Already prepared', checks }
  // A folio holds a tactic once.
  const tactic = !slot.chosen && entry.system.traits?.value?.includes('tactic')
  if ((tactic || entry.category === 'feat' || entry.system.traits?.otherTags?.includes('exemplar-ikon')) && (had.get(entry.id) || 0) >= limit(entry)) return { status: 'taken', why: 'Already taken', checks }
  const from = entry.category === 'feat' && build.book.takeLevels.get(entry.id)?.[had.get(entry.id) || 0]
  if (from > slot.level) return { status: 'unmet', bar: { code: 'take-level', text: `Level ${from}` }, why: `Taking it this time needs level ${from}`, checks }
  if (overLimit(entry, slot, had, build)) return { status: 'unmet', bar: { code: 'resiliency-limit', text: 'Resiliency limit' }, why: `More Resiliency feats than half of level ${slot.level}`, checks }
  const barred = repeatBar(build, entry, slot)
  if (barred) return { status: 'unmet', bar: barred, why: barred.why, checks }
  const ikon = lacksIkon(build, entry, slot.level)
  if (ikon) return { status: 'unmet', bar: { code: 'ikon', text: `A ${ikon} ikon` }, why: `You have no ${ikon} ikon`, checks }
  if (predicate && test(predicate, build.options) === false) return { status: 'unmet', why: CLOSED, checks }
  const against = checks.filter((c) => c.ok === false)
  if (against.length) return { status: 'unmet', why: against.map((c) => `${c.text}: ${c.why}`).join('; '), checks }
  if (checks.some((c) => c.ok === null)) return { status: 'unchecked', why: 'Prerequisite not checked', checks }
  return { status: 'ok', why: '', checks }
}

export default {
  store(value, { build, slot }) {
    if (!value) return undefined
    if (value.unsupported) return value
    const id = typeof value === 'string' ? value : value.id
    const entry = build.book.get(id)
    if (!entry) throw new Error(`${slot.id}: no entry ${id} in the rules`)
    const selections = value.selections && Object.fromEntries(Object.entries(value.selections).filter(([, v]) => v !== null && v !== undefined && v !== ''))
    return { id, name: entry.name, ...(selections && Object.keys(selections).length ? { selections } : {}) }
  },
  text: ({ build, value }) => (value ? build.book.get(value.id)?.name || value.name : ''),
  filled: ({ value }) => !!value,
  problems({ build, slot, value }) {
    if (!value || value.unsupported) return []
    const entry = build.book.get(value.id)
    if (!entry) return [{ code: 'unresolved', ok: false, text: value.name, why: 'not in the rules data any more' }]
    const ancestry = otherAncestry(build, entry, slot.level)
    const listed = pool(build, slot, entry).find((o) => o.entry === entry)
    // A slot that lists its own options may not list this one: its ancestry is a reason it can say.
    const found = listed || { entry, fits: false, why: ancestry ? `${ancestry} feat` : 'Not one of the options' }
    const had = copies(build, slot)
    had.set(entry.id, had.get(entry.id) - 1)
    // The entry's own roll option doesn't bar it (an adept benefit is one "you don't have yet"), unless another copy sets it too.
    const alone = !build.entries.some((e) => e.entry === entry && e.home !== slot.id && e.level <= slot.level)
    const open = found.predicate && alone && test(found.predicate, build.options.without(optionOf(entry))) !== false
    const judged = judge(open ? { ...found, predicate: null } : found, slot, had, build)
    const { status, why } = judged
    const checks = judged.checks.filter((c) => c.ok !== true)
    // The feat's ancestry is the reason where ancestry feats go, or where a slot of its own options holds none of this one.
    const ofAnotherAncestry = ancestry && (!listed || slot.category === 'ancestry')
    if (status === 'other') return [{ code: 'other-category', ok: false, text: why, why: slot.category === 'heritage' || ofAnotherAncestry ? 'your ancestry is another one' : `doesn't belong in ${slotPhrase(slot.label.toLowerCase())}` }, ...checks]
    if (status === 'high') return [{ code: 'level', ok: false, text: `Level ${levelOf(entry)} feat`, why: `in a level ${slot.level} slot` }, ...checks]
    if (status === 'taken') return [{ code: 'taken-twice', ok: false, text: 'Taken twice', why: slot.chosen ? `${entry.name} is prepared twice` : `${entry.name} is already yours by level ${slot.level}` }, ...checks]
    if (judged.bar) return [{ code: judged.bar.code, ok: false, text: judged.bar.text, why }, ...checks]
    if (why === CLOSED) return [{ code: 'not-open', ok: false, text: entry.name, why: 'not open to this character' }, ...checks]
    return checks
  },
  choice({ slot, without }) {
    const had = copies(without, slot)
    return { count: 1, options: pool(without, slot).map((o) => ({ id: o.entry.id, name: o.entry.name, entry: o.entry, ...judge(o, slot, had, without) })) }
  },
}
