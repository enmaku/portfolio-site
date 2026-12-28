'use strict'
// Automatic bonus progression in `build.mods` (issue #1). The `mods` blocks are Pathbuilder captures
// (portfolio-site branch research/pathbuilder-probe-captures).
const test = require('node:test')
const assert = require('node:assert/strict')
const { syntheticBuild } = require('../test/builds')
const { createContext } = require('./stat')
const { deriveSkills } = require('./skills')
const { deriveSaves, derivePerception } = require('./saves')
const { deriveStats } = require('./index')
const jack = require('../../../docs/critcrafter/fixtures/pathmuncher/exports/jack-necromancer9.json').build

const potency = (n) => ({ 'Potency Bonus': n })
const abpLine = (amount) => ({ label: 'Automatic Bonus Progression', amount, type: 'item' })
const bonusLinesOf = (s) => s.breakdown.filter((l) => !['ability', 'proficiency', 'level'].includes(l.type))
const skillBonus = (skills, name) => bonusLinesOf(skills.find((s) => s.name === name).bonus)

function derive(build) {
  const ctx = createContext(build)
  const out = {
    saves: deriveSaves(build, ctx),
    perception: derivePerception(build, ctx),
    skills: deriveSkills(build, ctx),
  }
  ctx.mods.reportUnused()
  return { ...out, warnings: ctx.warnings }
}

test('a real ABP export: saves, Perception, skill and Lore potency all count, with no mods warnings', () => {
  const d = derive(jack)
  for (const save of d.saves) assert.deepEqual(bonusLinesOf(save.bonus), [abpLine(1)], save.name)
  assert.deepEqual(bonusLinesOf(d.perception), [abpLine(1)])
  assert.deepEqual(skillBonus(d.skills, 'Arcana'), [abpLine(1)])
  assert.deepEqual(skillBonus(d.skills, 'Undead Lore'), [abpLine(2)])
  assert.equal(d.skills.find((s) => s.name === 'Undead Lore').bonus.value, 21)
  assert.deepEqual(d.warnings, [])
})

test('a potency bonus does not stack with an item bonus; the higher counts and other types add', () => {
  const d = derive(
    syntheticBuild({
      mods: {
        Perception: potency(1),
        Fortitude: { 'Item Bonus': 2, 'Potency Bonus': 1, 'Status Bonus': 1 },
        Reflex: { 'Item Bonus': 1, 'Potency Bonus': 2 },
        Will: { 'Item Bonus': 1, 'Potency Bonus': 1 },
      },
    }),
  )
  const [fort, ref, will] = d.saves.map((s) => bonusLinesOf(s.bonus))
  assert.deepEqual(fort, [{ label: 'Item Bonus', amount: 2, type: 'item' }, { label: 'Status Bonus', amount: 1, type: 'status' }])
  assert.deepEqual(ref, [abpLine(2)])
  assert.deepEqual(will, [abpLine(1)])
})

test('below level 7 only the attack line shows ABP: it turns skill potency on and is not itself reported', () => {
  const d = derive(syntheticBuild({ mods: { 'Kineticist Impulse Attack': potency(1), Athletics: potency(1) } }))
  assert.deepEqual(skillBonus(d.skills, 'Athletics'), [abpLine(1)])
  assert.deepEqual(d.warnings, [])
})

test('other bonuses on the Kineticist Impulse Attack line are still reported', () => {
  const d = derive(syntheticBuild({ mods: { 'Kineticist Impulse Attack': { 'Potency Bonus': 1, 'Status Bonus': 1 } } }))
  assert.deepEqual(d.warnings.map((w) => w.code), ['mods_unknown_label'])
})

test('potency left behind after ABP is turned off is ignored and reported as stale', () => {
  const d = derive(
    syntheticBuild({
      mods: {
        Athletics: { 'Item Bonus': 3, 'Potency Bonus': 2 },
        Diplomacy: potency(1),
        Fortitude: { 'Item Bonus': 2, 'Potency Bonus': 1 },
        Perception: { 'Circumstance Bonus': 2 },
      },
    }),
  )
  assert.deepEqual(skillBonus(d.skills, 'Athletics'), [{ label: 'Item Bonus', amount: 3, type: 'item' }])
  assert.deepEqual(skillBonus(d.skills, 'Diplomacy'), [])
  assert.deepEqual(bonusLinesOf(d.saves[0].bonus), [{ label: 'Item Bonus', amount: 2, type: 'item' }])
  assert.deepEqual(d.warnings.map((w) => [w.code, w.path]).sort(), [
    ['mods_stale_potency', 'mods[Athletics]'],
    ['mods_stale_potency', 'mods[Diplomacy]'],
    ['mods_stale_potency', 'mods[Fortitude]'],
  ])
})

test('a Lore is matched by the "Lore: <Name>" label, and a name ending in Lore counts its mods once', () => {
  const b = syntheticBuild({
    lores: [['Undead', 2], ['Warfare Lore', 2]],
    mods: { 'Lore: Undead': { 'Circumstance Bonus': 1 }, 'Warfare Lore': { 'Item Bonus': 1 } },
  })
  const ctx = createContext(b)
  const skills = deriveSkills(b, ctx)
  ctx.mods.reportUnused()
  assert.equal(skillBonus(skills, 'Undead Lore').length, 1)
  assert.equal(skillBonus(skills, 'Warfare Lore').length, 1)
  assert.deepEqual(ctx.warnings, [])
})

test('the whole sheet derivation gives a real ABP export no mods warnings', () => {
  const codes = deriveStats(jack).warnings.map((w) => w.code).filter((c) => c.startsWith('mods_'))
  assert.deepEqual(codes, [])
})
