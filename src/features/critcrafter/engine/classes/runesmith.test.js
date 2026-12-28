// The Runesmith beyond its ladder (Impossible Magic, pp. 43-61 and the Runesmith archetype, p. 90): the runic repertoire,
// etched runes, Runic Crafter, class feats and the multiclass archetype.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, status, HUMAN_FIGHTER } from '../testing.js'
import { character } from '../ladders/ladder.js'

const runesmith = async (level = 1, choices = {}) => {
  const s = await character({ class: 'Runesmith', key: 'int', choices: { 'class#runesmithSkill': 'arcana' } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
/** A fighter with Int enough for the dedication. */
const fighter = async (level, choices = {}) => {
  const s = await open()
  s.apply({ type: 'setLevel', level })
  return choose(s, { ...HUMAN_FIGHTER, 'boosts-1': { ...HUMAN_FIGHTER['boosts-1'], ancestry: ['str', 'int'], free: ['str', 'dex', 'con', 'int'] }, 'boosts-5': { free: ['str', 'dex', 'con', 'int'] }, ...choices })
}
const rune = (slug) => `runesmithRune:${slug}`
const runes = (...slugs) => slugs.map(rune)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name.split(',')[0] === name)
const known = (s) => s.view.sheet.repertoire.runes.map((r) => r.name.split(',')[0])
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

test('the rune list: 44 runes in four levels, each with its rules text', async () => {
  const list = (await open()).view.book.list('runesmithRune')
  assert.deepEqual([1, 5, 9, 13, 17].map((l) => list.filter((r) => r.system.level.value === l).length), [16, 8, 12, 4, 4])
  assert.ok(list.every((r) => /Usage/.test(r.description) && r.license === 'ORC' && r.system.page >= 55))
})

test('four runes at level 1 and two more at 5, 9, 13 and 17; runes no higher than the level', async () => {
  const s = await runesmith(5)
  assert.equal(s.view.choice('runes:class:1').count, 4)
  assert.equal(s.view.choice('runes:class:5').count, 2)
  assert.equal(option(s, 'runes:class:1', 'En-').status, 'level')
  assert.equal(option(s, 'runes:class:5', 'En-').status, 'ok')
  assert.equal(option(s, 'runes:class:5', 'Astillu').status, 'level')
  choose(s, { 'runes:class:1': runes('atryl', 'esvadir', 'holtrik', 'ledria') })
  assert.equal(status(s, 'runes:class:1'), 'ok')
  assert.equal(option(s, 'runes:class:5', 'Atryl').status, 'taken-twice')
  choose(s, { 'runes:class:5': runes('en', 'zohk') })
  assert.deepEqual(known(s), ['Atryl', 'Esvadir', 'Holtrik', 'Ledria', 'Zohk', 'En-'])
  s.apply({ type: 'setLevel', level: 1 })
  assert.equal(known(s).length, 4)
  assert.deepEqual((await runesmith(20)).view.plan.filter((p) => p.kind === 'runes').map((p) => p.level), [1, 5, 9, 13, 17])
})

test('maximum etched runes by level', async () => {
  const at = async (level) => (await runesmith(level)).view.sheet.repertoire.etched
  assert.deepEqual(await Promise.all([1, 4, 5, 9, 13, 16, 17, 20].map(at)), [2, 2, 3, 4, 5, 5, 6, 6])
  assert.equal((await fighter(1)).view.sheet.repertoire, null)
})

test('Runic Crafter: Magical Crafting, the fundamental rune formulas and a property rune formula every other level', async () => {
  const count = async (level) => (await runesmith(level)).view.sheet.formulas
  assert.ok(has(await runesmith(2), 'feat:magical-crafting'))
  // +1 weapon potency at 2; then 4th-level striking and reinforcing, and the first property rune.
  assert.deepEqual([await count(1), await count(2), await count(4), await count(20)], [0, 1, 4, 27])
})

test('Runic Optimization: more damage with a striking weapon only, doubled at 15', async () => {
  const s = await runesmith(7)
  give(s, { sword: 'equipment:longsword' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  const extra = () => stat(s, 'strike-damage:sword').lines.filter((l) => /Runic Optimization/.test(l.label)).reduce((t, l) => t + l.value, 0)
  assert.equal(extra(), 0)
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'striking', value: 1, free: true })
  assert.equal(extra(), 2)
  s.apply({ type: 'setLevel', level: 15 })
  assert.equal(extra(), 4)
})

test('Expanded Glossary and Living Lexicon add to the repertoire', async () => {
  const s = await runesmith(18, { 'class-12': 'Expanded Glossary', 'class-18': 'Living Lexicon' })
  const glossary = 'runes:class-12'
  assert.equal(s.view.choice(glossary).count, 2)
  assert.equal(option(s, glossary, 'Astillu').status, 'ok')
  assert.equal(option(s, glossary, 'Eck-').status, 'level')
  assert.equal(option(s, 'runes:class-18', 'Aiuen').status, 'ok')
})

test('Runic Tattoo is one of the runes known, and Words Fly Free needs it', async () => {
  const s = await runesmith(6, { 'class-2': 'Runic Tattoo' })
  assert.deepEqual(s.view.choice('runes:class-2').options, [])
  choose(s, { 'runes:class:1': runes('atryl', 'esvadir', 'holtrik', 'ledria') })
  assert.equal(s.view.choice('runes:class-2').options.length, 4)
  choose(s, { 'runes:class-2': runes('atryl') })
  assert.equal(status(s, 'runes:class-2'), 'ok')
  assert.equal(known(s).length, 4)
  assert.ok(s.view.sheet.repertoire.runes.find((r) => r.id === rune('atryl')).tattoo)
  choose(s, { 'class-6': 'Words, Fly Free' })
  assert.equal(status(s, 'class-6'), 'ok')
})

test('Runic Tattoo at level 2 takes only the runes the repertoire had by then', async () => {
  const s = await runesmith(20, { 'class-2': 'Runic Tattoo' })
  choose(s, {
    'runes:class:1': runes('atryl', 'esvadir', 'holtrik', 'ledria'),
    'runes:class:5': runes('en', 'av'),
    'runes:class:9': runes('astillu', 'cruonign'),
    'runes:class:13': runes('eck', 'inth'),
    'runes:class:17': runes('rovan', 'aiuen'),
  })
  const offered = s.view.choice('runes:class-2').options.map((o) => o.name.split(',')[0]).sort()
  assert.deepEqual(offered, ['Atryl', 'Esvadir', 'Holtrik', 'Ledria'])
  s.apply({ type: 'choose', slot: 'runes:class-2', value: [rune('rovan')] })
  assert.equal(status(s, 'runes:class-2'), 'unmet')
  assert.deepEqual(s.view.slot('runes:class-2').problems.map((p) => p.code), ['not-known:runesmithRune:rovan'])
})

test('Diacritic Fluency needs a diacritic rune in the repertoire', async () => {
  const s = await runesmith(6)
  assert.equal(option(s, 'class-6', 'Diacritic Fluency').status, 'unmet')
  choose(s, { 'runes:class:5': runes('en') })
  assert.equal(option(s, 'class-6', 'Diacritic Fluency').status, 'ok')
})

test('Backup Runic Enhancement, Writing on the Wall and Maze of Runes: innate spells of a tradition the skills allow', async () => {
  const s = await runesmith(16, { 'class-1': 'Backup Runic Enhancement' })
  choose(s, { 'class-1#tradition': 'arcane', 'class-1#spell': 'spell:runic-weapon' })
  const innate = () => s.view.sheet.innate.map((i) => [i.spell, i.rank, i.tradition, i.uses])
  assert.deepEqual(innate(), [['spell:sigil', 8, 'arcane', null], ['spell:runic-weapon', 8, 'arcane', 1]])
  assert.equal(s.view.choice('class-1#tradition').options.find((o) => o.id === 'occult').why, 'Not open to this character')
})

test('Forge New Word: a common spell of rank 4 or lower of one or two actions joins the repertoire', async () => {
  const s = await runesmith(20, { 'class-20': 'Forge New Word' })
  const names = s.view.choice('class-20#forgedRune').options.map((o) => o.name)
  assert.ok(names.includes('Fireball') && !names.includes('Teleport') && !names.includes('Ray of Frost'))
  choose(s, { 'class-20#forgedRune': 'Fireball' })
  assert.deepEqual(known(s), ['Forged rune: Fireball'])
})

test('every runesmith feat has its prerequisites checked for a character who meets them', async () => {
  const s = await runesmith(20)
  const unchecked = s.view.choice('class-20').options.filter((o) => o.status === 'unchecked' && o.entry.system.traits.value.includes('runesmith')).map((o) => o.name)
  assert.deepEqual(unchecked, [])
})

test('the dedication: class DC, Crafting, two 1st-level runes, one etched and Solitary Invocation', async () => {
  const s = await fighter(2, { 'class-2': 'Runesmith Dedication' })
  assert.equal(status(s, 'class-2'), 'ok')
  assert.ok(has(s, 'action:solitary-invocation') && !has(s, 'action:trace-rune'))
  assert.equal(s.view.sheet.stats['skill:crafting'].rank, 1)
  assert.ok(s.view.sheet.entries.some((e) => e.entry.id === 'feat:runesmith-dedication'))
  const dc = Object.values(s.view.sheet.stats).find((x) => x.key.startsWith('class-dc:') && /runesmith/i.test(x.label))
  assert.equal(dc?.rank, 1)
  assert.equal(s.view.sheet.repertoire.etched, 1)
  assert.equal(s.view.choice('runes:class-2').count, 2)
  assert.equal(option(s, 'runes:class-2', 'En-').status, 'level')
})

test("the archetype's repertoire and etched limits: 2 runes, then 2 more to rank 5 and 2 to rank 9; 1, 2 at 9th and 3 at 17th", async () => {
  const s = await fighter(18, { 'class-2': 'Runesmith Dedication', 'class-10': 'Expanded Repertoire', 'class-18': 'Greater Expanded Repertoire' })
  assert.deepEqual(['runes:class-2', 'runes:class-10', 'runes:class-18'].map((id) => [s.view.choice(id).count, s.view.choice(id).maxLevel]), [[2, 1], [2, 5], [2, 9]])
  const etched = []
  for (const level of [8, 9, 16, 17]) { s.apply({ type: 'setLevel', level }); etched.push(s.view.sheet.repertoire.etched) }
  assert.deepEqual(etched, [1, 2, 2, 3])
})

test("the archetype's follow-ups: Basic and Advanced Rune Magic, Tracing Studies, Runic Expertise", async () => {
  const s = await fighter(12, {
    'class-2': 'Runesmith Dedication', 'class-4': 'Basic Rune Magic', 'class-6': 'Advanced Rune Magic', 'class-8': 'Tracing Studies', 'class-12': 'Runic Expertise',
  })
  choose(s, { 'granted:class-4': 'Engraving Strike' })
  choose(s, { 'granted:class-6:feat': 'Fortifying Knock' })
  for (const id of ['class-4', 'class-6', 'class-8', 'class-12']) assert.equal(status(s, id), 'ok', id)
  assert.ok(has(s, 'feat:engraving-strike') && has(s, 'feat:fortifying-knock') && has(s, 'action:trace-rune'))
  const dc = Object.values(s.view.sheet.stats).find((x) => x.key.startsWith('class-dc:') && /runesmith/i.test(x.label))
  assert.equal(dc?.rank, 2)
})
