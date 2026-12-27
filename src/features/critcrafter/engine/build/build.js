// One character's choices walked through the rules, level by level: which entries are in play, and which slots there are to
// fill, in the order they have to be made. Everything the engine says about a character is read from its build.
import { KNOWN, Options } from '../rules/predicate.js'
import { addEntry } from './entries.js'
import { computeActor } from '../numbers/actor.js'
import { gearOf } from '../gear/inventory.js'
import { SOURCES } from './sources/index.js'
import { MAX_LEVEL } from './levels.js'
import { dueTo } from '../rules/elements/choiceSet.js'

export class Build {
  constructor(character, book) {
    this.character = character
    this.book = book
    this.slots = [] // { id, level, kind, phase, label, ... }: see build/kinds
    this.entries = [] // what the character has: { entry, home, level, selected, parent, options }
    this.increases = [] // skill increases entries give: see rules/elements/skillIncrease.js
    this.gained = [] // roll options and the entry that set each: see gain()
    this.flags = {} // choices other rules read as actor flags
    this.gear = gearOf(character, book) // the same at every level
    this.unmodelled = [] // rule elements the engine doesn't apply: { entry, key }
    this.level = 1
    this.actors = new Map()
    this.options = new Options([], (term) => this.number(term), KNOWN)
    for (this.level = 1; this.level <= MAX_LEVEL; this.level++) for (const source of SOURCES) source(this)
    this.level = MAX_LEVEL
    this.slots = this.slots.map((s, i) => ({ s, i })).sort((a, b) => a.s.level - b.s.level || a.s.phase - b.s.phase || a.i - b.i).map(({ s }) => s)
    this.bySlot = new Map(this.slots.map((s) => [s.id, s]))
  }

  /** The numbers at a level, from the entries and picks known so far. */
  at(level) {
    if (!this.actors.has(level)) this.actors.set(level, computeActor(this, level, level > 1 ? this.at(level - 1) : null))
    return this.actors.get(level)
  }
  /** The numbers at a level as they are without one choice of an entry: what its options are measured against. */
  atWithout(level, inst, flag) { return computeActor(this, level, level > 1 ? this.at(level - 1) : null, { inst, rules: dueTo(inst.entry, flag) }) }
  /** A skill's rank at this level with nothing from one entry: whether that entry finds it trained already. */
  rankElsewhere(inst, skill) { return computeActor(this, this.level, this.level > 1 ? this.at(this.level - 1) : null, null, new Set([inst])).skills[skill] || 0 }
  /** Answers "elsewhere:skill:society:rank" and "elsewhere:defense:light:rank", the ranks without this entry: whether it was trained already. */
  elsewhere(inst) {
    return (term) => {
      const [, kind, id] = term.match(/^elsewhere:(skill|defense):(.+?):rank/) || []
      if (!kind) return null
      const actor = computeActor(this, this.level, this.level > 1 ? this.at(this.level - 1) : null, null, new Set([inst]))
      return (kind === 'skill' ? actor.skills[id] : actor.data.system.proficiencies.defenses[id]?.rank) || 0
    }
  }
  /** Something the numbers from this level on read has been added. */
  changed(level = this.level) { for (const l of [...this.actors.keys()]) if (l >= level) this.actors.delete(l) }

  /** What predicates may ask while the build is walked: the level, and a skill's rank just before this choice. */
  number(term) {
    if (term === 'self:level') return this.level
    const skill = term.match(/^skill:(.+):rank$/)
    return skill ? this.at(this.level).skills[skill[1]] || 0 : null
  }

  /** An entry sets a roll option for good. `gained` keeps which one did: a prerequisite asks about a level, or without a pick. */
  gain(option, inst) { this.options.add(option); this.gained.push({ option, inst }); this.changed() }
  addSlot(slot) { this.slots.push({ level: this.level, ...slot }) }
  add(entry, spec) { return addEntry(this, entry, spec) }
  inPlay(level) { return this.entries.filter((e) => e.level <= level) }
}
