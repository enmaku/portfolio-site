// A level 1 human fighter against the published rules (Player Core: Human, Fighter, Farmhand; Pathfinder core creation steps).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat, HUMAN_FIGHTER } from './testing.js'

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
