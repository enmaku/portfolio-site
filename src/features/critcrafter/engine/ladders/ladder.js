// The level ladder: one class from level 1 to 20 against its book. A class has one file here, <class>.test.js, that calls
// `ladder` with the values of the book's tables and nothing else; fighter.test.js is the example.
//
// The class is given to the same character every time, a human farmhand who puts every boost into four attributes, so the
// numbers follow from the ranks and the class's Hit Points. Nothing here reads a value from the engine to expect it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose } from '../testing.js'

export const LEVELS = Array.from({ length: 20 }, (_, i) => i + 1)
export const CHECKED = [1, 5, 10, 15, 20]
const RANK = { untrained: 0, trained: 1, expert: 2, master: 3, legendary: 4 }

// Boosts by hand (Player Core, "Attribute Boosts"): four at 1, 5, 10, 15 and 20, and from +4 on it takes two.
const FROM_FOUR = [4, 4, 5, 5, 6]
const FROM_TWO = [2, 3, 4, 4, 5]
const FROM_ONE = [1, 2, 3, 4, 4]

/** The four attributes the character raises: the key attribute, two that start at +2 and one that starts at +1. */
function attributesFor(key) {
  if (key === 'con') return ['con', 'dex', 'wis', 'str']
  if (key === 'dex') return ['dex', 'con', 'wis', 'str']
  if (key === 'wis') return ['wis', 'dex', 'con', 'str']
  return [key, 'con', 'wis', 'dex']
}
export function modifiers(key, level) {
  const [a, b, c, d] = attributesFor(key)
  const at = CHECKED.findLastIndex((l) => l <= level)
  return { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0, [a]: FROM_FOUR[at], [b]: FROM_TWO[at], [c]: FROM_TWO[at], [d]: FROM_ONE[at] }
}

/** The ladder's character: `choices` are answers the class needs, by slot id, as in testing.js. */
export async function character({ class: name, key, choices = {} }) {
  const four = attributesFor(key)
  const [, second, third] = four // the third is Constitution or Wisdom, one of which Farmhand boosts
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: name, ...choices })
  choose(s, { 'boosts-1': { ancestry: [key, second], background: [third], backgroundFree: [key], class: [key], free: four } })
  for (const level of CHECKED.slice(1)) choose(s, { [`boosts-${level}`]: { free: four } })
  return s
}

/** { 1: 'expert', 9: 'master' } is what a book says; this is what holds at a level. */
const holds = (steps, level) => Object.entries(steps || {}).filter(([at]) => Number(at) <= level).at(-1)?.[1]
const rankAt = (steps, level) => {
  const word = holds(steps, level) ?? 'untrained'
  if (!(word in RANK)) throw new Error(`"${word}" is not a rank`)
  return RANK[word]
}
const lower = (list) => [...(list || [])].map((s) => s.toLowerCase()).sort()

const STATS = {
  perception: ['perception', 'wis'], fortitude: ['save:fortitude', 'con'], reflex: ['save:reflex', 'dex'], will: ['save:will', 'wis'],
}
const DEFENSES = ['unarmored', 'light', 'medium', 'heavy']
const ATTACKS = ['unarmed', 'simple', 'martial', 'advanced']
const NAMES = [...Object.keys(STATS), 'classDc', ...DEFENSES, ...ATTACKS, 'spellcasting']

// The levels nearly every class shares (each class's advancement table). A class that differs says so.
const COMMON = { ancestryFeats: [1, 5, 9, 13, 17], generalFeats: [3, 7, 11, 15, 19], skillFeats: LEVELS.filter((l) => l % 2 === 0), skillIncreases: LEVELS.filter((l) => l > 1 && l % 2 === 1) }

/**
 * @param {object} book what the book says
 * @param {string} book.class its name
 * @param {string} book.source the book and page
 * @param {string} book.key the key attribute the character takes ('str')
 * @param {number} book.hp Hit Points a level, without Constitution
 * @param {{ fixed?: string[], additional: number }} book.skills skill ids every member is trained in, and how many more
 * @param {Record<string, Record<number, string>>} book.ranks by statistic (NAMES above), the level each rank is reached at. One left
 *   out has to be untrained at every level.
 * @param {Record<string, Record<number, string>>} [book.gear] the same for an item by id ('equipment:longsword'), where a class is better with some weapons or armor
 * @param {Record<number, string[]>} book.features class features by level, from the advancement table (no feats, boosts or increases)
 * @param {number[]} book.classFeats the levels of its class feats
 * @param {number[]} [book.ancestryFeats] and generalFeats, skillFeats, skillIncreases: only when they aren't the common ones
 * @param {Record<string, Record<number, number>>} [book.numbers] by stat key, values at 1, 5, 10, 15 and 20 that a class changes by more than a rank
 * @param {Record<string, any>} [book.choices] answers the class needs before its numbers are complete
 */
export function ladder(book) {
  const name = book.class
  const title = (what) => `${name}: ${what} (${book.source})`
  for (const k of Object.keys(book.ranks)) if (!NAMES.includes(k)) throw new Error(`${name}: no statistic "${k}"; one of ${NAMES.join(', ')}`)
  const at = async (levels, check) => {
    const s = await character(book)
    for (const level of levels) { s.apply({ type: 'setLevel', level }); check(s.view, level) }
  }

  test(title('proficiency ranks at every level'), () => at(LEVELS, (view, level) => {
    const { stats, proficiencies } = view.sheet
    const found = {
      ...Object.fromEntries(Object.entries(STATS).map(([k, [key]]) => [k, stats[key].rank])), classDc: stats['class-dc'].rank,
      ...proficiencies.defenses, ...proficiencies.attacks, spellcasting: proficiencies.spellcasting,
    }
    assert.deepEqual(found, Object.fromEntries(NAMES.map((k) => [k, rankAt(book.ranks[k], level)])), `level ${level}`)
    for (const [id, steps] of Object.entries(book.gear || {})) assert.equal(view.rankWith(id).rank, rankAt(steps, level), `${id} at level ${level}`)
  }))

  test(title('numbers at 1, 5, 10, 15 and 20'), () => at(CHECKED, (view, level) => {
    const mods = modifiers(book.key, level)
    const bonus = (k) => { const r = rankAt(book.ranks[k], level); return r ? r * 2 + level : 0 }
    const expected = {
      hp: 8 + (book.hp + mods.con) * level, // a human's 8
      'class-dc': 10 + mods[book.key] + bonus('classDc'),
      ac: 10 + mods.dex + bonus('unarmored'), // no armor on
      ...Object.fromEntries(Object.entries(STATS).map(([k, [key, a]]) => [key, mods[a] + bonus(k)])),
      ...Object.fromEntries(Object.entries(book.numbers || {}).map(([key, by]) => [key, by[level]])),
    }
    assert.deepEqual(Object.fromEntries(Object.entries(view.sheet.attributes).map(([k, a]) => [k, a.modifier])), mods, `attributes at level ${level}`)
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((k) => [k, view.sheet.stats[k].value])), expected, `level ${level}`)
  }))

  test(title('class features at their levels'), async () => {
    const s = await character(book)
    s.apply({ type: 'setLevel', level: 20 })
    const own = s.view.sheet.entries.filter((e) => e.slot.startsWith('class:'))
    for (const level of LEVELS) assert.deepEqual(lower(own.filter((e) => e.level === level).map((e) => e.entry.name)), lower(book.features[level]), `level ${level}`)
  })

  test(title('feats, skill increases and boosts at their levels'), async () => {
    const { plan } = (await character(book)).view
    const levels = (prefix) => plan.filter((x) => x.id.match(/^(.+)-\d+$/)?.[1] === prefix).map((x) => x.level)
    assert.deepEqual(
      { classFeats: levels('class'), ancestryFeats: levels('ancestry'), generalFeats: levels('general'), skillFeats: levels('skill'), skillIncreases: levels('skill-increase'), boosts: levels('boosts') },
      { ...COMMON, ...Object.fromEntries(['classFeats', ...Object.keys(COMMON)].filter((k) => book[k]).map((k) => [k, book[k]])), boosts: CHECKED },
    )
  })

  test(title('trained skills'), async () => {
    const { view } = await character(book)
    const { fixed = [], additional } = book.skills
    for (const id of fixed) assert.ok(view.sheet.stats[`skill:${id}`].rank >= 1, id)
    // Farmhand trains Athletics: a class that does too gives another skill instead.
    assert.equal(view.choice('skills:class').count, additional + modifiers(book.key, 1).int + (fixed.includes('athletics') ? 1 : 0))
  })
}
