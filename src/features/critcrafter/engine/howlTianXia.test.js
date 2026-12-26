// The Howl of the Wild and Tian Xia Character Guide ancestries, checked against the printed entries (#762).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, give, having, HUMAN_FIGHTER } from './testing.js'

const FIGHTER = Object.fromEntries(Object.entries(HUMAN_FIGHTER).filter(([slot]) => !['ancestry', 'heritage'].includes(slot)))
const BOOSTS = { 'boosts-1': { free: ['str', 'dex', 'con', 'wis'], class: ['str'], background: ['con'], backgroundFree: ['str'] } }
const build = async (ancestry, heritage, level = 1) => {
  const session = await open()
  choose(session, { ancestry, heritage, ...FIGHTER, ...BOOSTS })
  if (level > 1) session.apply({ type: 'setLevel', level })
  return session
}
const sight = (sheet) => sheet.senses.map((s) => s.type).filter((t) => t.endsWith('vision'))
const sense = (sheet) => sheet.senses.map((s) => [s.type, s.acuity, s.range])
const innate = (sheet) => sheet.innate.map((s) => [s.spell.split(':')[1], s.rank, s.tradition, s.uses])
const speeds = (session) => Object.fromEntries(['', ':swim', ':climb', ':fly'].map((k) => [k.slice(1) || 'land', value(session, `speed${k}`)]).filter(([, v]) => v !== undefined))
const feat = async (ancestry, heritage, name, answers = {}, level = 1, slot = level === 1 ? 'ancestry-1' : `ancestry-${level}`) => {
  const session = await build(ancestry, heritage, level)
  choose(session, { [slot]: name, ...answers })
  return session
}
// An entry's effects, whatever slot it would take.
const with_ = async (ancestry, heritage, ids, level = 20) => having(await build(ancestry, heritage, level), ids, { level }).view.sheet

// Ancestry, heritage, Hit Points, size, Speed, vision: each ancestry's sidebar (Howl of the Wild, Chapter 1; Tian Xia Character Guide, Chapter 2).
const BOOK = [
  ['Athamaru', 'Coral Athamaru', 8, 'med', 20, ['low-light-vision']],
  ['Centaur', 'Fleetwind Centaur', 8, 'lg', 35, ['darkvision']],
  ['Merfolk', 'Carcharodon Merfolk', 8, 'med', 5, ['low-light-vision']],
  ['Minotaur', 'Roaming Minotaur', 10, 'lg', 25, ['darkvision']],
  ['Surki', 'Breaker Surki', 8, 'med', 25, ['darkvision']],
  ['Samsaran', 'Mountaineer Samsaran', 8, 'med', 25, ['low-light-vision']],
  ['Sarangay', 'Waxing Moon Sarangay', 8, 'med', 25, []],
  ['Tanuki', 'Ascetic Tanuki', 10, 'sm', 25, []],
  ['Wayang', 'Shadow of the Wanderer', 8, 'sm', 30, ['darkvision']],
  ['Yaksha', 'Deny Lady Nanbyo\'s Charity', 8, 'med', 25, ['low-light-vision']],
  ['Yaoguai', 'Born of Vegetation', 8, 'med', 25, []],
]

for (const [ancestry, heritage, hp, size, speed, vision] of BOOK) {
  test(`${ancestry} (${heritage}) has the book's Hit Points, size, Speed and vision`, async () => {
    const session = await build(ancestry, heritage)
    const { sheet } = session.view
    // Ancestry + 10 for the fighter + Constitution.
    assert.equal(value(session, 'hp'), hp + 10 + sheet.attributes.con.modifier)
    assert.equal(sheet.size, size)
    assert.equal(value(session, 'speed'), speed)
    assert.deepEqual(sight(sheet), vision)
  })
}

test('an awakened animal takes its size’s Hit Points and its heritage’s Speeds', async () => {
  for (const [name, size, hp] of [['Large', 'lg', 10], ['Medium', 'med', 8], ['Small', 'sm', 6], ['Tiny', 'tiny', 6]]) {
    const session = await build('Awakened Animal', 'Climbing Animal')
    const option = session.view.choice('ancestry#choice').options.find((o) => o.name === name)
    choose(session, { 'ancestry#choice': option.id })
    assert.equal(session.view.sheet.size, size)
    assert.equal(value(session, 'hp'), hp + 10 + session.view.sheet.attributes.con.modifier)
    assert.deepEqual(speeds(session), { land: 20, climb: 20 })
  }
  assert.deepEqual(speeds(await build('Awakened Animal', 'Running Animal')), { land: 30 })
  const swimmer = await build('Awakened Animal', 'Swimming Animal')
  choose(swimmer, { 'heritage#swimmingAnimal': 'aquatic' })
  assert.deepEqual(speeds(swimmer), { land: 5, swim: 30 })
})

test('merfolk and athamaru swim, and Shore Gift offers a merfolk legs', async () => {
  assert.deepEqual(speeds(await build('Merfolk', 'Sailfish Merfolk')), { land: 5, swim: 30 })
  assert.deepEqual(speeds(await build('Athamaru', 'Coral Athamaru')), { land: 20, swim: 25 })
  const session = await feat('Merfolk', 'Sailfish Merfolk', 'Shore Gift', {}, 9)
  // The shape is switched at the table, so its Speed is listed beside the sheet's, not added.
  assert.ok(session.view.sheet.situational.some((s) => s.kind === 'speed' && s.from === 'Shore Gift'))
})

test('heritages give their size, Hit Points, resistances and attacks', async () => {
  assert.equal((await build('Centaur', 'Ponygait Centaur')).view.sheet.size, 'med')
  const newMoon = await build('Sarangay', 'New Moon Sarangay')
  assert.deepEqual([newMoon.view.sheet.size, value(newMoon, 'hp') - newMoon.view.sheet.attributes.con.modifier], ['sm', 20])
  assert.deepEqual((await build('Yaksha', 'Deny the Firstborn Pursuit', 8)).view.sheet.defences.resistances.map((r) => [r.type, r.value]), [['mental', 4]])
  const little = (await build('Minotaur', 'Littlehorn Minotaur')).view.sheet.strikes.find((s) => s.name === 'Horns')
  assert.ok(little.traits.includes('agile'))
  assert.match(little.text, /d6/)
})

test('coral and a surki’s carapace are medium armor that can’t be taken off', async () => {
  for (const [ancestry, heritage, land] of [['Athamaru', 'Coral Athamaru', 20], ['Surki', 'Hardshell Surki', 25]]) {
    const session = await build(ancestry, heritage)
    const { sheet } = session.view
    // 10 + Dex (capped at +1) + trained and level (3) + 4 item.
    assert.equal(value(session, 'ac'), 10 + Math.min(1, sheet.attributes.dex.modifier) + 3 + 4)
    assert.equal(value(session, 'speed'), land) // Str +4 meets the armor's +3, which lifts the -5 penalty
    give(session, { plate: 'equipment:full-plate' })
    session.apply({ type: 'equip', uid: 'plate', on: true })
    assert.equal(value(session, 'ac'), 10 + Math.min(1, sheet.attributes.dex.modifier) + 3 + 4)
  }
})

test('a Full Moon Sarangay’s boost and flaw move to Wisdom and Constitution', async () => {
  const session = await build('Sarangay', 'Full Moon Sarangay')
  const group = session.view.choice('boosts-1').groups.find((g) => g.key === 'ancestry')
  assert.deepEqual([group.fixed.sort(), group.flaws], [['cha', 'wis'], ['con']])
  assert.ok(session.view.sheet.entries.some((e) => e.entry.name === 'Folk Healer'))
})

test('heritages that train a Lore ask which and train it', async () => {
  const half = await build('Sarangay', 'Half Moon Sarangay')
  choose(half, { 'heritage#first': 'lore:Sailing', 'heritage#second': 'lore:Mercantile' })
  const item = await build('Yaoguai', 'Born of Item')
  choose(item, { 'heritage#lore': 'lore:Cooking' })
  for (const [session, lore] of [[half, 'Sailing'], [half, 'Mercantile'], [item, 'Cooking'], [await build('Yaksha', 'Respite of a Thousand Roofs'), 'Cooking']]) {
    assert.equal(session.view.sheet.stats[`skill:lore:${lore}`]?.rank, 1, lore)
  }
})

test('cantrip heritages offer their tradition’s cantrips and cast the choice', async () => {
  const cases = [
    ['Centaur', 'Budding Speaker Centaur', { 'heritage#buddingSpeakerCentaur': 'greenspeaker' }, 'primal'],
    ['Samsaran', 'Oracular Samsaran', { 'heritage#tradition': 'divine' }, 'divine'],
    ['Wayang', 'Shadow of the Hermit', {}, 'occult'],
    ['Yaksha', 'Respite of Loam and Leaf', {}, 'primal'],
    ['Yaoguai', 'Born of Celestial', {}, 'divine'],
    ['Yaoguai', 'Born of Elements', {}, 'primal'],
  ]
  for (const [ancestry, heritage, answers, tradition] of cases) {
    const session = await build(ancestry, heritage, 5)
    choose(session, answers)
    const slot = session.view.plan.find((s) => s.id.startsWith('heritage#cantrip'))
    const first = session.view.choice(slot.id).options[0]
    choose(session, { [slot.id]: first.id })
    assert.deepEqual(innate(session.view.sheet), [[first.id.split(':').pop(), 3, tradition, null]], heritage)
  }
})

test('a surki casts Fly only once its wings evolve', async () => {
  const session = await build('Surki', 'Elytron Surki', 9)
  assert.deepEqual([innate(session.view.sheet), session.view.sheet.situational.filter((s) => s.kind !== 'critical')], [[], []])
  choose(session, { 'ancestry-9': 'Grand Metamorphosis' })
  choose(session, { 'ancestry-9#evolution': 'glowing-wings' })
  assert.deepEqual(innate(session.view.sheet).map((s) => s[0]), ['fly'])
})

test('a yaoguai’s Morphic Strike is its heritage’s attack alone', async () => {
  const session = await feat('Yaoguai', 'Born of Animal', 'Morphic Strike')
  assert.deepEqual(session.view.sheet.strikes.filter((s) => s.name !== 'Fist').map((s) => [s.name, s.situational]), [['Claw', false]])
})

test('Unleash Yaoguai Might lists its heritage’s bonus beside the sheet', async () => {
  const sheet = await with_('Yaoguai', 'Born of Animal', ['feat:unleash-yaoguai-might'])
  assert.deepEqual(sheet.stats.ac.situational.map((s) => [s.value, s.type]), [[1, 'circumstance']])
  assert.equal((await with_('Yaoguai', 'Born of Item', ['feat:unleash-yaoguai-might'])).defences.resistances.length, 0)
})

test('Natural Ambassador’s bonus with animals is listed, and Growing Eel Friend frees two more pet abilities', async () => {
  const sheet = await with_('Awakened Animal', 'Running Animal', ['feat:natural-ambassador'])
  assert.equal(sheet.stats['skill:diplomacy'].situational.length, 1)
  const before = (await with_('Athamaru', 'Coral Athamaru', [])).familiarAbilities
  assert.equal((await with_('Athamaru', 'Coral Athamaru', ['feat:growing-eel-friend'])).familiarAbilities, before + 2)
})

test('a ghost bull knows the way', async () => {
  assert.deepEqual(innate((await build('Minotaur', 'Ghost Bull Minotaur', 9)).view.sheet), [['know-the-way', 5, 'occult', null]])
})

test('ancestry feats give innate spells at their printed rank, tradition and uses', async () => {
  const cases = [
    ['Athamaru', 'Coral Athamaru', 'emissary-assistance', [['feet-to-fins', 3, 'primal', 1], ['water-breathing', 3, 'primal', 1]]],
    ['Athamaru', 'Coral Athamaru', 'form-of-the-sea', [['elemental-form', 7, 'primal', 1]]],
    ['Awakened Animal', 'Running Animal', 'animal-summoner', [['summon-animal', 10, 'primal', 1]]],
    ['Awakened Animal', 'Running Animal', 'fearsome-form', [['mask-of-terror', 7, 'primal', 1]]],
    ['Centaur', 'Fleetwind Centaur', 'mentor-of-legends', [['heroism', 3, 'divine', 1]]],
    ['Centaur', 'Fleetwind Centaur', 'miraculous-medic', [['breath-of-life', 5, 'primal', 1]]],
    ['Merfolk', 'Reef Merfolk', 'appraisers-eye', [['read-aura', 10, 'primal', null]]],
    ['Merfolk', 'Reef Merfolk', 'apprentice-sea-witch', [['create-water', 1, 'primal', 1], ['hydraulic-push', 1, 'primal', 1]]],
    ['Merfolk', 'Reef Merfolk', 'sea-witch', [['aqueous-orb', 5, 'primal', 1], ['control-water', 5, 'primal', 1]]],
    ['Merfolk', 'Reef Merfolk', 'songs-of-the-seas-wrath', [['repulsion', 6, 'occult', 1], ['spellwrack', 6, 'occult', 1]]],
    ['Minotaur', 'Roaming Minotaur', 'into-the-labyrinth', [['quandary', 8, 'occult', 1]]],
    ['Minotaur', 'Roaming Minotaur', 'labyrinthine-echoes', [['ventriloquism', 2, 'occult', 1]]],
    ['Minotaur', 'Roaming Minotaur', 'siphon-torment', [['claim-curse', 3, 'divine', 1]]],
    ['Samsaran', 'Healer Samsaran', 'secrets-of-the-past', [['hypercognition', 3, 'occult', 1]]],
    ['Samsaran', 'Healer Samsaran', 'water-to-water', [['translocate', 4, 'occult', 2]]],
    ['Sarangay', 'Waxing Moon Sarangay', 'ancestral-healer', [['clear-mind', 4, 'occult', 1], ['sound-body', 4, 'occult', 1]]],
    ['Sarangay', 'Waxing Moon Sarangay', 'light-bending-jewel', [['invisibility', 4, 'occult', 1], ['translocate', 4, 'occult', 1]]],
    ['Sarangay', 'Waxing Moon Sarangay', 'sheltering-jewel', [['vital-beacon', 5, 'occult', 1]]],
    ['Sarangay', 'Waxing Moon Sarangay', 'the-moon-weavers-art', [['illusory-object', 1, 'occult', 1], ['invisible-item', 1, 'occult', 1]]],
    ['Tanuki', 'Ascetic Tanuki', 'false-priest-form', [['divine-lance', 10, 'primal', null], ['haunting-hymn', 10, 'primal', null]]],
    ['Tanuki', 'Ascetic Tanuki', 'phantom-orchestra', [['ventriloquism', 2, 'primal', 1], ['figment', 10, 'primal', null]]],
    ['Tanuki', 'Ascetic Tanuki', 'splendid-illusion', [['illusory-scene', 6, 'primal', 1]]],
    ['Wayang', 'Shadow of the Wanderer', 'dissolutions-sovereignty', [['duplicate-foe', 7, 'occult', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'adamantine-mantra', [['blessing-of-defiance', 5, 'primal', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'colugos-traversal', [['gentle-landing', 3, 'primal', 1], ['jump', 3, 'primal', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'horn-and-bone-incantation', [['animal-form', 2, 'primal', 1], ['humanoid-form', 2, 'primal', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'stem-the-tide', [['protector-tree', 8, 'primal', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'transcend-the-azimuth', [['cosmic-form', 7, 'primal', 1]]],
    ['Yaksha', 'Respite of Cloudless Paths', 'world-protectors-hospitality', [['create-food', 2, 'primal', 1], ['cleanse-cuisine', 2, 'primal', 1]]],
    ['Yaoguai', 'Born of Item', 'brilliant-vision', [['see-the-unseen', 2, 'occult', 1]]],
    ['Yaoguai', 'Born of Celestial', 'brilliant-vision', [['see-the-unseen', 2, 'divine', 1]]],
  ]
  for (const [ancestry, heritage, id, expected] of cases) {
    const sheet = await with_(ancestry, heritage, [`feat:${id}`])
    const got = innate(sheet).filter((s) => expected.some((e) => e[0] === s[0]))
    assert.deepEqual(got, expected, id)
  }
})

test('feats with a chosen spell offer the printed list', async () => {
  const cases = [
    ['Awakened Animal', 'Running Animal', 'Awakened Magic', 'ancestry-1#cantrip', 'primal', 1],
    ['Minotaur', 'Roaming Minotaur', 'Pantheon Magic', 'ancestry-1#cantrip', 'divine', 1],
    ['Sarangay', 'Waxing Moon Sarangay', 'Awakened Jewel', 'ancestry-1#cantrip', 'occult', 1],
  ]
  for (const [ancestry, heritage, name, slot, tradition] of cases) {
    const session = await feat(ancestry, heritage, name)
    const first = session.view.choice(slot).options[0]
    choose(session, { [slot]: first.id })
    assert.deepEqual(innate(session.view.sheet), [[first.id.split(':')[1], 1, tradition, null]], name)
  }
})

test('a surki’s magiphage sets the tradition of its spells', async () => {
  const session = await feat('Surki', 'Breaker Surki', 'Sequestered Spell')
  const magiphage = session.view.plan.find((s) => s.id.endsWith('#magiphage'))
  const divine = session.view.choice(magiphage.id).options.find((o) => o.name === 'Divine')
  choose(session, { [magiphage.id]: divine.id })
  const first = session.view.choice('ancestry-1#cantrip').options[0]
  choose(session, { 'ancestry-1#cantrip': first.id })
  assert.deepEqual(innate(session.view.sheet), [[first.id.split(':')[1], 1, 'divine', null]])
})

test('a speaker’s spells follow the speaker chosen', async () => {
  const session = await feat('Centaur', 'Fleetwind Centaur', 'Speaker in Training', { 'ancestry-1#speakerInTraining': 'faithspeaker' })
  assert.deepEqual(innate(session.view.sheet), [['bless', 1, 'divine', 1]])
  choose(session, { 'ancestry-1#speakerInTraining': 'greenspeaker' })
  assert.deepEqual(innate(session.view.sheet), [['fleet-step', 1, 'primal', 1]])
  session.apply({ type: 'setLevel', level: 17 })
  choose(session, { 'ancestry-9': 'Speaker\'s Defense', 'ancestry-17': 'Merge with the Source' })
  choose(session, { 'ancestry-17#spell': session.view.choice('ancestry-17#spell').options[0].id })
  assert.deepEqual(innate(session.view.sheet).map((s) => s.slice(1)), [[1, 'primal', 1], [2, 'primal', 1], [2, 'primal', 1], [7, 'primal', 1]])
})

test('a spiritual echo casts its clan’s spell and trains a Lore', async () => {
  const session = await feat('Sarangay', 'New Moon Sarangay', 'Spiritual Echo', { 'ancestry-9#lore': 'lore:Sailing' }, 9)
  assert.deepEqual(innate(session.view.sheet), [['darkness', 4, 'occult', 1]])
  assert.equal(session.view.sheet.stats['skill:lore:Sailing'].rank, 1)
})

test('senses from feats', async () => {
  assert.deepEqual(sight(await with_('Samsaran', 'Healer Samsaran', ['feat:elucidating-vision'], 1)).sort(), ['darkvision', 'low-light-vision'])
  assert.deepEqual(sight(await with_('Yaoguai', 'Born of Item', ['feat:twilight-dweller'], 1)), ['low-light-vision'])
  assert.deepEqual(sight(await with_('Yaoguai', 'Born of Item', ['feat:twilight-dweller', 'feat:twilight-dweller'], 1)).sort(), ['darkvision', 'low-light-vision'])
  assert.ok(sense(await with_('Athamaru', 'Coral Athamaru', ['feat:attuned-electroreceptors'])).some((s) => s.join() === 'electroreception,imprecise,20'))
  assert.ok(sense(await with_('Surki', 'Breaker Surki', ['feat:vestigial-magicsense'], 1)).some((s) => s.join() === 'magicsense,vague,30'))
})

test('the wayang smith gets its shadow action', async () => {
  const session = await build('Wayang', 'Shadow of the Smith')
  assert.ok(session.view.sheet.entries.some((e) => e.entry.name === 'Inscribe Shadow Pamor'))
})

test('Avowed Insight trains the Lore of the vow’s creatures', async () => {
  const session = await feat('Yaksha', 'Deny the Firstborn Pursuit', 'Avowed Insight', { 'ancestry-1#lore': 'lore:Fey' })
  assert.equal(session.view.sheet.stats['skill:lore:Fey'].rank, 1)
})

test('a surki evolves what its heritages offer', async () => {
  const session = await feat('Surki', 'Breaker Surki', 'Grand Metamorphosis', {}, 9)
  assert.deepEqual(session.view.choice('ancestry-9#evolution').options.map((o) => o.id), ['digging-wedge', 'claw-spikes'])
})

test('an awakened animal picks its attack', async () => {
  const session = await build('Awakened Animal', 'Running Animal')
  const slot = session.view.plan.find((s) => s.id.endsWith('#animalAttack'))
  choose(session, { [slot.id]: 'jaws' })
  assert.ok(session.view.sheet.strikes.some((s) => s.name === 'Jaws'))
})
