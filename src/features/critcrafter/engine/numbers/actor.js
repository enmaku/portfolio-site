// The character's numbers data at one level, in the layout Foundry's rule elements write to ("system.saves.will.rank"),
// built from the entries in play and the picks up to that level.
import { APPLY, isModelled } from '../rules/elements/index.js'
import { getPath } from '../rules/paths.js'
import { Options, supported, test } from '../rules/predicate.js'
import { valueOf } from '../character.js'
import { SKILLS, loreId } from '../text/labels.js'
import { attributesAt } from './attributes.js'
import { keyAttributeOf } from '../build/boostGroups.js'
import { gearOptions } from '../gear/options.js'
import { equippedShield, wornArmor } from '../gear/inventory.js'
import { applyApex, itemChoices, itemInstances, itemOptions } from '../gear/itemRules.js'
import { originFacts } from './origins.js'
import { abpAt } from '../abp.js'
import { curseboundOf, curseOptions } from '../conditions/curse.js'
import { inForm, innovationItem, isSecondForm, secondFormOptions } from '../gear/innovation.js'

const rank = (n = 0) => ({ rank: n })
export const ATTACKS = ['unarmed', 'simple', 'martial', 'advanced']
export const DEFENSES = ['unarmored', 'light', 'medium', 'heavy']
const SAVES = ['fortitude', 'reflex', 'will']

/** Where a proficiency named by a class feature ("martial", "will", "fighter") is kept. */
export function proficiencyPath(slug, classSlug) {
  if (SAVES.includes(slug)) return `system.saves.${slug}.rank`
  if (slug === 'perception') return 'system.perception.rank'
  if (slug === 'spellcasting') return 'system.proficiencies.spellcasting.rank'
  if (ATTACKS.includes(slug)) return `system.proficiencies.attacks.${slug}.rank`
  if (DEFENSES.includes(slug)) return `system.proficiencies.defenses.${slug}.rank`
  return slug === classSlug ? `system.proficiencies.classDCs.${slug}.rank` : null
}

class Actor {
  constructor(build, level) {
    this.level = level
    this.book = build.book
    this.dexCaps = [] // { value, label }: limits on the Dexterity in AC besides the armor's own
    this.adjustments = [] // AdjustModifiers: changes to the FlatModifiers of one slug
    this.modifiers = [] // FlatModifiers, before their predicates are asked
    this.rankFrom = {} // path -> the name of what gave the rank it has
    this.trainings = [] // fixed skill trainings, to find the ones that are doubled
    this.traits = new Set()
    this.already = {} // slot id -> what its picks met: the skills it trains that were trained, or the rank its increase raised
    this.skipped = []
    this.facts = [] // see rules/fact.js
    this.copies = (entry) => build.inPlay(level).filter((e) => e.entry === entry).length
    const s = this.data = {
      level,
      system: {
        details: { level: { value: level }, class: { trait: null }, ancestry: { trait: null } }, abilities: {}, perception: rank(),
        attributes: { dying: { max: 4, recoveryDC: 10 }, reach: { base: 5 }, familiarAbilities: { value: 0 } },
        resources: { focus: { max: 0 }, investiture: { max: 10 } }, crafting: { entries: {} }, movement: { speeds: { land: { value: 0 } } },
        saves: Object.fromEntries(SAVES.map((k) => [k, rank()])), skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, rank()])),
        proficiencies: { attacks: Object.fromEntries(ATTACKS.map((k) => [k, rank()])), defenses: Object.fromEntries(DEFENSES.map((k) => [k, rank()])), classDCs: {}, spellcasting: rank() },
        build: { languages: { granted: [], max: 0 } },
      },
      flags: { system: structuredClone(build.flags) },
      inventory: { bulk: { maxAddend: 0, encumberedAfterAddend: 0 } },
    }
    this.lookup = (path) => { const v = getPath(s, path.replace(/^actor\./, '').replace(/^(abilities|attributes)\./, 'system.$1.')); return typeof v === 'number' ? v : null }
    const suit = wornArmor(build.gear)
    const armor = suit?.entry.system
    const shield = equippedShield(build.gear)?.entry.system
    const potency = build.character.variants.abp ? abpAt(level).defense : (suit?.invested && suit.runes?.potency) || 0
    // Armor specialization names it `armor`, Disarming Intercept `actor.wornArmor`.
    s.wornArmor = s.armor = { system: { acBonus: armor?.acBonus || 0, runes: { potency } } }
    s.heldShield = { system: { level: { value: shield?.level?.value || 0 } } }
    s.system.attributes.shield = { ac: shield?.acBonus || 0 }
    const worn = gearOptions(build.gear)
    // What an entry of a later level sets isn't so yet (a gate opened at 9, a junction taken at 5).
    const by = new Map()
    for (const g of build.gained) by.set(g.option, Math.min(g.inst.level, by.get(g.option) ?? Infinity))
    this.options = new Options([...[...build.options.set].filter((o) => !(by.get(o) > level)), ...worn.set], (term) => {
      if (term === 'self:level') return level
      if (term in worn.numbers) return worn.numbers[term]
      const attribute = term.match(/^attribute:(\w+):mod$/)
      if (attribute) return this.attributes?.[attribute[1]]?.modifier ?? null
      const skill = term.match(/^skill:(.+):rank$/)
      return skill ? this.skills[skill[1]] || 0 : null
    }, [...build.options.known, ...worn.known])
    // Cursebound is the one condition the curse's own rule elements ask about.
    const cursed = curseOptions(curseboundOf(build.character))
    this.options = this.options.with([...cursed.set], (t) => cursed.lookup(t))
    this.options.close('self:condition:cursebound')
    s.conditions = { cursebound: { value: curseboundOf(build.character) } }
  }
  get skills() { return Object.fromEntries(Object.entries(this.data.system.skills).map(([k, v]) => [k, v?.rank || 0])) }
  /** Remember what gave a rank, and which skills an origin trains by itself. */
  noteRank(path, now, before, { inst, fixed }) {
    if (now && typeof now === 'object') { path = `${path}.rank`; now = now.rank; before = before?.rank }
    if (!path.endsWith('.rank')) return
    if (now !== before) this.rankFrom[path] = inst.entry.name
    const skill = path.match(/^system\.skills\.(.+)\.rank$/)?.[1]
    if (skill && fixed && inst.level === 1 && this.level === 1) this.trainings.push(skill)
  }
  raise(path, to, inst, fixed = false) {
    const keys = path.split('.')
    let v = this.data
    for (const k of keys.slice(0, -1)) v = v[k] ??= {}
    const before = v.rank || 0
    v.rank = Math.max(before, to)
    this.noteRank(path, v.rank, before, { inst, fixed })
  }
  skip(inst, key) { this.skipped.push({ entry: inst.entry, key }) }
}

/** @param {{inst, rules}|null} skip rules of one entry to leave out. @param {Set} out entries to leave out. */
export function computeActor(build, level, before, skip = null, out = new Set()) {
  const { character } = build
  const actor = new Actor(build, level)
  actor.levelless = !!character.variants.proficiencyWithoutLevel
  actor.abp = character.variants.abp ? abpAt(level) : null
  const sys = actor.data.system
  const own = build.gear.find((g) => g.forms)
  const second = isSecondForm(own)
  const entries = build.inPlay(level).filter((e) => !out.has(e) && inForm(e, second))
  if (second) {
    const gained = build.gained.filter((g) => g.inst.level <= level)
    const known = actor.options.known
    actor.options = new Options(secondFormOptions(actor.options.set, gained, build.book, own.entry), actor.options.lookup.bind(actor.options), known)
  }
  const cls = entries.find((e) => e.entry.category === 'class')?.entry
  const ancestry = entries.find((e) => e.entry.category === 'ancestry')?.entry
  const classSlug = cls?.id.split(':')[1] || null
  sys.details.class.trait = classSlug
  // What a spell alteration asks about a class's spellcasting ("spellcasting:category:prepared", "spellcasting:tradition:arcane").
  const casting = cls && build.book.list('table').find((t) => t.casting && t.casting !== 'archetype' && t.class === cls.id)
  if (casting) {
    actor.options.add(`spellcasting:category:${casting.casting}`)
    if (casting.tradition) actor.options.add(`spellcasting:tradition:${casting.tradition}`)
  }
  sys.details.ancestry.trait = ancestry?.id.split(':')[1] || null
  const heritage = entries.find((e) => e.entry.category === 'heritage')?.entry
  sys.details.heritage = { trait: heritage?.id.split(':')[1] || null }
  actor.data.class = { slug: classSlug }

  actor.attributes = attributesAt(build, level)
  applyApex(build.gear, level, actor.attributes)
  for (const option of itemOptions(build.gear)) actor.options.add(option)
  for (const [k, v] of Object.entries(actor.attributes)) sys.abilities[k] = { mod: v.modifier }
  if (ancestry) {
    actor.speed = ancestry.system.speed
    sys.movement.speeds.land.value = ancestry.system.speed
    actor.size = ancestry.system.size
    sys.attributes.reach.base = ancestry.system.reach ?? 5
    for (const t of [ancestry.id.split(':')[1], ...(ancestry.system.traits?.value || [])]) actor.traits.add(t)
  }
  // A heritage gives the character its traits too (a versatile heritage's ardande, talos; a heritage's fey, plant...),
  // and a versatile heritage's own name (hungerseed, whose granted trait is oni) is the trait its feat family uses.
  if (heritage) {
    if (!heritage.system.ancestry) actor.traits.add(heritage.id.split(':')[1])
    for (const t of heritage.system.traits?.value || []) actor.traits.add(t)
  }
  if (cls) {
    const c = cls.system
    const inst = { entry: cls, level: 1 }
    sys.keyAttribute = keyAttributeOf(build)
    actor.raise('system.perception.rank', c.perception, inst)
    for (const [k, v] of Object.entries(c.savingThrows)) actor.raise(`system.saves.${k}.rank`, v, inst)
    for (const k of ATTACKS) actor.raise(`system.proficiencies.attacks.${k}.rank`, c.attacks[k] || 0, inst)
    actor.raise('system.proficiencies.spellcasting.rank', c.spellcasting || 0, inst)
    for (const k of DEFENSES) actor.raise(`system.proficiencies.defenses.${k}.rank`, c.defenses[k] || 0, inst)
    // Every class is trained in its class DC (Player Core, "Class DC"); the class data doesn't say so.
    actor.raise(`system.proficiencies.classDCs.${classSlug}.rank`, 1, inst)
  }

  // Ranks reached at an earlier level stay.
  if (before) {
    for (const [id, r] of Object.entries(before.skills)) if (r) (sys.skills[id] ??= rank()).rank = r
    for (const [path, from] of Object.entries(before.rankFrom)) if (path.startsWith('system.skills.')) actor.rankFrom[path] = from
  }
  for (const inst of entries) {
    const { trainedSkills, subfeatures } = inst.entry.system
    for (const id of [...(trainedSkills?.value || []), ...(trainedSkills?.lore || []).map(loreId)]) actor.raise(`system.skills.${id}.rank`, 1, inst, true)
    for (const [slug, p] of Object.entries(subfeatures?.proficiencies || {})) {
      const path = proficiencyPath(slug, classSlug)
      if (path) actor.raise(path, p.rank, inst)
      // Another class's DC, which an archetype gives, with the attribute it is keyed to.
      else if (build.book.get(`class:${slug}`)) {
        actor.raise(`system.proficiencies.classDCs.${slug}.rank`, p.rank, inst)
        sys.proficiencies.classDCs[slug].attribute ??= p.attribute || 'str'
      }
    }
  }

  originFacts(actor, entries, ancestry)
  // The item that is the innovation stands for it, so that another of its kind gains nothing.
  const innovation = innovationItem(entries, build.gear)
  if (innovation) Object.assign(actor.data.flags.system, { trackedItems: { [innovation.flag]: innovation.uid }, innovationId: innovation.uid })
  // Worn and held items give their numbers too; their choices and grants aren't walked.
  const items = itemInstances(build.gear)
  const work = [...entries, ...items].flatMap((inst) => (inst.entry.system.rules || []).filter((rule) => (inst !== skip?.inst || !skip.rules.has(rule)) && !(innovation && rule.path === 'flags.system.innovationId')).map((rule) => ({ inst, rule })))
  for (const { inst, rule } of work) if (!isModelled(rule.key)) actor.skip(inst, rule.key)
  for (const { inst, rule } of work) if (APPLY[rule.key] && !supported(rule.predicate)) actor.skip(inst, `${rule.key} predicate`)
  for (const { inst, rule } of work) if (inst.uid && ((rule.key === 'ChoiceSet' && !itemChoices(inst).length) || rule.key === 'GrantItem')) actor.skip(inst, rule.key)
  const todo = work.filter(({ rule }) => APPLY[rule.key]).map((w) => ({ ...w, handler: APPLY[w.rule.key] })).map((w) => ({ ...w, at: w.handler.priority?.(w.rule) ?? 0 }))
  const run = (list) => { for (const { inst, rule, handler } of list) handler.apply({ actor, inst, rule, injection: { inst, actor: actor.data } }) }
  todo.sort((a, b) => a.at - b.at)
  // The number of languages may follow a skill's rank (Multilingual), so it waits for the increases.
  const late = (w) => w.at >= 100 || !!w.handler.late?.(w.rule)
  run(todo.filter((w) => !late(w)))
  if (before) for (const [id, r] of Object.entries(before.skills)) if ((sys.skills[id]?.rank || 0) < r) (sys.skills[id] ??= rank()).rank = r

  // The player's own trainings, then this level's skill increases on top of everything trained by now.
  for (const slot of build.slots) {
    if (slot.level > level || slot.dormant) continue
    const v = valueOf(character, slot.id)
    if (slot.kind === 'skills') actor.already[slot.id] = (v || []).filter((id) => sys.skills[id]?.rank).map((id) => ({ id, from: actor.rankFrom[`system.skills.${id}.rank`] }))
    if (slot.kind === 'skill' && v) actor.already[slot.id] = sys.skills[v]?.rank || 0
    if (slot.kind === 'skills') for (const id of v || []) actor.raise(`system.skills.${id}.rank`, 1, { entry: { name: slot.label, category: 'choice' }, level: slot.level })
    if (slot.kind === 'skill' && v && slot.level === level) actor.raise(`system.skills.${v}.rank`, Math.min(4, (sys.skills[v]?.rank || 0) + 1), { entry: { name: `${slot.label} (level ${level})` }, level })
  }
  run(todo.filter(late))
  return actor
}

/** A modifier's answer for one statistic: true (counts), null (depends on the moment) or false. */
export const applies = (actor, modifier, options, numbers) => test(modifier.predicate, actor.options.with(options, numbers))
