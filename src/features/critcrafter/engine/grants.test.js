// What taking an entry brings: choices, grants and alterations of other entries, followed from the rules data (#729).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give } from './testing.js'
import { openSession } from './index.js'
import { isStatKey } from './statKeys.js'

const at = async (answers, level = 1) => {
  const s = await open()
  s.apply({ type: 'setLevel', level })
  return choose(s, answers)
}
const names = (s, slot) => s.view.choice(slot).options.map((o) => o.name)
const entries = (s) => s.view.sheet.entries.map((e) => e.entry.id)
const strike = (s, name) => s.view.sheet.strikes.find((x) => x.name === name)

test('a choice from a list kept by other entries offers the entries it names', async () => {
  const s = await at({ class: 'Thaumaturge', 'granted:class:first-implement-and-esoterica': 'Amulet' }, 7)
  assert.deepEqual(names(s, 'granted:class:implement-adept'), ['Adept Benefit (Amulet)'])
})

test('a list of values is named in words, not by localisation key', async () => {
  const s = await at({ class: 'Kineticist', 'class:kinetic-gate#kineticGate': 'Single gate', 'granted:class:kinetic-gate:elementOne': 'Air Gate', 'class:gates-threshold#gatesThreshold': 'Expand the portal' }, 5)
  assert.deepEqual(names(s, 'class:gates-threshold#element'), ['Air'])
})

test('a class that names its subfeatures through flags is granted them', async () => {
  const s = await at({ class: 'Cleric', 'granted:class:doctrine': 'Cloistered Cleric' }, 3)
  assert.ok(entries(s).includes('classFeature:first-doctrine-cloistered-cleric'))
  choose(s, { 'granted:class:doctrine': 'Warpriest' })
  assert.ok(!entries(s).includes('classFeature:first-doctrine-cloistered-cleric'), 'removing the source removes what it granted')
  assert.ok(entries(s).includes('classFeature:first-doctrine-warpriest'))
})

test('a choice among owned items offers what the character carries', async () => {
  const s = await at({ ancestry: 'Human', class: 'Fighter', 'ancestry-5': 'feat:signature-weapon' }, 5)
  give(s, { sword: 'equipment:longsword', armor: 'equipment:leather-armor' })
  assert.deepEqual(names(s, 'ancestry-5#weapon'), ['Longsword'])
})

test('an unarmed attack an entry gives is a Strike, its die raised by the entry that gives it', async () => {
  const s = await at({ class: 'Barbarian', 'granted:class:instinct': 'Animal Instinct', 'granted:class:instinct#animalInstinct': 'Bear' }, 1)
  assert.ok(strike(s, 'Jaws') && strike(s, 'Claw'))
  assert.equal(strike(s, 'Tail'), undefined)
  assert.match(strike(s, 'Jaws').text, /^1d10/)
  assert.ok(strike(s, 'Jaws').situational, 'only while raging')
  assert.ok(isStatKey(strike(s, 'Jaws').attack), strike(s, 'Jaws').attack)
  s.apply({ type: 'setLevel', level: 7 })
  assert.match(strike(s, 'Jaws').text, /^1d12/)
})

test('an alteration changes the Strike of the item it names', async () => {
  const s = await at({ class: 'Alchemist', 'granted:class:research-field': 'Toxicologist' })
  give(s, { vial: 'equipment:versatile-vial' })
  assert.match(strike(s, 'Versatile Vial').text, /poison/)
})

test('an alteration changes another entry: the rage of an animal barbarian is primal', async () => {
  const s = await at({ class: 'Barbarian', 'granted:class:instinct': 'Animal Instinct' })
  const rage = s.view.entry('action:rage')
  assert.ok(rage.system.traits.value.includes('primal') && rage.system.traits.value.includes('morph'))
  assert.ok((await at({ class: 'Fighter' })).view.entry('action:rage').system.traits.value.every((t) => t !== 'primal'))
})

test('grants that lead back to themselves stop', () => {
  const feat = (slug, grants) => ({ id: `feat:${slug}`, name: slug, category: 'feat', foundry: { type: 'feat' }, system: { category: 'general', level: { value: 1 }, traits: { value: ['general'] }, rules: grants.map((g) => ({ key: 'GrantItem', uuid: `feat:${g}`, allowDuplicate: true })) } })
  const ancestry = { id: 'ancestry:loop', name: 'Loop', category: 'ancestry', foundry: { type: 'ancestry' }, system: { hp: 8, speed: 25, size: 'med', boosts: {}, flaws: {}, languages: { value: [] }, additionalLanguages: { value: [], count: 0 }, traits: { value: [] }, items: {}, rules: [{ key: 'GrantItem', uuid: 'feat:a' }] } }
  const s = openSession({ bundle: { version: 't', entries: [ancestry, feat('a', ['b', 'b']), feat('b', ['c', 'a']), feat('c', ['a', 'b'])] } })
  s.apply({ type: 'choose', slot: 'ancestry', value: 'ancestry:loop' })
  assert.ok(s.view.sheet.entries.length < 20)
})
