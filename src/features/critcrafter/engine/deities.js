// The deities. Foundry's deities pack is left out of the bundle, so each row of the hand-written "table:deities" becomes an
// entry of the "deity" category, which the class features' deity choices find as they would Foundry's.
import { words, skillName } from './text/labels.js'
import { plain } from './prerequisites/names.js'

/** The class features whose deity gives its skill; others (a racket, an archetype) say what they give themselves. */
export const GRANTS_SKILL = ['classFeature:deity-cleric', 'classFeature:deity-champion']

const list = (items) => items.map(words).join(', ')

export function deityEntries(table, book) {
  return (table?.rows || []).map((row) => {
    const spells = Object.entries(row.spells).map(([rank, id]) => ({ rank: Number(rank), id, name: book.get(id)?.name || words(id.split(':')[1]) }))
    const sanctification = row.sanctification || { modal: null, what: [] } // the deity lists "none"
    const { modal, what } = sanctification
    const lines = [
      ['Divine skill', row.skill.map(skillName).join(' or ')],
      ['Favored weapon', list(row.weapons)],
      ['Divine font', list(row.font)],
      ['Sanctification', what.length ? `${modal === 'must' ? 'must be' : 'can be'} ${what.join(' or ')}` : 'none'],
      ['Domains', list(row.domains.primary)],
      ['Alternate domains', list(row.domains.alternate)],
      ['Cleric spells', spells.map((s) => `${s.rank}: ${s.name}`).join(', ')],
    ]
    const skills = row.skill.length > 1 ? [{ key: 'ChoiceSet', flag: 'skill', choices: row.skill.map((value) => ({ value, label: skillName(value) })), predicate: [{ or: GRANTS_SKILL.map((id) => `feature:${id.split(':')[1]}`) }] }] : []
    return {
      id: row.id, category: 'deity', name: row.name, license: table.license, remaster: table.remaster, title: table.title,
      foundry: { type: 'deity' },
      description: lines.filter(([, v]) => v).map(([k, v]) => `<p><strong>${k}</strong> ${v}</p>`).join(''),
      system: { category: 'deity', traits: { value: [], rarity: 'common' }, rules: [...skills, { key: 'Deity' }], deity: { ...row, sanctification, spells } },
    }
  })
}

/** What predicates ask about a deity: "deity:primary:font:heal", and for prerequisites "deity:favored-category:simple". */
export function deityOptions(entry, book) {
  const d = entry.system.deity
  const categories = d.weapons.map((w) => (w === 'fist' ? 'unarmed' : weaponsOf(book, w)[0]?.system.category)).filter(Boolean)
  return [
    entry.id,
    'deity:any',
    ...d.font.map((x) => `deity:primary:font:${x}`),
    ...d.sanctification.what.map((x) => `deity:primary:sanctification:${d.sanctification.modal}:${x}`),
    ...d.weapons.map((x) => `deity:primary:favored-weapon:${x}`),
    ...d.domains.primary.map((x) => `deity:primary:domain:${x}`),
    ...d.domains.alternate.map((x) => `deity:alternate:domain:${x}`),
    ...categories.map((x) => `deity:favored-category:${x}`),
  ]
}

const isWeapon = (entry, slug) => entry.foundry.type === 'weapon' && (entry.system.baseItem === slug || entry.id === `equipment:${slug}`)
export const weaponsOf = (book, slug) => book.list('equipment').filter((e) => isWeapon(e, slug))

/** "item:deity-favored" for a weapon that is the deity's favored one. `favored` is what the Deity element left on the actor. */
export const favoredOptions = (actor, entry) => (actor.favoredWeapons?.some((slug) => isWeapon(entry, slug)) ? ['item:deity-favored'] : [])

/** The deity named in the character's details, for a character whose class doesn't ask for one. */
export function namedDeity(character, book) {
  const name = character.details?.deity
  return (name && book.list('deity').find((e) => plain(e.name) === plain(name))) || null
}

/** { entry, from: 'class' | 'details' } for the deity the character follows by this level, or null. */
export function deityOf(build, level) {
  const granted = build.inPlay(level).find((e) => e.entry.category === 'deity')
  if (granted) return { entry: granted.entry, inst: granted, from: 'class' }
  const named = namedDeity(build.character, build.book)
  return named && { entry: named, inst: null, from: 'details' }
}
