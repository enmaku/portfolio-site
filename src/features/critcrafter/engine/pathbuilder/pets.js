// The export's pets written as typed records (#801). Pathbuilder keeps a companion's and a familiar's choices and an inventor's
// modifications; of an eidolon only the type, which is a choice of the plan, and of followers, swarms and hordes only the
// feats. What it leaves out stays unchosen on the card.
import table from '../../../../../functions/critcrafter/data/pets/animal-companions.json' with { type: 'json' }
import { INCREDIBLE, SPECIALIZATIONS } from '../pets/companion/data.js'
import { MODIFICATIONS } from '../pets/construct/data.js'
import { SPECIFIC } from '../pets/familiar/specific.js'
import { KINDS } from '../pets/index.js'
import { nameKey, matching } from './names.js'

const kindOf = Object.fromEntries(KINDS.map((k) => [k.kind, k]))
const list = (v) => (Array.isArray(v) ? v : [])
const text = (v) => String(v ?? '').trim()
const slug = (name) => nameKey(name).replace(/ /g, '-')

/** The entry of a table with this name, else an id made from it: the card then says its numbers aren't available. */
const refIn = (prefix, rows, said) => {
  const found = rows.find(([, name]) => nameKey(name) === nameKey(said))
  return { id: `${prefix}:${found ? found[0] : slug(said)}`, name: found ? found[1] : said }
}
const named = (object) => Object.entries(object).map(([key, x]) => [key, x.name])

const ITEM_CATEGORIES = ['equipment', 'weapon', 'armor', 'shield', 'consumable', 'backpack', 'treasure']
const BARDING = { 'barding light': 'light-barding', 'barding light large': 'light-barding', 'barding heavy': 'heavy-barding-small-or-medium', 'barding heavy large': 'heavy-barding-large' }

/** A pet's gear, in the shape the character's has. What the rules bundle doesn't have is kept by name. */
function gearOf(reading, key, entry, kept) {
  const { book } = reading
  const out = []
  const add = (ref, more) => out.push({ uid: `${key}-${more.worn ? 'barding' : `gear-${out.length + 1}`}`, item: ref, qty: 1, in: null, ...more, imported: true })
  const item = (name) => {
    for (const category of ITEM_CATEGORIES) {
      const [found] = matching(book, book.list(category), name)
      if (found) return { id: found.id, name: found.name }
    }
    kept.push({ pet: key, name })
    return { name, unsupported: { kind: 'item' } }
  }
  const armor = text(entry.armor)
  if (armor && armor !== 'Unarmored') {
    const barding = book.get(`equipment:${BARDING[nameKey(armor)]}`)
    add(barding ? { id: barding.id, name: barding.name } : item(armor), { worn: true })
  }
  for (const row of list(entry.equipment)) {
    const [name, qty] = Array.isArray(row) ? row : [row]
    if (text(name)) add(item(text(name)), { qty: Math.max(1, Math.floor(Number(qty)) || 1) })
  }
  return out
}

// Pathbuilder glues what the pet is to its name: a companion's "<name> - <age> <animal>", or just "<age> <animal>".
const AGES = ['Young', 'Mature', ...Object.values(INCREDIBLE).map((x) => x.name.replace(/ \(.*\)$/, ''))]

function companionName(entry) {
  const name = text(entry.name)
  for (const age of AGES) {
    const kind = `${age} ${text(entry.animal)}`
    if (name === kind) return ''
    if (name.endsWith(` - ${kind}`)) return name.slice(0, -` - ${kind}`.length).trim()
  }
  return name
}

/** A familiar's is "<specific or Familiar> (<name>)", or just the first part. */
function familiarName(entry) {
  const name = text(entry.name)
  const base = text(entry.specific) || 'Familiar'
  if (name === base || name === 'Familiar') return ''
  return name.startsWith(`${base} (`) && name.endsWith(')') ? name.slice(base.length + 2, -1).trim() : name
}

function companion(reading, entry, key, kept) {
  const own = {}
  if (text(entry.animal)) own.animal = refIn('animal', table.rows.map((r) => [r.key, r.name]), text(entry.animal))
  if (entry.incredible && text(entry.incredibleType)) own.incredible = refIn('incredible', named(INCREDIBLE), text(entry.incredibleType))
  const specs = list(entry.specializations).map(text).filter(Boolean)
  if (specs.length) own.specializations = specs.map((s) => refIn('specialization', named(SPECIALIZATIONS), s))
  const equipment = gearOf(reading, key, entry, kept)
  return { name: companionName(entry), animalCompanion: own, ...(equipment.length ? { equipment } : {}) }
}

function familiar(reading, entry, key, kept) {
  const { book } = reading
  const own = {}
  const specific = text(entry.specific)
  if (specific) {
    own.specific = refIn('specific', named(SPECIFIC), specific)
    if (!SPECIFIC[own.specific.id.slice('specific:'.length)]) kept.push({ pet: key, name: specific })
  }
  // A Skilled that the specific familiar gives is one of those listed, and isn't a pick.
  let given = SPECIFIC[own.specific?.id.slice('specific:'.length)]?.granted.includes('skilled') ? 1 : 0
  const abilities = []
  for (const said of list(entry.abilities).map(text).filter(Boolean)) {
    const [found] = matching(book, book.list('familiarAbility'), said)
    if (found?.id === 'familiarAbility:skilled' && given) { given--; continue }
    abilities.push({ ability: found ? { id: found.id, name: found.name } : { id: `familiarAbility:${slug(said)}`, name: said } })
  }
  if (abilities.length) own.abilities = abilities
  const equipment = gearOf(reading, key, entry, kept)
  return { name: familiarName(entry), familiar: own, ...(equipment.length ? { equipment } : {}) }
}

const MODIFICATION_SLOTS = { 'initial modification': 'initial', 'breakthrough modification': 'breakthrough', 'revolutionary modification': 'revolutionary' }

function construct(reading, build) {
  if (!build.entries.some((e) => e.entry.id === 'classFeature:construct-innovation')) return null
  const modifications = {}
  for (const row of list(reading.build.inventorMods)) {
    let slot = MODIFICATION_SLOTS[nameKey(row.ref)]
    // A second initial modification is Manifold Modifications'.
    if (slot === 'initial' && modifications.initial) slot = 'manifold'
    if (slot && text(row.selection)) modifications[slot] = refIn('constructModification', named(MODIFICATIONS), text(row.selection))
  }
  return Object.keys(modifications).length ? { construct: { modifications } } : null
}

/** Construct companions from archetypes the editor has no rules for: the card says so. */
const OUTSIDE_CONSTRUCTS = ['Clockwork Reanimator Dedication', 'Rise, My Creature!']

function eidolon(reading, build, kept) {
  if (build.entries.some((e) => /^classFeature:.+-eidolon$/.test(e.entry.id))) return null
  const said = list(reading.build.specials).map((s) => text(s).match(/^(?!Manifest )(.+? Eidolon)(?: \(.+\))?$/)?.[1]).find(Boolean)
  if (!said) return null
  if (!build.entries.some((e) => e.entry.id === 'classFeature:eidolon')) {
    // What gives it was left out: the type waits with it, in the Dedication's row when that is what was left out.
    const { slot } = reading.left.find((l) => l.slot && nameKey(l.name) === 'summoner dedication') || {}
    reading.left.push({ ...(slot && { slot }), name: said, why: 'Nothing here gives the eidolon' })
    return null
  }
  kept.push({ pet: 'eidolon', name: said })
  return { eidolon: { type: { name: said, unsupported: { kind: 'classfeature' } } } }
}

/**
 * Store the export's pets on the character. Records are matched in order to what the rules give.
 * @returns {{ pet: string, name: string }[]} what of a pet is kept by name only
 */
export function readPets(reading) {
  const { build } = reading.view
  const kept = []
  const records = []
  const add = (kind, entries, read) => {
    const grants = kindOf[kind].grants(build)
    entries.forEach((entry, i) => {
      const key = i ? `${kindOf[kind].key}-${i + 1}` : kindOf[kind].key
      const got = read(entry, key)
      if (!got) return
      const { name, ...rest } = got
      records.push({ key, kind, ...(name ? { name } : {}), ...(grants[i] ? { grantedBy: grants[i].home } : {}), ...rest, imported: true })
    })
  }
  const real = (v) => list(v).filter((e) => e && typeof e === 'object')
  add('animalCompanion', real(reading.build.pets), (entry, key) => companion(reading, entry, key, kept))
  add('familiar', real(reading.build.familiars), (entry, key) => familiar(reading, entry, key, kept))
  add('construct', [construct(reading, build)].filter(Boolean), (got) => got)
  add('eidolon', [eidolon(reading, build, kept)].filter(Boolean), (got) => got)
  const outside = OUTSIDE_CONSTRUCTS.find((name) => reading.outside.some((o) => nameKey(o.name) === nameKey(name)))
  if (outside && !kindOf.construct.grants(build).length) {
    records.push({ key: 'construct', kind: 'construct', construct: {}, unsupported: { grantedByName: outside }, imported: true })
  }
  reading.c = { ...reading.c, pets: records }
  return kept
}
