// The Animist beyond its ladder (War of Immortals pg. 14-26 and the Animist multiclass archetype): two spellcasting sources,
// the apparitions attuned each day and their spells, the vessel spell of the primary, the practices, the feats that add to the
// apparition repertoire, and the archetype's bonded apparition and Apparition Magic slots.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat } from '../testing.js'
import { character } from '../ladders/ladder.js'

const PREPARED = 'class:animist'
const APPARITION = 'class:animist-apparition'
const animist = async (level = 1, choices = {}) => {
  const s = await character({ class: 'Animist', key: 'wis', choices: { 'class#natureOrOccultism': 'Nature', 'granted:class:animistic-practice': 'Liturgist' } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const source = (s, key) => s.view.casting.find((c) => c.key === key)
const slots = (s, key) => Object.fromEntries(Object.entries(source(s, key).slots).filter(([, n]) => n))
const names = (list = []) => list.map((x) => x.name)
const rank = (s, id) => stat(s, `skill:${id}`).rank
const focus = (s) => names(s.view.sheet.focus.spells)

test('animist spells and apparition spells are two sources, their slots counted apart', async () => {
  const at = { 1: [[1], [1]], 5: [[2, 2, 1], [1, 1, 1]], 10: [[2, 2, 2, 2, 2], [2, 2, 2, 1, 1]], 15: [[2, 2, 2, 2, 2, 2, 2, 1], [2, 2, 2, 2, 2, 2, 1, 1]], 20: [[2, 2, 2, 2, 2, 2, 2, 2, 2], [2, 2, 2, 2, 2, 2, 2, 2, 1, 1]] }
  for (const [level, [animistSlots, apparitionSlots]] of Object.entries(at)) {
    const s = await animist(Number(level), { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
    assert.deepEqual(Object.values(slots(s, PREPARED)), animistSlots, `animist slots at ${level}`)
    assert.deepEqual(Object.values(slots(s, APPARITION)), apparitionSlots, `apparition slots at ${level}`)
    assert.equal(source(s, PREPARED).type, 'prepared')
    assert.equal(source(s, APPARITION).type, 'spontaneous')
    assert.equal(source(s, PREPARED).tradition, 'divine')
    assert.equal(source(s, APPARITION).tradition, 'divine')
    assert.equal(source(s, PREPARED).cantripSlots, 2, 'two animist cantrips a day')
  }
})

test('apparition cantrips and repertoire come from the apparitions attuned that day', async () => {
  const s = await animist(1, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Echo of Lost Moments', 'daily:apparition-primary': 'Echo of Lost Moments' })
  const c = source(s, APPARITION)
  assert.equal(c.cantripSlots, 2)
  assert.deepEqual(names(c.cantrips).sort(), ['Figment', 'Sigil'].sort())
  assert.deepEqual(names(c.repertoire[1]).sort(), ['Déjà Vu', 'Mending'].sort(), 'both apparitions’ 1st-rank spells')
  assert.equal(c.repertoire[2], undefined, 'no 2nd-rank apparition spells at 1st level')
  assert.ok(c.signing?.all, 'all apparition spells are signature spells')
})

test('one more apparition at 7th and at 15th, and no apparition attuned twice', async () => {
  const s = await animist(15, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
  const daily = s.view.plan.filter((x) => x.id.startsWith('daily:apparition'))
  assert.deepEqual(daily.map((x) => x.id).slice(0, 4), ['daily:apparition-1', 'daily:apparition-2', 'daily:apparition-3', 'daily:apparition-4'])
  const twice = s.view.choice('daily:apparition-2').options.find((o) => o.id === 'classFeature:crafter-in-the-vault')
  assert.equal(twice.status, 'taken', 'an apparition attuned for the day once')
  choose(s, { 'daily:apparition-3': 'Echo of Lost Moments', 'daily:apparition-4': 'Monarch of the Fey Courts' })
  assert.equal(source(s, APPARITION).cantripSlots, 4)
  assert.deepEqual(names(source(s, APPARITION).cantrips).sort(), ['Figment', 'Ignition', 'Sigil', 'Tangle Vine'].sort())
})

test('the primary apparition gives its vessel spell and both apparitions their Lore skills', async () => {
  const s = await animist(1, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
  assert.deepEqual(focus(s), ['Traveling Workshop'])
  assert.equal(stat(s, 'focus-pool').value, 1)
  for (const lore of ['Architecture', 'Engineering', 'Mountain', 'Volcano']) assert.equal(rank(s, `lore:${lore}`), 1, lore)
  // Changing the primary at the day's preparations (or with Circle of Spirits) gives the other one's vessel spell.
  choose(s, { 'daily:apparition-primary': 'Steward of Stone and Fire' })
  assert.deepEqual(focus(s), ["Earth's Bile"])
  assert.equal(stat(s, 'focus-pool').value, 1, 'one focus spell, one point')
})

test('third and fourth apparition raise the focus pool to three', async () => {
  const s = await animist(15, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
  assert.equal(stat(s, 'focus-pool').value, 3)
})

test('supreme incarnation adds a 10th-rank apparition slot that can hold Avatar', async () => {
  const s = await animist(20, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
  assert.equal(slots(s, APPARITION)[10], 1)
  assert.deepEqual(names(source(s, APPARITION).repertoire[10]), ['Avatar'])
})

test('true channel spell adds a 10th-rank animist slot', async () => {
  const s = await animist(20, { 'class-20': 'True Channel Spell' })
  assert.equal(slots(s, PREPARED)[10], 1)
  const before = await animist(20)
  assert.equal(slots(before, PREPARED)[10], undefined)
})

test('feats add spells to the apparition repertoire', async () => {
  const s = await animist(6, { 'daily:apparition-1': 'Crafter in the Vault', 'daily:apparition-2': 'Steward of Stone and Fire', 'daily:apparition-primary': 'Crafter in the Vault' })
  assert.equal(source(s, APPARITION).repertoire[1].some((r) => r.name === 'Heal'), false)
  choose(s, { 'class-2': 'Embodiment of the Balance' })
  assert.deepEqual(names(source(s, APPARITION).repertoire[1]).filter((n) => n === 'Heal' || n === 'Harm').sort(), ['Harm', 'Heal'])
  choose(s, { 'class-4': 'Walk the Wilds' })
  assert.ok(names(source(s, APPARITION).repertoire[2]).includes('Animal Form'))
})

const practice = async (name, level = 1) => {
  const s = await open()
  choose(s, {
    ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Animist', 'class#natureOrOccultism': 'Occultism',
    'granted:class:animistic-practice': name,
    'boosts-1': { ancestry: ['wis', 'dex'], background: ['con'], backgroundFree: ['wis'], class: ['wis'], free: ['wis', 'dex', 'con', 'str'] },
  })
  s.apply({ type: 'setLevel', level })
  return s
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

test('each animistic practice gives its invocations', async () => {
  const liturgist = await practice('Liturgist')
  assert.ok(has(liturgist, 'feat:circle-of-spirits'), 'Liturgist: Circle of Spirits')
  const medium = await practice('Medium')
  assert.ok(has(medium, 'feat:relinquish-control'), 'Medium: Relinquish Control')
  const seer = await practice('Seer')
  assert.ok(has(seer, 'feat:apparition-sense'), 'Seer: Apparition Sense')
  const shaman = await practice('Shaman', 9)
  assert.ok(has(shaman, 'feat:spirit-familiar-animist'), 'Shaman: Spirit Familiar')
  assert.ok(has(shaman, 'feat:incredible-familiar-animist'), 'Shaman: Incredible Familiar at 9th')
  assert.ok(shaman.view.pets.some((p) => p.key === 'familiar'), 'Shaman: a familiar')
})

// The Animist multiclass archetype: a bonded apparition, prepared divine casting, and Apparition Magic's slots.
const arch = async (level = 8, choices = {}) => {
  const s = await character({ class: 'Fighter', key: 'str' })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Animist Dedication', 'granted:class-2': 'Steward of Stone and Fire', ...choices })
  return s
}
const archCaster = (s) => s.view.casting.find((c) => c.key === 'archetype:animist')

test('the animist archetype bonds one apparition: its skills and its spells, and no vessel spell', async () => {
  const s = await arch(8, { 'class-4': 'Basic Animist Spellcasting' })
  assert.equal(rank(s, 'lore:Mountain'), 2, 'expert at 8th')
  assert.equal(rank(s, 'lore:Volcano'), 2)
  const c = archCaster(s)
  assert.equal(c.type, 'prepared')
  assert.equal(c.tradition, 'divine')
  assert.equal(c.cantripSlots, 2)
  assert.deepEqual(slots(s, 'archetype:animist'), { 1: 1, 2: 1, 3: 1 }, 'basic spellcasting benefits at 8th')
  assert.deepEqual(names(c.spellbook).filter((n) => ['Interposing Earth', 'Exploding Earth', 'Fireball'].includes(n)), ['Interposing Earth', 'Exploding Earth', 'Fireball'], 'its spells can be prepared')
  assert.deepEqual(focus(s), [], 'the bonded apparition grants no vessel spell')
})

test('the bonded apparition’s skills are expert at 8th and master at 16th', async () => {
  assert.equal(rank(await arch(8), 'lore:Mountain'), 2)
  assert.equal(rank(await arch(16), 'lore:Mountain'), 3)
})

test('apparition magic adds a slot of each rank but the two highest, for the bonded apparition’s spells', async () => {
  const s = await arch(8, { 'class-4': 'Basic Animist Spellcasting', 'class-8': 'Apparition Magic' })
  assert.deepEqual(slots(s, 'archetype:animist'), { 1: 2, 2: 1, 3: 1 }, 'one more rank 1 slot')
  assert.deepEqual(archCaster(s).curriculum, ['spell:interposing-earth'])
  const expert = await arch(12, { 'class-4': 'Basic Animist Spellcasting', 'class-8': 'Apparition Magic', 'class-12': 'Expert Animist Spellcasting' })
  assert.deepEqual(slots(expert, 'archetype:animist'), { 1: 2, 2: 2, 3: 1, 4: 1 })
  assert.equal(stat(expert, 'spell-dc:archetype:animist').rank, 2, 'expert spellcasting raises its own DC')
})

test('Animist’s Power gives an animist feat of half the character’s level, and no wandering one', async () => {
  const s = await arch(10, { 'class-4': 'Basic Animist Spellcasting', 'class-6': "Animist's Power" })
  const slot = s.view.plan.find((x) => x.id === 'granted:class-6:feat' || x.id.startsWith('granted:class-6'))
  assert.ok(slot, s.view.plan.filter((x) => x.level === 6).map((x) => x.id).join(','))
  const option = (id) => s.view.choice(slot.id).options.find((o) => o.id === id)
  assert.equal(option('feat:apparition-sense').status, 'ok', 'an animist feat')
  assert.equal(option('feat:relinquish-control').status, 'ok', 'another one, of 1st level')
  assert.equal(option('feat:roaring-heart').why, 'Wandering feat', 'no wandering feat')
  assert.equal(option('feat:spirit-walk').status, 'high', 'half the character’s level')
})
