// A Pathbuilder export read into a character: the picks it names are put in their slots, and the level plan it doesn't hold
// (attribute boosts, skills, skill increases) is worked back from the totals. Nothing against the rules is stored: what has
// no legal reading is left empty and reported, and what had to be guessed is marked.
import { blankCharacter, withSlot } from '../character.js'
import { View } from '../view.js'
import { put } from '../actions/choose.js'
import { prune } from '../actions/prune.js'
import { KINDS } from '../build/kinds/index.js'
import { MAX_LEVEL } from '../build/levels.js'
import { ATTRIBUTES, ATTRIBUTE_LABEL, SKILLS } from '../text/labels.js'
import { matching, nameKey } from './names.js'
import { keepUnsupported } from './unsupported.js'
import { readLanguages } from './languages.js'
import { skillPlan } from './skills.js'
import { readPets } from './pets.js'
import { readSpells } from './spell-import.js'
import { readGear } from './gear.js'
import { readVariants } from './variants.js'
import { isSkillChoice } from './choices.js'

export const FEAT_SLOTS = { 'Class Feat': 'class', 'Skill Feat': 'skill', 'General Feat': 'general', 'Ancestry Feat': 'ancestry' }
const DAILY = /Flexibility/
const PARTS = { 'Free Archetype': 'archetype', 'Ancestry Paragon': 'ancestry-paragon' }

/** The slot a feat's label names ("Free Archetype 8", "Kitsune Feat 1"), if it names one. */
function slotOfLabel(type, label) {
  const [, prefix, level] = String(label || '').match(/^(.*) (\d+)$/) || []
  if (!prefix) return null
  const category = PARTS[prefix] || (/ Feat$/.test(prefix) && (FEAT_SLOTS[type] || 'class'))
  return category ? `${category}-${level}` : null
}

/** The export's feat rows: [name, choice, type, level, slot label, how it sits under its parent, parent's label]. */
const featsOf = (build) => (build.feats || []).filter((f) => f[2] !== 'Heritage' && f[3] <= build.level).map(([name, choice, type, level, label, , parent]) => ({
  name, choice, type, level, label: label || '', slot: slotOfLabel(type, label), parent: slotOfLabel(type, parent), placed: false,
}))

class Reading {
  constructor(build, book) {
    this.build = build
    this.book = book
    const labels = (build.feats || []).map((f) => String(f[4] || ''))
    const variants = readVariants(build)
    if (labels.some((l) => /^Free Archetype \d+$/.test(l))) variants.freeArchetype = true
    if (labels.some((l) => /^Ancestry Paragon \d+$/.test(l))) variants.ancestryParagon = true
    this.c = { ...blankCharacter(), name: build.name || '', variants }
    this.items = featsOf(build)
    this.specials = (build.specials || []).map((name) => ({ name, used: false }))
    this.marks = {} // slot id -> 'guessed'; a filled slot without one is as the export says
    this.answers = {} // home slot -> the choice the export names for the entry there
    this.left = [] // { slot?, name, why }: what has no legal reading
    this.outside = [] // { slot?, name, level, kind, category? }: what the editor has no rules for (unsupported.js)
    this.tried = new Set() // slots already answered, so one that keeps nothing isn't answered again
  }

  get view() { return new View(this.c, this.book) }
  choose(id, value, view = this.view) {
    const slot = view.build.bySlot.get(id)
    this.c = put(this.c, slot, KINDS[slot.kind].store(value, { build: view.build, slot }))
  }
  origin() {
    const { build, book } = this
    for (const [slot, category, said] of [['ancestry', 'ancestry', build.ancestry], ['heritage', 'heritage', build.heritage], ['background', 'background', build.background], ['class', 'class', build.class]]) {
      const [, base, choice] = String(said || '').replace(/\s*\[[^\]]*\]$/, '').match(/^(.*?)\s*\((.*)\)$/) || [null, String(said || '').replace(/\s*\[[^\]]*\]$/, '')]
      const [entry] = [...matching(book, book.list(category), said || ''), ...matching(book, book.list(category), base || '')]
      // A legacy heritage has a remaster stand-in in the alias table, but it isn't that heritage.
      const legacy = book.aliases.some((a) => a.kind === 'name' && a.legacy && a.from === nameKey(said))
      if (!entry || legacy || !this.view.build.bySlot.has(slot)) {
        if (said && said !== 'Not set') this.outside.push({ slot, name: said, level: 1, kind: category })
        continue
      }
      if (choice && entry.name !== said) this.answers[slot] = choice
      this.choose(slot, entry.id)
    }
    this.c = { ...this.c, level: Math.min(MAX_LEVEL, Math.max(1, build.level || 1)) }
    // The deity is a line of its own in the export: a cleric's or champion's class asks for it, others only name it.
    if (build.deity && build.deity !== 'Not set') {
      this.c = { ...this.c, details: { ...this.c.details, deity: build.deity } }
      this.specials.push({ name: build.deity, used: false })
    }
  }

  /** The picks the export names, into the slots that are there for them. A pick can open slots, so it goes round until it places nothing. */
  place() {
    for (let round = 0; round < 12; round++) {
      const view = this.view
      const open = view.build.slots.filter((s) => !s.dormant && s.level <= this.c.level && !this.c.slots[s.id])
      const answered = this.placeAnswers(view, open)
      const feats = this.placeFeats(view, open)
      const features = this.placeFeatures(view, open)
      if (!answered && !feats && !features) return
    }
  }

  /** Choices inside entries that the export answers: beside the feat, or as a line of its own in `specials`. */
  placeAnswers(view, open) {
    let placed = false
    for (const slot of open) {
      if (slot.kind !== 'choice' || this.tried.has(slot.id)) continue
      const options = slot.options().map((o) => ({ id: o.id ?? o.value, name: o.label, value: o.value }))
      const said = this.answers[slot.id.split('#')[0]]
      let [option] = said ? matching(this.book, options, said) : []
      if (!option && !isSkillChoice(slot)) {
        const special = this.specials.find((s) => !s.used && matching(this.book, options, s.name).length)
        if (special) { [option] = matching(this.book, options, special.name); special.used = true }
      }
      // "Hermit (Occultism)" names the skill, not the Lore that goes with it.
      if (!option && said && slot.custom === 'lore' && !(said.toLowerCase() in SKILLS)) option = { id: said }
      if (!option) continue
      this.tried.add(slot.id)
      this.choose(slot.id, option.id, view)
      placed = true
    }
    return placed
  }

  placeFeats(view, open) {
    const { build } = view
    const feats = open.filter((s) => s.kind === 'feat' || (s.kind === 'pick' && s.category !== undefined && s.id.startsWith('granted:')))
    let placed = false
    // A slot's own list is worked out by trying every entry, and every row of the export asks for it.
    const offered = new Map()
    const listedFor = (slot) => {
      if (!slot.options) return this.book.list('feat')
      if (!offered.has(slot.id)) offered.set(slot.id, slot.options().map((o) => o.entry).filter(Boolean))
      return offered.get(slot.id)
    }
    for (const item of this.items) {
      if (item.placed) continue
      // A feat something grants by itself is already there.
      if (item.type === 'Awarded Feat' && this.granted(build, item)) { item.placed = true; continue }
      const fits = feats.filter((s) => !this.c.slots[s.id]).map((slot) => ({ slot, rank: closeness(slot, item) })).filter((x) => x.rank !== null).sort((a, b) => a.rank - b.rank)
      for (const { slot } of fits) {
        const entry = matching(this.book, listedFor(slot), item.name).find((entry) => item.slot === slot.id
          || !KINDS.feat.problems({ build, slot, value: { id: entry.id } }).some((p) => ['other-category', 'level', 'taken-twice'].includes(p.code)))
        if (!entry) continue
        this.choose(slot.id, entry.id, view)
        item.placed = placed = true
        if (item.choice) this.answers[slot.id] = item.choice
        break
      }
    }
    return placed
  }

  granted(build, item) {
    const names = build.entries.filter((e) => e.parent && !this.c.slots[e.home]).map((e) => ({ name: e.entry.name, id: e.entry.id, home: e.home }))
    const claimed = (this.claimed ??= new Set())
    const found = matching(this.book, names, item.name).find((n) => !claimed.has(n.home))
    if (found) claimed.add(found.home)
    return !!found
  }

  /** Class features' options (a racket, a bloodline), which the export lists by name in `specials`. */
  placeFeatures(view, open) {
    let placed = false
    for (const slot of open) {
      if (slot.kind !== 'pick' || !slot.options || this.c.slots[slot.id]) continue
      const options = slot.options().filter((o) => o.entry).map((o) => o.entry)
      const found = this.specials.filter((s) => !s.used).flatMap((special) => matching(this.book, options, special.name).map((entry) => ({ special, entry })))
      if (!found.length) continue
      const [{ special, entry }] = found
      // Of several that would fit a repeated choice, which came at this level isn't recorded.
      if (new Set(found.map((f) => f.entry.id)).size > 1) this.marks[slot.id] = 'guessed'
      this.choose(slot.id, entry.id, view)
      special.used = placed = true
    }
    return placed
  }

  boosts() {
    const breakdown = this.build.abilities?.breakdown
    if (!breakdown) return
    const attribute = (name) => String(name).toLowerCase()
    const list = (names) => (names || []).map(attribute).filter((a) => ATTRIBUTES.includes(a))
    for (const level of [1, 5, 10, 15, 20].filter((l) => l <= this.c.level)) {
      const slot = `boosts-${level}`
      const view = this.view
      if (!view.build.bySlot.has(slot)) continue
      const { groups } = view.choice(slot)
      const value = {}
      const put = (group, wanted) => {
        const taken = []
        for (const a of wanted) {
          const barred = group.not ? value[group.not] || [] : []
          if (taken.length < group.count && group.options.includes(a) && !taken.includes(a) && !barred.includes(a)) taken.push(a)
          else this.left.push({ slot, name: `${group.label}: ${ATTRIBUTE_LABEL[a]}`, why: 'against the boost rules' })
        }
        if (taken.length) value[group.key] = taken
      }
      const free = list(breakdown.mapLevelledBoosts?.[level])
      if (level > 1) put(groups[0], free)
      else {
        for (const group of groups) {
          if (group.missing) continue
          if (group.key === 'ancestry') {
            const chosen = list(breakdown.ancestryFree)
            // Two free boosts and no flaw, where the ancestry has boosts of its own.
            if (group.canAlternate && chosen.length === 2 && !breakdown.ancestryBoosts?.length && !breakdown.ancestryFlaws?.length) {
              value.alternateAncestryBoosts = true
              put({ ...group, count: 2, options: ATTRIBUTES }, chosen)
            } else put(group, chosen.length ? chosen : list(breakdown.ancestryBoosts).filter((a) => !group.fixed.includes(a)))
          }
          if (group.key === 'class') put(group, list(breakdown.classBoosts).slice(0, group.count))
          if (group.key === 'free') put(group, free)
        }
        this.background(groups, list(breakdown.backgroundBoosts), put)
      }
      if (Object.keys(value).length) this.choose(slot, value)
    }
  }

  /** The export lists the background's restricted boost first, then the free one. */
  background(groups, boosts, put) {
    const restricted = groups.find((g) => g.key === 'background' && !g.missing)
    const free = groups.find((g) => g.key === 'backgroundFree')
    if (!restricted) { if (free) put(free, boosts); return }
    let [first, ...rest] = boosts
    if (first && !restricted.options.includes(first) && restricted.options.includes(rest[0])) [first, rest] = [rest[0], [first, ...rest.slice(1)]]
    if (first) put(restricted, [first])
    if (free) put(free, rest)
  }

  dualClass() {
    const { dualClass } = this.build
    if (dualClass) this.outside.push({ name: dualClass, level: 1, kind: 'class', category: 'Second class' })
  }

  /** The export's spells, into the sources the picks give (spell-import.js). */
  spells() { readSpells(this) }

  skills() {
    const plan = skillPlan(this)
    this.short = plan.short
    this.differs = plan.differs
    for (const id of plan.guessed) this.marks[id] = 'guessed'
  }

  /** Anything stored that the rules don't allow is taken out again. */
  judge() {
    for (let round = 0; round < 5; round++) {
      const view = this.view
      const bad = view.plan.filter((s) => s.status === 'unmet' && this.c.slots[s.id])
      if (!bad.length) return
      for (const s of bad) {
        this.left.push({ slot: s.id, name: s.text, why: s.problems.filter((p) => p.ok === false).map((p) => `${p.text}: ${p.why}`).join('; ') })
        delete this.marks[s.id]
        // One whose slot has gone with what granted it can only be dropped.
        if (view.build.bySlot.has(s.id)) this.choose(s.id, null, view)
        else this.c = withSlot(this.c, s.id, null)
      }
      this.c = prune(this.c, this.book)
    }
  }

  report() {
    this.left.push(...this.spellLeft)
    const unplaced = keepUnsupported(this)
    const petKept = readPets(this)
    const gearKept = readGear(this)
    const slots = Object.fromEntries(Object.entries(this.c.slots).map(([id, s]) => [id, { ...s, imported: this.marks[id] ? { confidence: this.marks[id] } : true }]))
    this.c = { ...this.c, slots }
    const empty = this.view.plan.filter((s) => s.level <= this.c.level && s.status === 'todo' && ['boosts', 'skills', 'skill', 'feat', 'pick', 'choice'].includes(s.kind)).map((s) => s.id)
    const short = Object.entries(this.short).map(([skill, ranks]) => ({ skill, ranks }))
    // Ranks no legal plan reaches are the export's fault only when nothing was simply left unchosen in it.
    const status = this.left.length || (short.length && !this.spare) ? 'illegal' : empty.some((id) => /^(boosts|skills|skill-increase)|:increase|:trained/.test(id)) ? 'unfinished' : 'legal'
    // A variant the export only gives away is a guess of the import's: the report lists it.
    const guessedVariants = this.c.variants.proficiencyWithoutLevel ? ['proficiencyWithoutLevel'] : []
    return {
      status, guessed: Object.keys(this.marks), left: this.left, unsupported: this.outside.map(({ name, level }) => ({ name, level })), unplaced, empty, short,
      differs: this.differs, petKept, gearKept: gearKept.map((name) => ({ name })), guessedVariants,
      spells: { differs: this.spellDiffers, guessed: this.spellGuess, kept: this.spellKept },
    }
  }
}

/** How well a slot suits a feat row: smaller is closer, null when it can't be its slot. */
function closeness(slot, item) {
  if (slot.daily || DAILY.test(item.label)) return slot.daily && DAILY.test(item.label) ? 0 : null
  if (slot.id === item.slot) return 0
  if (item.parent && slot.id.startsWith(`granted:${item.parent}`)) return 1
  const granted = slot.id.startsWith('granted:')
  if (granted) return slot.level === item.level ? 2 : item.type === 'Awarded Feat' ? 4 : 3
  return item.type !== 'Awarded Feat' && slot.level === item.level && slot.category === FEAT_SLOTS[item.type] ? 2 : null
}

/**
 * @param {object} json a Pathbuilder export, `{ success, build }`
 * @returns {{ character: object, report: { status: 'legal'|'unfinished'|'illegal', guessed: string[], left: object[], unplaced: object[],
 *   empty: string[], petKept: { pet: string, name: string }[], short: { skill: string, ranks: number }[], differs: object[] } }}
 *   `left`: choices the export makes that have no legal reading; `unsupported`: what is kept by name only; `unplaced`: feats of the rules
 *   with no slot here; `short`: ranks no
 *   legal plan reaches; `differs`: ranks the rules give that the export doesn't have.
 */
export function readPathbuilder(json, book) {
  const build = json?.build || json
  if (!build?.class || !build.proficiencies) throw new Error('Not a Pathbuilder export')
  const reading = new Reading(build, book)
  reading.origin()
  reading.place()
  reading.boosts()
  // Boosts open the trained skills Intelligence gives, which some picks wait for.
  reading.place()
  reading.dualClass()
  readLanguages(reading)
  reading.skills()
  reading.c = prune(reading.c, book)
  reading.judge()
  // Spells need every pick in place: a source is found through the class, dedication or choice that gives it.
  reading.spells()
  reading.judge()
  const report = reading.report()
  return { character: reading.c, report }
}
