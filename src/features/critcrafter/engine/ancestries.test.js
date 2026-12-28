// Every Player Core and Player Core 2 ancestry and every versatile heritage, checked against the printed entries (#761).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, give, status, HUMAN_FIGHTER } from './testing.js'

// Ancestry: heritage, Hit Points, size, Speed, vision. Player Core pg. 41-80, Player Core 2 pg. 8-39 (each ancestry's sidebar).
const BOOK = [
  ['Dwarf', 'Rock Dwarf', 10, 'med', 20, 'darkvision'],
  ['Elf', 'Seer Elf', 6, 'med', 30, 'low-light-vision'],
  ['Gnome', 'Chameleon Gnome', 8, 'sm', 25, 'low-light-vision'],
  ['Goblin', 'Charhide Goblin', 6, 'sm', 25, 'darkvision'],
  ['Halfling', 'Gutsy Halfling', 6, 'sm', 25, null],
  ['Human', 'Versatile Human', 8, 'med', 25, null],
  ['Leshy', 'Leaf Leshy', 8, 'sm', 25, 'low-light-vision'],
  ['Orc', 'Badlands Orc', 10, 'med', 25, 'darkvision'],
  ['Catfolk', 'Jungle Catfolk', 8, 'med', 25, 'low-light-vision'],
  ['Hobgoblin', 'Warmarch Hobgoblin', 8, 'med', 25, 'darkvision'],
  ['Kholo', 'Witch Kholo', 8, 'med', 25, 'low-light-vision'],
  ['Kobold', 'Cavernstalker Kobold', 6, 'sm', 25, 'darkvision'],
  ['Lizardfolk', 'Cloudleaper Lizardfolk', 8, 'med', 25, null],
  ['Ratfolk', 'Sewer Rat', 6, 'sm', 25, 'low-light-vision'],
  ['Tengu', 'Skyborn Tengu', 6, 'med', 25, 'low-light-vision'],
  ['Tripkee', 'Windweb Tripkee', 6, 'sm', 25, 'low-light-vision'],
]

const FIGHTER = Object.fromEntries(Object.entries(HUMAN_FIGHTER).filter(([k]) => k !== 'heritage' && k !== 'ancestry'))
const build = async (ancestry, heritage, level = 1) => {
  const session = await open()
  choose(session, { ancestry, heritage, ...FIGHTER, 'boosts-1': { free: ['str', 'dex', 'con', 'wis'], class: ['str'], background: ['con'], backgroundFree: ['str'] } })
  if (level > 1) session.apply({ type: 'setLevel', level })
  return session
}

for (const [ancestry, heritage, hp, size, speed, vision] of BOOK) {
  test(`${ancestry} (${heritage}) has the book's Hit Points, size, Speed and vision`, async () => {
    const session = await build(ancestry, heritage)
    const { sheet } = session.view
    // Ancestry + 10 for the fighter + Constitution.
    assert.equal(value(session, 'hp'), hp + 10 + sheet.attributes.con.modifier)
    assert.equal(sheet.size, size)
    assert.equal(value(session, 'speed'), speed)
    assert.deepEqual(sheet.senses.map((s) => s.type).filter((t) => t.endsWith('vision')), vision ? [vision] : [])
  })
}

// Player Core pg. 76-83, Player Core 2 pg. 40-49 and Howl of the Wild, Rage of Elements and The First World's heritages.
const VERSATILE = ['Aiuvarin', 'Ardande', 'Changeling', 'Dhampir', 'Dragonblood', 'Dromaar', 'Duskwalker', 'Fadrim', 'Hungerseed', 'Nephilim', 'Reflection', 'Talos']

test('every versatile heritage can be taken by a human, and opens its own feats beside the ancestry’s', async () => {
  for (const name of VERSATILE) {
    const session = await build('Human', name)
    const slug = name.toLowerCase()
    const offered = session.view.choice('ancestry-1').options.filter((o) => o.status !== 'other')
    const traits = offered.map((o) => session.view.book.get(o.id).system.traits.value)
    assert.ok(traits.some((t) => t.includes(slug)), `${name}: no ${slug} feat offered`)
    assert.ok(traits.some((t) => t.includes('human')), `${name}: no human feat offered`)
  }
})

const has = async (ancestry, heritage, level = 10) => (await build(ancestry, heritage, level)).view.sheet
const sight = (sheet) => sheet.senses.map((s) => s.type).filter((t) => t.endsWith('vision'))

test('a heritage’s trait is one of the character’s traits', async () => {
  assert.ok((await has('Human', 'Ardande')).traits.includes('ardande'))
  const aiuvarin = await has('Human', 'Aiuvarin')
  assert.ok(aiuvarin.traits.includes('aiuvarin') && aiuvarin.traits.includes('elf'))
})

// Pathfinder #202's shared ancestry feats print "This feat gains the trait for your ancestry", so any ancestry
// feat slot takes them and the prerequisite decides (the Ardande trait for Quick Root and the like).
test('the Ardande heritage meets the ardande trait prerequisite of its shared ancestry feats', async () => {
  for (const [ancestry, heritage] of [['Human', 'Ardande'], ['Leshy', 'Ardande']]) {
    const session = await build(ancestry, heritage, 9)
    const options = session.view.choice('ancestry-9').options
    for (const name of ['Quick Root', 'Grow Tool', 'Pollinate']) {
      const option = options.find((o) => o.name === name)
      assert.ok(option, `${ancestry}: ${name} missing`)
      assert.equal(option.status, 'ok', `${ancestry}: ${name} is ${option.status} (${option.why})`)
    }
  }
  const human = await build('Human', 'Ardande', 9)
  choose(human, { 'ancestry-9': 'Quick Root' })
  assert.equal(status(human, 'ancestry-9'), 'ok')
  const plain = await build('Human', 'Versatile Human', 9)
  assert.equal(plain.view.choice('ancestry-9').options.find((o) => o.name === 'Quick Root').status, 'unmet')
})

test('heritages give their senses, resistances and weaknesses', async () => {
  assert.deepEqual((await has('Goblin', 'Charhide Goblin')).defences.resistances.map((r) => [r.type, r.value]), [['fire', 5]])
  assert.deepEqual((await has('Human', 'Talos')).defences.resistances.map((r) => [r.type, r.value]), [['electricity', 5]])
  const fadrim = await has('Human', 'Fadrim')
  assert.deepEqual(fadrim.defences.weaknesses.map((r) => [r.type, r.value]), [['cold-iron', 5]])
  assert.deepEqual(sight(fadrim), ['low-light-vision'])
  // An ancestry that already has low-light vision gets darkvision instead.
  assert.ok(sight(await has('Elf', 'Fadrim')).includes('darkvision'))
})

const feat = async (ancestry, heritage, name, answers = {}, level = 1) => {
  const session = await build(ancestry, heritage, level)
  choose(session, { 'ancestry-1': name, ...answers })
  return session
}

test('ancestry feats change Speeds, senses and Hit Points', async () => {
  assert.deepEqual(sight((await feat('Tripkee', 'Windweb Tripkee', 'Nocturnal Tripkee')).view.sheet).includes('darkvision'), true)
  const climber = await feat('Human', 'Dragonblood', 'Summiting Dragonblood', { 'ancestry-1#summitingDragonblood': 'no-climb-speed' })
  assert.equal(value(climber, 'speed:climb'), 20)
})

test('Dongun Education trains two Lores that rise with level', async () => {
  const session = await feat('Dwarf', 'Rock Dwarf', 'Dongun Education', { 'ancestry-1#first': 'lore:Engineering', 'ancestry-1#second': 'lore:Firearm' }, 7)
  assert.equal(session.view.sheet.stats['skill:lore:Engineering'].rank, 3)
  assert.equal(session.view.sheet.stats['skill:lore:Firearm'].rank, 3)
})

test('Free Heart trains a second background’s skills and gives its feat', async () => {
  const session = await feat('Elf', 'Seer Elf', 'Free Heart', { 'granted:ancestry-1': 'Acrobat' })
  assert.equal(session.view.sheet.stats['skill:lore:Circus'].rank, 1)
  assert.ok(session.view.sheet.entries.some((e) => e.entry.name === 'Steady Balance'))
})

test('Unconventional Weaponry treats the chosen martial weapon as a simple one', async () => {
  const attack = async (answers) => {
    const session = await open()
    choose(session, { ancestry: 'Human', heritage: 'Versatile Human', class: 'Wizard', ...answers })
    give(session, { pike: 'equipment:breaching-pike' })
    session.apply({ type: 'equip', uid: 'pike', on: true })
    return value(session, session.view.sheet.strikes.find((s) => s.uid === 'pike').attack)
  }
  const [without, withIt] = [await attack({}), await attack({ 'ancestry-1': 'Unconventional Weaponry', 'ancestry-1#weapon': 'breaching-pike' })]
  assert.equal(withIt - without, 3) // trained at level 1: +2 and the level
})

test('an ambitious barbarian gets Raging Intimidation early', async () => {
  const session = await open()
  choose(session, { ancestry: 'Human', heritage: 'Ambitious Human', class: 'Barbarian' })
  const names = session.view.sheet.entries.map((e) => e.entry.name)
  assert.ok(names.includes('Fleet') && names.includes('Raging Intimidation'))
})

test('Pack Rat fits half as much again into a mundane container', async () => {
  const session = await feat('Ratfolk', 'Sewer Rat', 'Pack Rat')
  give(session, { bag: 'equipment:backpack' })
  assert.equal(session.view.bulk.containers.bag.capacity, 6)
})

test('Bestial Brutality makes the chosen Bestial Manifestation attack deadly', async () => {
  const session = await feat('Human', 'Nephilim', 'Bestial Manifestation', { 'ancestry-1#bestialManifestation': 'jaws' }, 5)
  choose(session, { 'ancestry-5': 'Bestial Brutality' })
  assert.ok(session.view.sheet.strikes.find((s) => s.name === 'Jaws').traits.includes('deadly-d6'))
})

test('Deadly Aspect sharpens the Draconic Aspect attack', async () => {
  const session = await feat('Human', 'Dragonblood', 'Draconic Aspect', { 'ancestry-1#draconicAspectStrike': 'jaws' }, 5)
  choose(session, { 'ancestry-5': 'Deadly Aspect' })
  assert.ok(session.view.sheet.strikes.find((s) => s.name === 'Jaws').traits.includes('deadly-d8'))
})
