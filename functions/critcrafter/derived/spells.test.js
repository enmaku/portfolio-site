'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { createContext } = require('./stat')
const { deriveCasters, deriveFocus } = require('./spells')

test('real and archetype casters get attack and DC from ability + proficiency + level', () => {
  const b = loadBuild('lithrei-woeborn')
  const ctx = createContext(b)
  const casters = deriveCasters(b, ctx)
  assert.deepEqual(casters.map((c) => [c.key, c.kind, c.tradition]), [
    ['caster:oracle#1', 'spontaneous', 'divine'],
    ['caster:other-spells-staves-etc#1', 'prepared', 'arcane'],
    ['caster:archetype-oracle#1', 'archetype', 'divine'],
  ])
  const oracle = casters[0]
  assert.equal(oracle.attack.value, 3 + 2 + 2)
  assert.deepEqual(oracle.attack.breakdown, [
    { label: 'Charisma', amount: 3, type: 'ability' },
    { label: 'Trained', amount: 2, type: 'proficiency' },
    { label: 'Level', amount: 2, type: 'level' },
  ])
  assert.equal(oracle.dc.value, 10 + 3 + 2 + 2)
  assert.deepEqual(oracle.dc.breakdown[0], { label: 'Base', amount: 10, type: 'base' })
  assert.equal(casters[2].attack.value, 7)
})

test('Other Spells (Staves etc) gets null attack and DC plus a warning', () => {
  const b = loadBuild('lithrei-woeborn')
  const ctx = createContext(b)
  const other = deriveCasters(b, ctx)[1]
  assert.equal(other.attack, null)
  assert.equal(other.dc, null)
  assert.deepEqual(ctx.warnings.map((w) => w.code), ['other_spells_no_dc'])
})

test('innate ancestry caster typed prepared is classified innate and still gets stats', () => {
  const b = loadBuild('yggostrus')
  const casters = deriveCasters(b, createContext(b))
  assert.deepEqual(casters.map((c) => c.kind), ['spontaneous', 'innate'])
  assert.equal(casters[1].attack.value, 4 + 2 + 1)
})

test('slots list spell names per rank, union of spells and prepared, and key slots:<caster>:<rank>', () => {
  const b = syntheticBuild({
    level: 17,
    abilities: { int: 20 },
    spellCasters: [
      {
        name: 'Wizard', magicTradition: 'arcane', spellcastingType: 'prepared', ability: 'int',
        proficiency: 6, focusPoints: 0, innate: false,
        perDay: [5, 4, 4, 4, 4, 4, 3, 3, 2, 1, 0],
        spells: [
          { spellLevel: 0, list: ['Shield', 'Shield', 'Daze'] },
          { spellLevel: 8, list: ['Maze'] },
          { spellLevel: 9, list: ['Wish'] },
        ],
        prepared: [{ spellLevel: 9, list: ['Wish', 'Overwhelming Presence'] }],
        blendedSpells: [],
      },
    ],
  })
  const [w] = deriveCasters(b, createContext(b))
  assert.equal(w.attack.value, 5 + 6 + 17)
  assert.deepEqual(w.slots, { 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 3, 7: 3, 8: 2, 9: 1 })
  const rank = (n) => w.ranks.find((r) => r.rank === n)
  assert.deepEqual(rank(9), { rank: 9, slotKey: 'slots:caster:wizard#1:9', names: [{ name: 'Wish', count: 1 }, { name: 'Overwhelming Presence', count: 1 }] })
  assert.deepEqual(rank(8).names, [{ name: 'Maze', count: 1 }])
  assert.deepEqual(rank(0), { rank: 0, slotKey: null, names: [{ name: 'Shield', count: 2 }, { name: 'Daze', count: 1 }] })
  assert.equal(rank(1), undefined)
})

test('no casters gives an empty list', () => {
  assert.deepEqual(deriveCasters(loadBuild('dwarf-fighter-toughness'), createContext()), [])
})

test('focus: pool, attack and DC from the tradition entry', () => {
  const b = loadBuild('taraan-skyseeker')
  const ctx = createContext(b)
  const f = deriveFocus(b, ctx)
  assert.equal(f.pool, 2)
  assert.equal(f.attack.value, 4 + 2 + 2)
  assert.equal(f.dc.value, 10 + 4 + 2 + 2)
  assert.deepEqual(f.cantrips, ['Discern Secrets'])
  assert.deepEqual(f.spells, ['Phase Familiar', 'Elemental Betrayal'])
  assert.deepEqual(ctx.warnings, [])
})

const focusEntry = (abilityBonus, proficiency, focusSpells = [], focusCantrips = [], itemBonus = 0) => ({ abilityBonus, proficiency, itemBonus, focusCantrips, focusSpells })

function focusOf(focus) {
  const b = syntheticBuild({ level: 3, focusPoints: 1, focus })
  const ctx = createContext(b)
  return { f: deriveFocus(b, ctx), ctx }
}

test('focus with several traditions groups the spells, each group with its own attack and DC', () => {
  const { f, ctx } = focusOf({
    arcane: { int: focusEntry(1, 2, ['A']) },
    divine: { wis: focusEntry(3, 2, ['B'], ['C'], 1) },
  })
  assert.deepEqual(
    f.groups.map((g) => [g.tradition, g.attack.value, g.dc.value, g.cantrips, g.spells]),
    [['arcane', 1 + 2 + 3, 16, [], ['A']], ['divine', 3 + 2 + 3 + 1, 19, ['C'], ['B']]],
  )
  assert.deepEqual(f.groups[1].attack.breakdown.map((l) => l.type), ['ability', 'proficiency', 'level', 'item'])
  // The block-wide numbers and lists stay, for viewers that don't read groups.
  assert.equal(f.attack.value, 9)
  assert.deepEqual([f.cantrips, f.spells], [['C'], ['A', 'B']])
  assert.deepEqual(ctx.warnings, [])
})

test('focus with one tradition has no groups', () => {
  const { f } = focusOf({ divine: { cha: focusEntry(3, 2, ['A']) } })
  assert.equal('groups' in f, false)
})

test('a tradition entry with no focus spells makes no group and does not give the block its numbers', () => {
  const { f, ctx } = focusOf({ arcane: { int: focusEntry(4, 4) }, occult: { cha: focusEntry(3, 2, ['A']) } })
  assert.equal('groups' in f, false)
  assert.equal(f.attack.value, 3 + 2 + 3)
  assert.deepEqual(ctx.warnings.map((w) => w.code), ['focus_multiple_traditions'])
})

test("Pathbuilder's Unassigned entry is no tradition: its spells use the main tradition", () => {
  const placeholder = { General: focusEntry(0, 0, ['Spellsurge']) }
  const one = focusOf({ occult: { cha: focusEntry(4, 4, ['A']) }, Unassigned: placeholder })
  assert.equal('groups' in one.f, false)
  assert.equal(one.f.attack.value, 4 + 4 + 3)
  const two = focusOf({ arcane: { int: focusEntry(1, 2, ['B']) }, occult: { cha: focusEntry(4, 4, ['A']) }, Unassigned: placeholder })
  assert.deepEqual(two.f.groups.map((g) => [g.tradition, g.spells]), [['arcane', ['B']], ['occult', ['A', 'Spellsurge']]])
})

test('entries of one tradition share a group only when their numbers are the same', () => {
  const { f } = focusOf({
    occult: { cha: focusEntry(4, 4, ['A']), int: focusEntry(1, 2, ['B']) },
    arcane: { int: focusEntry(1, 2, ['C']), wis: focusEntry(1, 2, ['D']) },
  })
  assert.deepEqual(f.groups.map((g) => [g.tradition, g.spells]), [['occult', ['A']], ['occult', ['B']], ['arcane', ['C', 'D']]])
})

test('no focus entries and no pool gives null', () => {
  assert.equal(deriveFocus(loadBuild('dwarf-fighter-toughness'), createContext()), null)
})
