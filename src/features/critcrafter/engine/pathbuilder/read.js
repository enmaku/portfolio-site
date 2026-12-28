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
import { keepOrigin, keepUnsupported } from './unsupported.js'
import { readLanguages } from './languages.js'
import { skillPlan } from './skills.js'
import { readPets } from './pets.js'
import { readSpells, readEidolonSpells } from './spell-import.js'
import { readGear } from './gear.js'
import { readVariants, GUESSABLE_VARIANTS } from './variants.js'
import { isSkillChoice } from './choices.js'
import { readApex, readSkillPotency } from './abp.js'

export const FEAT_SLOTS = { 'Class Feat': 'class', 'Skill Feat': 'skill', 'General Feat': 'general', 'Ancestry Feat': 'ancestry', 'Summoner Evolution Feat': 'class' }
const DAILY = /Flexibility|^Arcane Thesis 2$|child$/
const PARTS = { 'Free Archetype': 'archetype', 'Ancestry Paragon': 'ancestry-paragon' }

/** The slot a feat's label names ("Free Archetype 8", "Kitsune Feat 1"), if it names one. */
function slotOfLabel(type, label) {
  if (label === 'Heritage Feat') return 'heritage'
  const [, prefix, level] = String(label || '').match(/^(.*) (\d+)$/) || []
  if (!prefix) return null
  const category = PARTS[prefix] || (/ Feat$/.test(prefix) && (FEAT_SLOTS[type] || 'class'))
  return category ? `${category}-${level}` : null
}

/** The export's feat rows: [name, choice, type, level, slot label, how it sits under its parent, parent's label]. */
const featsOf = (build) => (build.feats || []).filter((f) => f[2] !== 'Heritage' && f[3] <= build.level).map(([name, choice, type, level, label, how, parent]) => ({
  name, choice, type, level, label: label || '', slot: slotOfLabel(type, label), parent: slotOfLabel(type, parent), child: how === 'childChoice', placed: false,
}))

class Reading {
  constructor(build, book) {
    this.build = build
    this.book = book
    const labels = (build.feats || []).map((f) => String(f[4] || ''))
    const variants = readVariants(build)
    if (labels.some((l) => /^Free Archetype \d+$/.test(l))) variants.freeArchetype = true
    if (labels.some((l) => /^Ancestry Paragon \d+$/.test(l))) variants.ancestryParagon = true
    // The descriptive lines Pathbuilder keeps in the build (gender, age, experience) come back as they were.
    const details = {}
    if (build.gender && build.gender !== 'Not set') details.gender = String(build.gender)
    if (build.age && build.age !== 'Not set') details.age = String(build.age)
    if (Number(build.xp)) details.xp = String(Number(build.xp))
    this.c = { ...blankCharacter(), name: build.name || '', variants, ...(Object.keys(details).length && { details }) }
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
    keepOrigin(this)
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
      const sanctified = this.settleSanctification(view, open)
      if (sanctified) continue
      const answered = this.placeAnswers(view, open)
      const feats = this.placeFeats(view, open)
      const features = this.placeFeatures(view, open)
      if (!sanctified && !answered && !feats && !features) return
    }
  }

  /**
   * Sanctification: Pathbuilder lists the choice as "Holy"/"Unholy"/"Neither", or inside a champion cause's name
   * ("Desecration Cause (Unholy)"). It comes before the cause, which the sanctification opens up.
   */
  settleSanctification(view, open) {
    for (const slot of open) {
      if (slot.kind !== 'choice' || slot.inst?.selected?.[slot.flag] !== undefined) continue
      const values = slot.options().map((o) => o.value)
      if (!values.includes('holy') || !values.includes('unholy') || !values.includes('none')) continue
      const said = this.specials.find((s) => !s.used && ['holy', 'unholy', 'neither'].includes(nameKey(s.name)))
      let pick = said && (nameKey(said.name) === 'neither' ? 'none' : nameKey(said.name))
      if (said) said.used = true
      if (!pick) { const cause = this.specials.find((s) => !s.used && /\((holy|unholy)\)$/i.test(s.name)); if (cause) pick = cause.name.match(/\((holy|unholy)\)$/i)[1].toLowerCase() }
      if (!pick) continue
      this.choose(slot.id, pick, view)
      return true
    }
    return false
  }

  /**
   * A kineticist's gate junction: Pathbuilder names its element and kind together ("Water Gate Junction: Skill
   * Junction"); the rules choose the element on the threshold and the junction on the feature it grants.
   */
  junctions() {
    const JUNCTION = /^(Air|Earth|Fire|Metal|Water|Wood) (?:Gate Junction: (.+)|Impulse Junction)$/
    // A single gate gains its element's impulse junction by itself; a dual gate chooses it as any other junction.
    const first = this.view.build.entries.find((e) => e.entry.id === 'classFeature:kinetic-gate')?.selected?.kineticGate
    const slots = this.view.build.slots.filter((s) => s.kind === 'choice' && s.id.includes('gate-junction') && s.label === 'Junction' && s.inst?.selected?.[s.flag] === undefined).sort((a, b) => a.level - b.level)
    for (const slot of slots) {
      const special = this.specials.find((s) => !s.used && JUNCTION.test(s.name) && !(first === 'single-gate' && / Impulse Junction$/.test(s.name)))
      if (!special) continue
      const [, element, rest] = special.name.match(JUNCTION)
      const elementKey = element.toLowerCase()
      const view = this.view
      const elementSlot = view.build.slots.find((s) => s.kind === 'choice' && s.id.endsWith('#element') && s.level === slot.level && s.options().some((o) => o.value === elementKey))
      if (elementSlot) this.choose(elementSlot.id, elementKey, view)
      const again = this.view
      const options = again.build.bySlot.get(slot.id).options().map((o) => ({ id: o.id ?? o.value, name: o.label, value: o.value }))
      const [option] = matching(this.book, options, rest || 'Impulse Junction')
      if (!option) continue
      this.choose(slot.id, option.id, again)
      special.used = true
    }
  }

  /** The options a Pathbuilder special names: its own text, or with the entry's name ("Occult Bone Magic"). */
  matchSpecial(options, said, entryName) {
    const direct = matching(this.book, options, said)
    if (direct.length) return direct
    const entry = String(entryName || '').split(': ').pop()
    if (!entry || !nameKey(said).includes(nameKey(entry))) return []
    const base = entry.split(/\s+/)
    const prefix = said.toLowerCase().startsWith(entry.toLowerCase() + ' ')
    const rest = prefix ? said.slice(entry.length + 1) : said.split(/\s+/).slice(0, -base.length).join(' ')
    return rest && rest !== said ? matching(this.book, options, rest) : []
  }

  /** Choices inside entries that the export answers: beside the feat, or as a line of its own in `specials`. */
  placeAnswers(view, open) {
    let placed = false
    // A special that names the entry ("Draconic (Time)" for the Draconic bloodline) comes before a bare name another
    // entry also offers ("Diabolic", which a heritage could mean).
    for (const named of [true, false]) {
      for (const slot of open) {
        if (slot.kind !== 'choice' || this.tried.has(slot.id) || slot.inst?.selected?.[slot.flag] !== undefined) continue
        if (slot.inst?.entry?.id === 'classFeature:gate-junction') continue
        const options = slot.options().map((o) => ({ id: o.id ?? o.value, name: o.label, value: o.value }))
        const said = this.answers[slot.id.split('#')[0]]
        let [option] = said ? matching(this.book, options, said) : []
        let special = null
        if (!option && !isSkillChoice(slot)) {
          const bases = [slot.inst?.entry?.name, slot.label].filter(Boolean).map((n) => nameKey(String(n).split(': ').pop()))
          for (const s of this.specials) {
            if (s.used) continue
            const key = nameKey(s.name)
            if (named !== bases.some((b) => key.startsWith(b + ' ') || key === b)) continue
            // "Draconic (Time)" belongs to the Draconic bloodline, not to another entry offering the same dragon types.
            const group = s.name.match(/^([^:]+?)\s*\(([^()]*)\)$/)
            if (group && !bases.includes(nameKey(group[1])) && this.book.list('classFeature').some((e) => nameKey(String(e.name).split(': ').pop()) === nameKey(group[1]))) continue
            const found = this.matchSpecial(options, s.name, slot.inst?.entry?.name)
            if (found.length) { special = s; [option] = found; break }
          }
        }
        // "Hermit (Occultism)" names the skill, not the Lore that goes with it.
        if (!option && said && slot.custom === 'lore' && !(said.toLowerCase() in SKILLS)) option = { id: said }
        if (!option) continue
        if (special) special.used = true
        this.tried.add(slot.id)
        this.choose(slot.id, option.id, view)
        placed = true
      }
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
      // A feat something grants by itself is already there, however the export lists the row.
      {
        const grant = this.granted(build, item)
        if (grant) { item.placed = true; if (item.choice) this.answers[grant.home] = item.choice; continue }
        // Pathbuilder sometimes lists an awarded feat twice: one grant is already there, the second copy isn't another pick.
        if (item.type === 'Awarded Feat' && build.entries.some((e) => e.parent && e.entry.name === item.name)) { item.placed = true; continue }
      }
      const fits = feats.filter((s) => !this.c.slots[s.id]).map((slot) => ({ slot, rank: closeness(slot, item) })).filter((x) => x.rank !== null).sort((a, b) => a.rank - b.rank)
      for (const { slot } of fits) {
        const entry = matching(this.book, listedFor(slot), item.name).find((entry) =>
          !KINDS.feat.problems({ build, slot, value: { id: entry.id } }).some((p) => ['other-category', 'level', 'taken-twice'].includes(p.code)))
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
    // A slot of kind 'granted' holds only choices inside an entry that came by itself: the entry is still free to claim.
    const taken = (home) => { const s = this.c.slots[home]; return s && s.kind !== 'granted' }
    const names = build.entries.filter((e) => e.parent && !taken(e.home)).map((e) => ({ name: e.entry.name, id: e.entry.id, home: e.home }))
    const claimed = (this.claimed ??= new Set())
    const found = matching(this.book, names, item.name).find((n) => !claimed.has(n.home))
    if (found) claimed.add(found.home)
    return found || null
  }

  /** Class features' options (a racket, a bloodline), which the export lists by name in `specials`. */
  placeFeatures(view, open) {
    let placed = false
    for (const slot of open) {
      if (slot.kind !== 'pick' || !slot.options || this.c.slots[slot.id]) continue
      const options = slot.options().filter((o) => o.entry).map((o) => o.entry)
      const found = this.specials.filter((s) => !s.used).flatMap((special) => matching(this.book, options, special.name).map((entry) => ({ special, entry })))
      if (!found.length) continue
      // Of several options the export names, one not taken by an earlier slot of the same choice comes first.
      const chosen = new Set(Object.values(this.c.slots).map((s) => s?.value?.id).filter(Boolean))
      const fresh = found.filter((f) => !chosen.has(f.entry.id))
      const pick = fresh.length ? fresh : found
      const [{ special, entry }] = pick
      // Of several that would fit a repeated choice, which came at this level isn't recorded.
      if (new Set(pick.map((f) => f.entry.id)).size > 1) this.marks[slot.id] = 'guessed'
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
            } else if (group.unsupported && !breakdown.ancestryFlaws?.length) put(group, [...list(breakdown.ancestryBoosts), ...chosen].slice(0, group.count))
            // An Unsupported ancestry with a flaw has more boosts than the two it gets here: its free ones only.
            else put(group, chosen.length ? chosen : list(breakdown.ancestryBoosts).filter((a) => !group.fixed.includes(a)))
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
    readEidolonSpells(this)
    const gear = readGear(this)
    const gearKept = gear.kept
    const slots = Object.fromEntries(Object.entries(this.c.slots).map(([id, s]) => [id, { ...s, imported: this.marks[id] ? { confidence: this.marks[id] } : true }]))
    this.c = { ...this.c, slots }
    const empty = this.view.plan.filter((s) => s.level <= this.c.level && s.status === 'todo' && ['boosts', 'skills', 'skill', 'feat', 'pick', 'choice'].includes(s.kind)).map((s) => s.id)
    const short = Object.entries(this.short).map(([skill, ranks]) => ({ skill, ranks }))
    // Ranks no legal plan reaches are the export's fault only when nothing was simply left unchosen in it.
    const status = this.left.length || (short.length && !this.spare) ? 'illegal' : empty.some((id) => /^(boosts|skills|skill-increase)|:increase|:trained/.test(id)) ? 'unfinished' : 'legal'
    // A variant the export only gives away is a guess of the import's: the report lists it, both rules alike (#932).
    const guessedVariants = GUESSABLE_VARIANTS.filter((v) => this.c.variants[v])
    return {
      status, guessed: Object.keys(this.marks), left: this.left, unsupported: this.outside.map(({ name, level }) => ({ name, level })), unplaced, empty, short,
      differs: this.differs, petKept, gearKept: gearKept.map((name) => ({ name, ...(gear.lost.has(name) ? { runes: gear.lost.get(name) } : {}) })), runesLost: gear.runesLost, guessedVariants,
      spells: { differs: this.spellDiffers, guessed: this.spellGuess, kept: this.spellKept, folded: this.spellFolded },
    }
  }
}

/** How well a slot suits a feat row: smaller is closer, null when it can't be its slot. */
function closeness(slot, item) {
  const daily = DAILY.test(item.label) || item.child
  if (slot.daily) return daily ? 0 : null
  if (DAILY.test(item.label)) return null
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
  // The apex counts like a boost: an Intelligence one opens trained skills too.
  readApex(reading)
  // Boosts open the trained skills Intelligence gives, which some picks wait for.
  reading.place()
  reading.dualClass()
  reading.junctions()
  // What a junction grants (a skill feat, a trained skill) was not offered until it was chosen.
  reading.place()
  readLanguages(reading)
  const beforeSkills = reading.c
  reading.skills()
  readSkillPotency(reading)
  reading.c = prune(reading.c, book)
  const judged = reading.c
  const marksJudged = { ...reading.marks }
  const leftBefore = reading.left.length
  reading.judge()
  // Spells need every pick in place: a source is found through the class, dedication or choice that gives it.
  reading.spells()
  const restore = (skip = new Set()) => {
    for (const [id, slot] of Object.entries(judged.slots)) if (!skip.has(id) && !(id in reading.c.slots)) { reading.c = withSlot(reading.c, id, slot); if (marksJudged[id]) reading.marks[id] = marksJudged[id] }
  }
  // Feats judged before the spells may need what the spells fill (the cleric's font from its caster): judge them again.
  restore()
  reading.left.length = leftBefore
  reading.judge()
  // An apparition named by the spells trains skills and Lores: the plan is solved again with what they give, and the
  // feats judged before are judged again against it.
  if (reading.apparitionsGuessed) {
    const replan = reading.view.build.slots.filter((s) => s.kind === 'skills' || s.kind === 'skill' || (s.kind === 'choice' && isSkillChoice(s)))
    const homes = new Set(replan.map((s) => s.id.split('#')[0]))
    restore(homes)
    for (const home of homes) { delete reading.marks[home]; reading.c = withSlot(reading.c, home, beforeSkills.slots[home] || null) }
    reading.skills()
    reading.c = prune(reading.c, book)
    reading.left.length = leftBefore
    reading.judge()
  }
  const report = reading.report()
  return { character: reading.c, report }
}
