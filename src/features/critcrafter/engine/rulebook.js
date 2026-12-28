// The rules bundle, indexed for the engine. One per bundle, cached.
import { Options } from './rules/predicate.js'
import { loreId, words } from './text/labels.js'
import { PET_REFS } from './pets/index.js'
import { deityEntries } from './deities.js'
import { runeEntries, RUNE } from './runesmith.js'

const books = new WeakMap()
const VALUED = /^(deadly|fatal|fatal-aim|jousting|reload|scatter|thrown|two-hand|versatile|volley)-(?:d?\d+|[bps])$/

export function rulebookOf(bundle) {
  if (!books.has(bundle)) books.set(bundle, new Rulebook(bundle))
  return books.get(bundle)
}

// Foundry's item types in a choice filter, as bundle categories. Without a type a filter asks for feats and features.
const TYPES = {
  feat: ['feat', 'classFeature', 'ancestryFeature'], heritage: ['heritage'], ancestry: ['ancestry'], action: ['action'], spell: ['spell'], background: ['background'], deity: ['deity'],
}

const GEAR = ['weapon', 'armor', 'shield', 'equipment']

class Rulebook {
  constructor(bundle) {
    this.version = bundle.version
    this.bundle = bundle.bundle // its id
    this.aliases = bundle.aliases || []
    this.byId = new Map(bundle.entries.map((e) => [e.id, e]))
    this.lists = new Map()
    for (const e of bundle.entries) {
      if (!this.lists.has(e.category)) this.lists.set(e.category, [])
      this.lists.get(e.category).push(e)
    }
    for (const list of this.lists.values()) list.sort((a, b) => a.name.localeCompare(b.name))
    this.options = new WeakMap()
    /** Ids this release renamed, old to new. */
    this.moved = new Map((bundle.aliases || []).filter((a) => a.kind === 'id' && a.to.length === 1).map((a) => [a.from, a.to[0]]))
    for (const e of deityEntries(this.get('table:deities'), this)) {
      this.byId.set(e.id, e)
      if (!this.lists.has('deity')) this.lists.set('deity', [])
      this.lists.get('deity').push(e)
    }
    this.lists.get('deity')?.sort((a, b) => a.name.localeCompare(b.name))
    const runes = runeEntries(this.get('table:runesmith-runes')).sort((a, b) => a.name.localeCompare(b.name))
    for (const e of runes) this.byId.set(e.id, e)
    this.lists.set(RUNE, runes)
    this.repertoire = this.get('table:runic-repertoire')?.rows || []
    /** Prerequisites written by hand, by their published text in lower case. */
    this.prerequisites = new Map(this.list('table').filter((t) => t.id.startsWith('table:prerequisites')).flatMap((t) => t.rows.map((r) => [r.text.toLowerCase(), r.predicate])))
    this.featSlots = this.list('table').filter((t) => t.id.startsWith('table:feat-slots-')).flatMap((t) => t.rows)
    this.tactics = this.list('table').filter((t) => t.id.startsWith('table:tactics-')).flatMap((t) => t.rows)
    /** Skills that stand in for another in a feat's prerequisites (Deceptive Tactics). */
    this.standIns = this.list('table').filter((t) => t.id.startsWith('table:prerequisites')).flatMap((t) => t.standIns || [])
    this.formulas = this.list('table').filter((t) => t.id.startsWith('table:formulas-')).flatMap((t) => t.rows)
    /** The level each time a feat is taken needs, where taking it again waits for one. */
    this.takeLevels = new Map(this.list('table').filter((t) => t.id.startsWith('table:take-levels-')).flatMap((t) => t.rows.map((r) => [r.from, r.levels])))
    this.grantedKeys = this.list('table').filter((t) => t.id.startsWith('table:key-attributes-')).flatMap((t) => t.rows)
    this.criticalSpecializations = new Map(this.list('table').filter((t) => t.id.startsWith('table:critical-specializations')).flatMap((t) => t.rows.map((r) => [r.group, r.text])))
  }
  get(id) { return this.byId.get(id) || null }
  /** The ids a Pathbuilder display name stands for by the alias table, by its name key (pathbuilder/names.js). */
  aliasIds(key) {
    this.nameAliases ??= new Map(this.aliases.filter((a) => a.kind === 'name').map((a) => [a.from, a.to]))
    return this.nameAliases.get(key) || []
  }
  list(category) { return this.lists.get(category) || [] }
  /** Entries a choice's filter may look through, or null for a kind of item the engine can't list. */
  ofType(type = 'feat') {
    if (type === 'background') return this.list('background')
    if (GEAR.includes(type)) return this.list('equipment').filter((e) => e.foundry.type === type)
    return TYPES[type]?.flatMap((c) => this.list(c)) ?? null
  }
  /** The traits the published creatures have. */
  get creatureTraits() {
    this.traitList ??= [...new Set(this.list('creature').flatMap((c) => c.system.traits?.value || []))].sort()
    return this.traitList
  }

  /** What a filter such as "item:trait:general" is asked about. */
  itemOptions(entry) {
    if (!this.options.has(entry)) {
      const s = entry.system
      const slug = entry.id.split(':')[1]
      const own = [`item:${slug}`, `item:slug:${slug}`, `item:type:${{ classFeature: 'feature', ancestryFeature: 'feature' }[entry.category] || entry.category}`,
        // A trait with a value ("fatal-d10", "scatter-10") also answers to its name, as in Foundry.
        ...(s.traits?.value || []).flatMap((t) => [`item:trait:${t}`, ...(VALUED.test(t) ? [`item:trait:${t.replace(VALUED, '$1')}`] : [])]), ...(s.traits?.otherTags || []).map((t) => `item:tag:${t}`), ...(s.traits?.traditions || []).map((t) => `item:tradition:${t}`),
        `item:category:${typeof s.category === 'string' ? s.category : entry.category.toLowerCase()}`, `item:rarity:${s.traits?.rarity || 'common'}`,
        ...(entry.category === 'equipment' ? gearOptions(entry) : []), ...(entry.category === 'spell' && Object.keys(s.damage || {}).length ? ['item:damaging'] : []), ...(entry.category === 'spell' ? castOptions(s.time?.value) : []), ...(s.ancestry?.slug ? [`item:ancestry:${s.ancestry.slug}`] : [])]
      const level = s.level?.value ?? s.level ?? 0
      this.options.set(entry, new Options(own, (t) => (t === 'item:level' || t === 'item:rank' ? level : null)))
    }
    return this.options.get(entry)
  }

  /** Every ref { id, name } inside a value whose id the bundle doesn't have, as { id, name }. */
  missingIn(value) {
    if (!value || typeof value !== 'object') return []
    const { id, name } = value
    const own = typeof id === 'string' && typeof name === 'string' && !this.has(id) ? [{ id, name }] : []
    const inside = Object.values(value.selections || {}).filter((v) => typeof v === 'string' && this.isId(v) && !this.has(v)).map((v) => ({ id: v, name: v.split(':')[1] }))
    return [...own, ...inside, ...Object.values(value).flatMap((v) => this.missingIn(v))]
  }
  /** Whether a text looks like an entry's id: "feat:…", not "lore:…". */
  isId(text) { return text.includes(':') && this.lists.has(text.split(':')[0]) }
  // A pet's choices name rows of its own tables, not entries of the bundle.
  has(id) { return this.byId.has(id) || PET_REFS.has(id) || /^(familiarAbility|eidolonType):/.test(id) || this.languages.some((l) => l.id === id) }

  /** Languages named by the ancestries: the bundle has no list of its own. */
  get languages() {
    if (!this.languageList) {
      const all = new Set(this.list('ancestry').flatMap((a) => [...(a.system.languages?.value || []), ...(a.system.additionalLanguages?.value || [])]))
      this.languageList = [...all].filter((slug) => slug !== 'common').sort().map((slug) => ({ id: `language:${slug}`, name: languageName(slug) }))
    }
    return this.languageList
  }
  /** The weapon groups, as the published weapons name them. */
  get weaponGroups() {
    this.groupList ??= [...new Set(this.list('equipment').filter((e) => e.foundry.type === 'weapon' && e.system.group).map((e) => e.system.group))].sort()
    return this.groupList
  }
  /** Lores the published backgrounds teach, as suggestions: any other can be typed. */
  get lores() {
    this.loreList ??= [...new Set(this.list('background').flatMap((b) => b.system.trainedSkills?.lore || []).map(loreId))].sort()
    return this.loreList
  }
}

const OPTION = { classFeature: 'feature', ancestryFeature: 'feature' }
/** The roll option that says a character has an entry: "feature:maestro". */
export const optionOf = (entry) => `${OPTION[entry.category] || entry.category}:${entry.id.split(':')[1]}`

/** The actions casting a spell can take: "item:cast:1", and both of "1 to 3" that fit. */
const castOptions = (time = '') => (/^[123]( (to|or) [123])?$/.test(time) ? [...time.matchAll(/\d/g)].map(([n]) => `item:cast:${n}`) : [])
/** What a proficiency's definition asks about a weapon or armor. */
function gearOptions({ foundry, system: s }) {
  const own = [`item:type:${foundry.type}`, `item:group:${s.group}`, `item:base:${s.baseItem}`]
  if (foundry.type === 'weapon') own.push(s.range ? 'item:ranged' : 'item:melee', `item:usage:hands:${/two-hands/.test(s.usage?.value) ? 2 : 1}`)
  return own
}

export const languageName = (slug) => words(slug).replace(/\b[a-z]/g, (c) => c.toUpperCase())
