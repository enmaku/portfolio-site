// A level 1 human fighter against the published rules (Player Core: Human, Fighter, Farmhand; Pathfinder core creation steps).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat, status, HUMAN_FIGHTER } from './testing.js'
import { character } from './ladders/ladder.js'

test('a level 1 human fighter has the published numbers', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  const { attributes } = s.view.sheet
  assert.deepEqual(Object.fromEntries(Object.entries(attributes).map(([k, a]) => [k, a.modifier])), { str: 4, dex: 2, con: 2, int: 0, wis: 1, cha: 0 })
  assert.equal(value(s, 'hp'), 20) // human 8, fighter 10, Con 2
  assert.equal(value(s, 'speed'), 25)
  assert.equal(value(s, 'save:fortitude'), 7) // Con 2, expert 4, level 1
  assert.equal(value(s, 'save:reflex'), 7) // Dex 2, expert 4, level 1
  assert.equal(value(s, 'save:will'), 4) // Wis 1, trained 2, level 1
  assert.equal(value(s, 'perception'), 6) // Wis 1, expert 4, level 1
  assert.equal(value(s, 'class-dc'), 17) // 10, Str 4, trained 2, level 1
  assert.equal(value(s, 'ac'), 15) // unarmored: 10, Dex 2, trained 2, level 1
  assert.equal(value(s, 'skill:acrobatics'), 5) // Dex 2, trained 2, level 1
  assert.equal(value(s, 'skill:athletics'), 7) // Farmhand trains it: Str 4, trained 2, level 1
  assert.equal(value(s, 'skill:lore:Farming'), 3) // Farmhand: Int 0, trained 2, level 1
  assert.equal(value(s, 'skill:stealth'), 2) // untrained: Dex only
  assert.equal(stat(s, 'skill:stealth').rank, 0)
})

// The ladder works its numbers out from the ranks; these are added up by hand, so they check the ladder's own arithmetic too.
test('a sword fighter has the published numbers at 1, 5, 10, 15 and 20', async () => {
  const s = await character({ class: 'Fighter', key: 'str' }) // Str 4, 4, 5, 5, 6; Con and Wis 2, 3, 4, 4, 5; Dex 1, 2, 3, 4, 4
  const found = {}
  for (const level of [1, 5, 10, 15, 20]) {
    s.apply({ type: 'setLevel', level })
    found[level] = Object.fromEntries(['hp', 'save:fortitude', 'save:reflex', 'save:will', 'perception', 'class-dc', 'ac'].map((k) => [k, value(s, k)]))
  }
  assert.deepEqual(found, {
    1: { hp: 20, 'save:fortitude': 7, 'save:reflex': 6, 'save:will': 5, perception: 7, 'class-dc': 17, ac: 14 },
    5: { hp: 73, 'save:fortitude': 12, 'save:reflex': 11, 'save:will': 12, perception: 12, 'class-dc': 21, ac: 19 },
    10: { hp: 148, 'save:fortitude': 20, 'save:reflex': 17, 'save:will': 18, perception: 20, 'class-dc': 27, ac: 25 },
    15: { hp: 218, 'save:fortitude': 25, 'save:reflex': 25, 'save:will': 23, perception: 25, 'class-dc': 34, ac: 33 },
    20: { hp: 308, 'save:fortitude': 31, 'save:reflex': 30, 'save:will': 29, perception: 31, 'class-dc': 42, ac: 40 },
  })
})

test('Fighter Weapon Mastery asks for a weapon group, and only its weapons get better', async () => {
  const s = await character({ class: 'Fighter', key: 'str' })
  s.apply({ type: 'setLevel', level: 5 })
  const slot = 'class:fighter-weapon-mastery#fighterWeaponMastery'
  assert.equal(s.view.slot(slot).level, 5)
  assert.equal(status(s, slot), 'todo')
  assert.ok(['Axe', 'Bow', 'Brawling', 'Sword'].every((g) => s.view.choice(slot).options.some((o) => o.name === g)))
  assert.deepEqual(s.view.rankWith('equipment:longsword'), { rank: 2, from: 'Fighter' })
  choose(s, { [slot]: 'Sword' })
  assert.deepEqual(s.view.rankWith('equipment:longsword'), { rank: 3, from: 'Fighter Weapon Mastery' })
  assert.equal(s.view.rankWith('equipment:longbow').rank, 2)
  choose(s, { [slot]: 'Bow' })
  assert.equal(s.view.rankWith('equipment:longsword').rank, 2)
  assert.equal(s.view.rankWith('equipment:longbow').rank, 3)
})

test('a feat can make martial weapons count as simple ones, and a caster has a spellcasting rank', async () => {
  const s = choose(await open(), { ancestry: 'Elf', class: 'Wizard' })
  assert.equal(s.view.rankWith('equipment:longbow').rank, 0)
  assert.equal(s.view.sheet.proficiencies.spellcasting, 1)
  choose(s, { 'ancestry-1': 'Elven Weapon Familiarity' }) // Player Core: longbow, rapier and shortbow as simple weapons
  assert.equal(s.view.rankWith('equipment:longbow').rank, 1)
  assert.equal(s.view.rankWith('equipment:longsword').rank, 0)
  s.apply({ type: 'setLevel', level: 7 })
  assert.equal(s.view.sheet.proficiencies.spellcasting, 2) // Expert Spellcaster
})
