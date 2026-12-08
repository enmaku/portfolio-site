'use strict'

/**
 * Animal companion goldens, Druid exports (#615). Each literal quotes the Value column of the entry named
 * in the comment, docs/critcrafter/fixtures/pet-goldens.md sections 1.2 and 1.3.
 */

const test = require('node:test')
const assert = require('node:assert/strict')
const { buildAnimalCompanionCards } = require('./animalCompanion')
const { loadBuild } = require('../test/builds')
const { strike, assertGolden } = require('./goldenHelpers')

test('goldens 1.2: Druid 6 mature companions (capture #525)', () => {
  const { cards, warnings } = buildAnimalCompanionCards(loadBuild('animal-companions-mature'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(cards.map((c) => c.title), ['Dusty', 'Mature Beetle', 'Mature Bear', 'Mature Wolf'])
  // Dusty: Mature Horse, light barding (Large)
  assertGolden(cards[0], {
    hp: 62, ac: 22, perception: 12, saves: [13, 13, 12], mods: [4, 3, 3, -4, 2, 0],
    strikes: { hoof: [12, '2d6+4 bludgeoning'] },
    skills: { Acrobatics: 11, Athletics: 12, Intimidation: 8, Stealth: 11, Survival: 12 },
    speeds: { land: 40 }, size: 'Large',
  })
  // Mature Beetle, light barding
  assertGolden(cards[1], {
    hp: 68, ac: 21, perception: 12, saves: [14, 12, 12],
    strikes: { mandible: [12, '2d8+4 piercing'], foot: [12, '2d6+4 bludgeoning'] },
    skills: { Acrobatics: 10, Athletics: 12, Intimidation: 8, Stealth: 10, Survival: 12 },
    speeds: { land: 35 }, size: 'Large',
  })
  // Mature Bear, unarmored (Survival deviates: Pathbuilder 12, rules 10)
  assertGolden(cards[2], {
    hp: 62, ac: 21, perception: 12, saves: [13, 13, 12],
    strikes: { jaws: [12, '2d8+4 piercing'], claw: [12, '2d6+4 slashing'] },
    skills: { Acrobatics: 11, Athletics: 12, Intimidation: 10, Stealth: 11, Survival: 10 },
    speeds: { land: 35 }, size: 'Medium',
  })
  // Mature Wolf, unarmored: rules only (finesse: Dex attack, Str damage)
  assertGolden(cards[3], {
    hp: 60, ac: 22, perception: 12, saves: [13, 14, 12],
    strikes: { jaws: [12, '2d8+3 piercing'] },
    skills: { Acrobatics: 12, Athletics: 11, Intimidation: 8, Stealth: 12, Survival: 12 },
    speeds: { land: 40 }, size: 'Medium',
  })
})

test('goldens 1.3: Druid 16 incredible companions (capture #525)', () => {
  const { cards, warnings } = buildAnimalCompanionCards(loadBuild('animal-companions-incredible'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(cards.map((c) => c.title), ['Nimble Horse', 'Savage Beetle', 'Indomitable Bear', 'Genie-Touched Wolf'])
  // Nimble Horse 16, light barding, no specialization (deviates: Pathbuilder gives Specialized bonuses; rules values here)
  assertGolden(cards[0], {
    hp: 168, ac: 34, perception: 23, saves: [24, 25, 23], mods: [5, 5, 4, -4, 3, 0],
    strikes: { hoof: [23, '2d6+7 bludgeoning'] },
    skills: { Acrobatics: 25, Athletics: 23, Intimidation: 18, Stealth: 23, Survival: 23 },
    speeds: { land: 40 }, size: 'Large',
  })
  assert.deepEqual(strike(cards[0], 'hoof').traits, ['agile', 'magical'])
  // Savage Beetle 16, light barding, Racer (Swimming) + Ambusher
  assertGolden(cards[1], {
    hp: 200, ac: 34, perception: 25, saves: [30, 27, 25], mods: [6, 5, 6, -2, 3, 0],
    strikes: { mandible: [26, '3d8+12 piercing'], foot: [26, '3d6+12 bludgeoning'] },
    skills: { Acrobatics: 23, Athletics: 26, Intimidation: 18, Stealth: 25, Survival: 23 },
    speeds: { land: 35 }, size: 'Large',
  })
  // Indomitable Bear 16, Bully + Daredevil, unarmored
  assertGolden(cards[2], {
    hp: 184, ac: 36, perception: 25, saves: [27, 28, 25], mods: [6, 6, 5, -2, 3, 3],
    strikes: { jaws: [26, '3d8+12 piercing'], claw: [26, '3d6+12 slashing'] },
    skills: { Acrobatics: 28, Athletics: 26, Intimidation: 25, Stealth: 24, Survival: 21 },
    speeds: { land: 35 }, size: 'Large',
  })
  // Genie-Touched (Djinni) Wolf 16, Tracker + Wrecker, unarmored
  assertGolden(cards[3], {
    hp: 166, ac: 34, perception: 27, saves: [26, 28, 27], mods: [5, 6, 4, -2, 5, 0],
    strikes: { jaws: [26, '3d8+11 piercing'] },
    skills: { Acrobatics: 26, Athletics: 27, Intimidation: 18, Stealth: 24, Survival: 27 },
    speeds: { land: 40 }, size: 'Medium',
  })
})

test('goldens 1.3: level 12 variants and the heavy barding variant (capture #525)', () => {
  const base = loadBuild('animal-companions-incredible')
  const pets = JSON.parse(JSON.stringify(base.pets))
  pets[1].specializations = []
  const { cards } = buildAnimalCompanionCards({ ...base, level: 12, pets })
  // Nimble Horse 12, light barding (Large) (variant)
  assertGolden(cards[0], {
    hp: 128, ac: 30, perception: 19, saves: [20, 21, 19],
    strikes: { hoof: [19, '2d6+7 bludgeoning'] },
    skills: { Acrobatics: 21, Athletics: 19, Intimidation: 14, Stealth: 19, Survival: 19 },
    speeds: { land: 40 }, size: 'Large',
  })
  // Savage Beetle 12, light barding, no specialization (variant)
  assertGolden(cards[1], {
    hp: 140, ac: 28, perception: 19, saves: [21, 19, 19],
    strikes: { mandible: [20, '2d8+9 piercing'], foot: [20, '2d6+9 bludgeoning'] },
    skills: { Acrobatics: 17, Athletics: 22, Intimidation: 14, Stealth: 17, Survival: 19 },
    speeds: { land: 35 }, size: 'Large',
  })
  // Barding variant: Beetle 16 in heavy barding (Large); Speed deviates: Pathbuilder land 30, golden land 35
  const heavy = JSON.parse(JSON.stringify(base.pets))
  heavy[1].armor = 'Barding, Heavy (Large)'
  assertGolden(buildAnimalCompanionCards({ ...base, pets: heavy }).cards[1], { ac: 34, speeds: { land: 35 } })
})
