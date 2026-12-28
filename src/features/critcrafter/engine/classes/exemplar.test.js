// The Exemplar beyond its ladder (War of Immortals, Exemplar class and Exemplar archetype): ikons and the gear they go into,
// immanence, epithets, ikon feats, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, give, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'

const ikon = (which) => `granted:class:divine-spark-and-ikons:${which}Ikon`
const GEAR = { sword: 'equipment:longsword', axe: 'equipment:battle-axe', knife: 'equipment:dagger', bow: 'equipment:shortbow', shield: 'equipment:steel-shield', spear: 'equipment:spear' }
const exemplar = async (level = 1, ikons = [], choices = {}) => {
  const s = await character({ class: 'Exemplar', key: 'str' })
  s.apply({ type: 'setLevel', level })
  give(s, GEAR)
  choose(s, Object.fromEntries(ikons.map((name, i) => [ikon(['first', 'second', 'third'][i]), name])))
  return choose(s, choices)
}
const moment = (s, key) => stat(s, key).situational.map((l) => [l.label, l.value])
const offered = (s, slot) => s.view.choice(slot).options.map((o) => o.name || o.label)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

test('three ikons at level 1, each only once', async () => {
  const s = await exemplar(1, ["Barrow's Edge"])
  assert.equal(option(s, ikon('second'), "Barrow's Edge").status, 'taken')
  assert.equal(option(s, ikon('second'), 'Starshot').status, 'ok')
  assert.ok(has(s, 'action:shift-immanence') && has(s, 'action:drink-of-my-foes'))
})

test("a weapon or worn ikon is one of the character's own items, offered by the ikon's usage", async () => {
  const s = await exemplar(1, ["Barrow's Edge", 'Starshot', 'Mirrored Aegis'])
  assert.deepEqual(offered(s, `${ikon('first')}#barrowsEdgeItem`), ['Longsword', 'Battle Axe', 'Dagger', 'Spear'])
  assert.deepEqual(offered(s, `${ikon('second')}#starshotItem`), ['Shortbow']) // a spear is a melee weapon that can be thrown
  assert.deepEqual(offered(s, `${ikon('third')}#mirroredAegisItem`), ['Steel Shield'])
})

test("immanence damage is situational, on the ikon's Strike only", async () => {
  const s = await exemplar(1, ["Barrow's Edge", 'Starshot'])
  choose(s, { [`${ikon('first')}#barrowsEdgeItem`]: 'sword', [`${ikon('second')}#starshotItem`]: 'bow' })
  assert.deepEqual(moment(s, 'strike-damage:sword'), [["Barrow's Edge (spirit)", 1], ["Barrow's Edge", 2]])
  assert.deepEqual(moment(s, 'strike-damage:bow'), [['Starshot (spirit splash)', 1]])
  assert.deepEqual(moment(s, 'strike-damage:axe'), [])
})

test('Shadow Sheath: 2 spirit a die with the thrown weapon it holds, 3 against an off-guard target', async () => {
  const s = await exemplar(1, ['Shadow Sheath'])
  assert.deepEqual(offered(s, `${ikon('first')}#shadowSheathItem`), ['Dagger'])
  choose(s, { [`${ikon('first')}#shadowSheathItem`]: 'knife' })
  assert.deepEqual(moment(s, 'strike-damage:knife'), [['Shadow Sheath (spirit)', 2], ['Shadow Sheath, off-guard target (spirit)', 1]])
})

test('an unarmed ikon goes into the fist', async () => {
  const s = await exemplar(1, ["Titan's Breaker"], { [`${ikon('first')}#titansBreaker`]: 'unarmed' })
  assert.ok(moment(s, 'strike-damage:unarmed:fist').some(([label, v]) => label === "Titan's Breaker (spirit)" && v === 2))
})

test('body and worn ikons: what needs the spark is situational', async () => {
  const s = await exemplar(10, ['Gaze Sharp as Steel', 'Thousand-League Sandals', 'Mirrored Aegis'])
  assert.deepEqual(moment(s, 'perception'), [['Gaze Sharp as Steel', 1]])
  assert.ok(moment(s, 'ac').some(([, v]) => v === 2) && moment(s, 'ac').some(([label, v]) => label === 'Mirrored Aegis' && v === 1))
  assert.ok(moment(s, 'speed').some(([, v]) => v === 10))
})

test('Skin Hard as Horn: half the level against the attuned type, in play', async () => {
  const s = await exemplar(10, ['Skin Hard as Horn'])
  assert.deepEqual(s.view.sheet.defences.resistances, [])
  assert.deepEqual(s.view.sheet.situational.filter((f) => f.kind === 'resistance').map((f) => f.label), ['Resistance Bludgeoning 5', 'Resistance Piercing 5', 'Resistance Slashing 5'])
})

test('Spirit Striking: 2, 3 and 4 by proficiency, doubled at 15', async () => {
  const s = await exemplar(7)
  const spirit = () => stat(s, 'strike-damage:sword').damage.extra.find((x) => x.from.endsWith('Spirit Striking')).bonus
  assert.equal(spirit(), 2)
  s.apply({ type: 'setLevel', level: 13 })
  assert.equal(spirit(), 3)
  s.apply({ type: 'setLevel', level: 15 })
  assert.equal(spirit(), 6)
})

test('Humble Strikes: a bigger die for a simple weapon in hand', async () => {
  const s = await exemplar(1)
  assert.equal(stat(s, 'strike-damage:spear').damage.faces, 6)
  s.apply({ type: 'equip', uid: 'spear', on: true })
  assert.equal(stat(s, 'strike-damage:spear').damage.faces, 8)
})

test('a root epithet trains its skill, or another when it is already trained', async () => {
  const s = await exemplar(3, [], { 'granted:class:root-epithet': 'The Cunning' })
  assert.ok(stat(s, 'skill:deception').rank >= 1)
  const brave = await exemplar(3, [], { 'granted:class:root-epithet': 'The Brave' }) // Farmhand trains Athletics
  assert.equal(brave.view.choice('granted:granted:class:root-epithet:trained')?.count, 1)
})

test('dominion epithets grant Energized Spark, and their names are prerequisites', async () => {
  const s = await exemplar(20, [], { 'granted:class:dominion-epithet': 'Restless as the Tide' })
  assert.ok(has(s, 'feat:energized-spark'))
  assert.equal(option(s, 'class-20', 'Raise Island').status, 'ok')
  assert.equal(option(s, 'class-20', 'As a Thousand Soldiers').status, 'unmet')
})

test('ikon feats need an ikon of their kind, and offer only those', async () => {
  const s = await exemplar(20, ['Eye-Catching Spot', 'Gaze Sharp as Steel', 'Scar of the Survivor'])
  assert.equal(option(s, 'class-20', 'Twin Stars').status, 'unmet')
  assert.equal(option(s, 'class-20', 'Leap the Falls').status, 'ok')
  assert.equal(option(s, 'class-20', 'Shield of Stone').status, 'unmet')
  const armed = await exemplar(4, ["Barrow's Edge", 'Gaze Sharp as Steel'], { 'class-4': 'Through the Needle\'s Eye' })
  assert.deepEqual(offered(armed, 'class-4#ikon'), ["Barrow's Edge"])
})

test('Vow of Mortal Defiance bars Sanctified Soul', async () => {
  const s = await exemplar(2, [], { 'class-1': 'Vow of Mortal Defiance' })
  assert.equal(option(s, 'class-2', 'Sanctified Soul').status, 'unmet')
})

test('Warped by Rage: the numbers of Enlarge while the spark is there', async () => {
  const s = await exemplar(12, ['Scar of the Survivor'], { 'class-12': 'Warped by Rage' })
  choose(s, { 'class-12#ikon': 'scar-of-the-survivor' })
  assert.ok(moment(s, 'strike-damage:sword').some(([, v]) => v === 4))
})

test('Cutting Without Blade: a daily ikon feat of 16th level or lower', async () => {
  const s = await exemplar(20, ["Barrow's Edge"], { 'class-20': 'Cutting Without Blade' })
  assert.equal(option(s, 'daily:cutting-without-blade', 'Through the Needle\'s Eye').status, 'ok')
  assert.equal(option(s, 'daily:cutting-without-blade', 'Sunwrecker').status, 'high')
})

const fighter = async (level, choices = {}) => {
  const s = await character({ class: 'Fighter', key: 'str' })
  s.apply({ type: 'setLevel', level })
  give(s, GEAR)
  return choose(s, choices)
}

test('the dedication: one ikon, martial weapons, the class DC', async () => {
  const s = await fighter(2, { 'class-2': 'Exemplar Dedication' })
  const slots = s.view.plan.filter((x) => x.id.startsWith('granted:granted:class-2:')).map((x) => x.id)
  assert.equal(slots.filter((id) => /Ikon$/.test(id)).length, 1, slots.join())
  assert.ok(has(s, 'action:shift-immanence') && !has(s, 'classFeature:humble-strikes'))
  choose(s, { 'class-2#attribute': 'str' })
  assert.equal(stat(s, 'class-dc:exemplar').rank, 1)
})

test('the archetype feats: glory, a second ikon, expertise, resiliency', async () => {
  const s = await fighter(12, { 'class-2': 'Exemplar Dedication', 'class-2#attribute': 'str' })
  const hp = value(s, 'hp')
  choose(s, { 'class-4': 'Basic Glory', 'class-6': 'Advanced Glory', 'class-10': 'Exemplar Expertise', 'class-12': 'Second Ikon' })
  assert.equal(stat(s, 'class-dc:exemplar').rank, 2)
  assert.equal(value(s, 'hp'), hp)
  assert.ok(s.view.slot('granted:class-6:feat') && s.view.slot('granted:class-12'))
  choose(s, { 'class-8': 'Exemplar Resiliency' })
  assert.equal(status(s, 'class-8'), 'unmet') // a fighter has 10 Hit Points a level
})

// #1044: with nothing to put it in, the ikon's "your item" choice still says what it needs.
test('an ikon with no item to go into says what it needs', async () => {
  const s = await character({ class: 'Exemplar', key: 'str' })
  choose(s, { [ikon('first')]: 'Bands of Imprisonment', [ikon('second')]: "Barrow's Edge", [ikon('third')]: 'Fetching Bangles' })
  const needs = (slot) => [offered(s, slot), s.view.choice(slot).needs]
  assert.deepEqual(needs(`${ikon('first')}#bandsOfImprisonmentItem`), [[], { from: 'Bands of Imprisonment', text: 'worn anklets, bracers, or circlet (often a headband)', types: ['equipment'] }])
  assert.deepEqual(needs(`${ikon('second')}#barrowsEdgeItem`), [[], { from: "Barrow's Edge", text: 'melee weapon that deals slashing or piercing damage', types: ['weapon'] }])
  assert.equal(needs(`${ikon('third')}#fetchingBanglesItem`)[1].types[0], 'equipment')
  assert.match(needs(`${ikon('third')}#fetchingBanglesItem`)[1].text, /^worn /)
  assert.equal(s.view.choice(ikon('first')).needs, undefined)
})

test('the Fetching Bangles of Additional Ikon say what they need too (#1044)', async () => {
  const s = await exemplar(8, ["Barrow's Edge"], { 'class-8': 'Additional Ikon' })
  const added = s.view.plan.map((p) => p.id).find((id) => id.startsWith('granted:') && id.includes("class-8"))
  assert.ok(added, s.view.plan.filter((p) => p.level === 8).map((p) => p.id).join())
  choose(s, { [added]: 'Fetching Bangles' })
  assert.match(s.view.choice(`${added}#fetchingBanglesItem`).needs.text, /^worn /)
})
