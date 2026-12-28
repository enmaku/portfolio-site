// Reading a character: the sheet, the plan and what a picker shows. Worked out when asked for, and once per character.
import { withCurse, curseboundMax } from './conditions/curse.js'
import { Build } from './build/build.js'
import { KINDS } from './build/kinds/index.js'
import { knownLanguages } from './build/kinds/languages.js'
import { ATTACKS, DEFENSES } from './numbers/actor.js'
import { altered } from './numbers/alter.js'
import { itemRank } from './numbers/itemRank.js'
import { statsOf, gearAt } from './numbers/stats/index.js'
import { factsOf } from './numbers/facts.js'
import { formulasOf } from './numbers/formulas.js'
import { repertoireAt } from './runesmith.js'
import { strikesOf } from './numbers/stats/strikes.js'
import { answerOf, withSlot, splitChoice } from './character.js'
import { handsInUse, MAX_HANDS, wornArmor } from './gear/inventory.js'
import { activeRunes, runeLines, runesOn, shieldNumbers } from './gear/runes.js'
import { withArmamentRune, blessedShield } from './gear/blessings.js'
import { runeTargets, transferPlan } from './gear/transfer.js'
import { runeChoices } from './gear/etching.js'
import { itemValue } from './gear/value.js'
import { runeContext } from './numbers/stats/index.js'
import { weigh, coinTenths } from './gear/bulk.js'
import { apexOf, itemChoices, withItemConditions } from './gear/itemRules.js'
import { lightMortarOf } from './gear/lightMortar.js'
import { snareDc } from './gear/snares.js'
import { planOf } from './plan.js'
import { petsOf } from './pets/index.js'
import { thrallsOf } from './thralls.js'
import { castingOf } from './casting/view.js'
import { itemCasting } from './casting/items.js'
import { focusOf } from './casting/focus.js'
import { withUses } from './casting/innate.js'
import { poolOf, hpUnder } from './table.js'
import { omit } from './omit.js'
import { predicatesOf } from './prerequisites/check.js'
import { optionOf } from './rulebook.js'
import { deityOf } from './deities.js'

/** The focus spells with the pool and what is spent of it; `dc` and `attack` of each source are stat keys. */
function focusSheet({ spells, sources }, stats, table) {
  const pool = stats['focus-pool']?.value || 0
  return { spells, sources, pool, used: Math.min(table.casting?.focus?.used || 0, pool) }
}

const names = (p, option) => p === option || !!(p.or || p.and)?.some((x) => names(x, option))

/** Resistances from runes (Energy-resistant, the Forgefather's seal) on the worn armor: of one type only the highest resistance counts. */
function withRuneResistances(facts, gear) {
  const runes = activeRunes(wornArmor(gear)?.etched).filter((r) => r.resist)
  if (!runes.length) return facts
  let resistances = facts.defences.resistances
  for (const r of runes) {
    const type = r.ref.selections?.damageType || r.type
    if (!type) continue
    const label = type[0].toUpperCase() + type.slice(1)
    const same = resistances.find((x) => x.label === label)
    if (same && same.value >= r.resist) continue
    resistances = [...resistances.filter((x) => x !== same), { label, value: r.resist, from: `${r.name} rune` }]
  }
  return { ...facts, defences: { ...facts.defences, resistances } }
}

export class View {
  #sheet; #plan; #build; #pets; #own; #items
  constructor(character, book) { this.character = character; this.book = book }

  /** @internal The actions read it; the interface and tests use the getters below. */
  get build() { return (this.#build ??= new Build(this.character, this.book)) }
  get level() { return this.character.level }

  /** The deity and what it grants: the table's row with `id`, `name` and `from` ('class', or 'details' when the class asks for none). */
  get deity() {
    const found = deityOf(this.build, this.level)
    return found && { ...found.entry.system.deity, id: found.entry.id, name: found.entry.name, from: found.from }
  }

  /** Every number and fact of the character at its level. */
  get sheet() {
    if (this.#sheet) return this.#sheet
    const { build, level, character } = this
    const actor = build.at(level)
    const { proficiencies } = actor.data.system
    const stats = { ...this.#ownStats, ...this.petSheet.stats }
    const facts = factsOf(actor)
    const ranks = (group, names) => Object.fromEntries(names.map((k) => [k, group[k].rank]))
    return (this.#sheet = {
      level, name: character.name,
      attributes: Object.fromEntries(Object.entries(actor.attributes).map(([k, a]) => [k, { label: a.label, modifier: a.modifier, partial: a.partial, from: a.from }])),
      keyAttribute: actor.data.system.keyAttribute || null,
      stats, strikes: strikesOf(gearAt(build, actor), stats), ...withRuneResistances(facts, gearAt(build, actor)), lightMortar: lightMortarOf(build, actor),
      focus: focusSheet(focusOf(actor, build.inPlay(level)), stats, character.table),
      innate: withUses(facts.innate).map((r) => ({ ...r, used: Math.min(character.table.casting?.innate?.used?.[r.key] || 0, r.max || 0) })),
      formulas: formulasOf(build, level, actor.attributes),
      repertoire: repertoireAt(build, level),
      size: actor.size || null, traits: [...actor.traits].sort(), languages: knownLanguages(build, level),
      proficiencies: { attacks: ranks(proficiencies.attacks, ATTACKS), defenses: ranks(proficiencies.defenses, DEFENSES), spellcasting: proficiencies.spellcasting.rank },
      entries: build.inPlay(level).map((e) => ({ entry: altered(actor, this.book, e.entry), level: e.level, slot: e.home, from: e.parent?.entry.name || null, choices: Object.values(e.labels) })),
      unmodelled: [...build.unmodelled, ...actor.skipped].map((x) => ({ id: x.entry.id, name: x.entry.name, key: x.key })),
    })
  }

  /** An entry as the character's alterations leave it: `altered` names what changed it. */
  entry(id) { const found = this.book.get(id); return found && altered(this.build.at(this.level), this.book, found) }

  /** Refs whose id the rules bundle doesn't have, kept as they are: [{ id, name, slot? }], `slot` for a choice of the plan. */
  get unresolved() {
    const { character: c, book } = this
    return [...this.plan.map((s) => s.id).concat(Object.keys(c.slots)).filter((id, i, all) => c.slots[id] && all.indexOf(id) === i).flatMap((slot) => book.missingIn(c.slots[slot].value).map((x) => ({ ...x, slot }))),
      ...book.missingIn([c.spellcasting, c.inventory, c.pets])]
  }

  get #ownStats() { return (this.#own ??= statsOf(this.build, this.build.at(this.level), this.character)) }

  /** @internal Pets and their numbers, which `sheet.stats` holds too. */
  get petSheet() { return (this.#pets ??= petsOf(this.build, this.level, () => this.#ownStats)) }
  /** The character's pets, with their choices and what their cards show: see pets/index.js. */
  get pets() { return this.petSheet.pets }

  /** The spellcasting sources: see casting/view.js. */
  get casting() { return castingOf(this) }

  /**
   * The necromancer's thralls, which are not pets (thralls.js): each source's stat block and creation limit, with the
   * Strike's attack worked out from the spell attack modifier it names.
   */
  get thralls() {
    const { stats } = this.sheet
    return thrallsOf(this.build, this.level).map((t) => ({ ...t, attack: stats[t.attack]?.value ?? null }))
  }

  /**
   * The sources that run on charges (casting/items.js): each staff, `wands` for all wands, and the player's own, with
   * { max, used }; a wand's are on each of its spells.
   */
  get itemSources() {
    const { stats } = this.sheet
    const counted = (key) => {
      const max = stats[`charges:${key}`]?.value ?? 0
      return { max, used: Math.min(this.character.table.casting?.[key]?.charges || 0, max) }
    }
    return this.#itemCasting.sources.map((found) => omit(found, 'base')).map((s) => {
      if (s.kind === 'wands') return { ...s, spells: s.spells.map((w) => ({ ...w, ...counted(w.key) })) }
      if (!s.expend) return { ...s, ...counted(s.key) }
      const extra = this.character.table.casting?.[s.key]?.extra || 0
      const over = extra > s.expend.most ? [`${extra} charges from expended spells; ${s.expend.spells} of your slots give ${s.expend.most} at most`] : []
      return { ...s, ...counted(s.key), extra, issues: [...s.issues, ...over] }
    })
  }
  /** What an item casts, with why it is no source ('' when it is one); null for one that casts nothing. */
  itemMagic(uid) { return this.#itemCasting.items[uid] || null }
  get #itemCasting() { return (this.#items ??= itemCasting(this.build, this.level)) }

  /** { current, max, temp } HP in play, of the character, or of the pet `who` under its `max`. */
  hp({ who, max } = {}) { return hpUnder(poolOf(this.character.table, who), max ?? this.sheet.stats.hp.value) }

  /** The most Cursebound can be here; 0 without an oracular curse. */
  get curseboundMax() { return curseboundMax(this.build.inPlay(this.level)) }

  /** The conditions on the character, or on the pet `who`: what was applied, what the items in use bring, and Encumbered while the Bulk says so. */
  conditions(who = 'self') {
    const own = this.character.table.conditions?.[who] || []
    if (who !== 'self') return own
    const applied = withItemConditions(withCurse(own, this.build.inPlay(this.level)), this.gear, this.build.at(this.level))
    if (this.character.table.unburdened || !this.bulk.encumbered || applied.some((c) => c.id === 'encumbered')) return applied
    return [...applied, { id: 'encumbered', auto: 'Bulk' }]
  }

  /** Everything the character owns, in its order, as it is in play: see gear/inventory.js. */
  get gear() { return this.build.gear }
  apexOf(uid) { return apexOf(this.gear, this.level, uid) }
  itemChoices(uid) { return itemChoices(this.gear.find((g) => g.uid === uid)) }
  /** The DC to announce on setting a snare the character owns, or null (gear/snares.js). */
  snareDc(uid) { return snareDc(this.gear.find((g) => g.uid === uid), this.build.inPlay(this.level), this.sheet.stats['class-dc']?.value) }
  get hands() { return { used: handsInUse(this.gear), max: MAX_HANDS } }

  /** The runes on an item and what they do there (gear/runes.js), or null for one that takes none. */
  runesOn(uid) { return this.#onItem(uid, (g, ctx) => withArmamentRune(this.build, this.level, g, runesOn(g, this.book, ctx))) }
  /** The price lines of an item's runes (gear/runes.js). */
  /** Whether the item came free with a choice, so it sells for nothing of its own (#1040). */
  isGranted(uid) { return !!this.character.inventory.items.find((x) => x.uid === uid)?.granted }
  runeLines(uid) { return this.#onItem(uid, (g, ctx) => runeLines(g, this.book, ctx)) || [] }
  /** What could be etched into one place of an item, with why not: see gear/etching.js. */
  runeChoices(uid, slot, index, free) { return runeChoices(this, uid, slot, index, free) }
  /** Where a rune of an item can move, and what a transferRune action would do: see gear/transfer.js. */
  runeTargets(uid, slot, index, options) { return runeTargets(this, uid, slot, index, options) }
  transferPlan(action) { return transferPlan(this, action) }
  /** One of an item with its runes and material: { cp, level, lines } (gear/value.js). */
  valueOf(uid) { return this.#onItem(uid, (g) => g.entry && itemValue(g.entry, { material: g.material, runes: this.runeLines(uid) })) }
  /** A shield's { hardness, maxHp, bt } with its reinforcing rune. */
  shield(uid) {
    return this.#onItem(uid, (g) => {
      if (g.kind !== 'shield') return false
      const { reinforcing } = runesOn(g, this.book, { abp: false, level: this.level })
      if (!this.build.inPlay(this.level).some((e) => e.entry.id === 'classFeature:blessed-shield')) return shieldNumbers(g.entry, reinforcing)
      const blessing = blessedShield(this.level, g.entry, reinforcing)
      const numbers = shieldNumbers(g.entry, blessing.reinforcing)
      return { ...numbers, hardness: numbers.hardness + blessing.hardness }
    })
  }
  #onItem(uid, read) {
    const g = this.gear.find((x) => x.uid === uid)
    return g ? read(g, runeContext(this.build, this.level)) || null : null
  }

  /**
   * What the items weigh, in Bulk: { tracked, total, coins, limit, max, encumbered, overMax, of: { uid: Bulk, contents included },
   * containers: { uid: { capacity, load, ignored, extradimensional } } }. With No bulk tracking nothing is ever too much.
   */
  get bulk() {
    const { stats } = this.sheet
    const { of, containers } = weigh(gearAt(this.build, this.build.at(this.level)).filter((g) => !g.granted))
    const [total, limit, max] = ['bulk', 'bulk-encumbered', 'bulk-max'].map((k) => stats[k]?.value ?? 0)
    const tracked = !!stats.bulk
    const { variants, inventory } = this.character
    return {
      tracked, total, limit, max, coins: tracked && !variants.weightlessCoins ? coinTenths(inventory.money) / 10 : 0,
      // A leftover fraction rounds down against the limits.
      encumbered: tracked && Math.floor(total) > limit, overMax: tracked && Math.floor(total) > max,
      of: Object.fromEntries(Object.entries(of).map(([uid, n]) => [uid, n / 10])),
      // Pack Rat fits more into mundane containers, and a container with no capacity (Chair Storage, #907) keeps none.
      containers: Object.fromEntries(Object.entries(containers).map(([uid, c]) => [uid, { ...c, load: c.load / 10, capacity: c.capacity === null || c.extradimensional ? c.capacity : c.capacity * (this.sheet.bulk.containerMultiplier ?? 1) }])),
    }
  }
  /** Invested items against the day's limit: 10, unless a feat raises it (Player Core, "Investing Magic Items"). */
  get investment() {
    return { count: this.gear.filter((g) => g.invested).length, max: this.build.at(this.level).data.system.resources?.investiture?.max || 10 }
  }

  /** The proficiency with a weapon or armor, by its entry id: { rank, from }. Better than its category's where a class or feat says so. */
  rankWith(id) { return itemRank(this.build.at(this.level), this.book, this.book.get(id)) }

  /** @returns {import('./plan.js').PlanSlot[]} */
  get plan() { return (this.#plan ??= planOf(this.build)) }
  slot(id) { return this.plan.find((s) => s.id === id) || null }

  /** The picks from this slot's level on whose prerequisites name an entry. */
  neededBy(id, entryId) {
    const [slot, entry] = [this.slot(id), this.book.get(entryId)]
    if (!slot || !entry) return []
    return this.plan.filter((s) => s.id !== id && s.level >= slot.level && s.kind === 'feat' && !s.dormant && this.book.get(s.value?.id) && predicatesOf(this.book, this.book.get(s.value.id)).some((p) => names(p, optionOf(entry))))
  }

  /** What a slot offers, with the reason beside each option that doesn't fit. The shape depends on the kind: see build/kinds. */
  choice(id) {
    const { build } = this
    const slot = build.bySlot.get(id)
    if (!slot) return null
    const value = answerOf(this.character, id)
    const kind = KINDS[slot.kind]
    const without = splitChoice(id) || !this.character.slots[id] ? build : new Build(withSlot(this.character, id, null), this.book)
    return { ...kind.choice({ build, slot, value, without }), filled: kind.filled({ build, slot, value }) }
  }
}
