'use strict'
// Construct companion cards. Every literal cites an entry in docs/critcrafter/fixtures/pet-goldens.md (section 4).
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { assertValidSheet, assertSumInvariant, minimalSheet } = require('../test/schemaHelpers')
const { buildConstructCards, NOTE_SITUATIONAL } = require('./construct')

const v = (s) => s.value
const one = (build, opts) => {
  const { cards, warnings } = buildConstructCards(build, opts)
  assert.equal(cards.length, 1, 'one card')
  return { card: cards[0], warnings }
}
const strike = (card, name) => card.attacks.find((a) => a.name === name)
const summary = (card) => ({
  hp: v(card.hp),
  ac: v(card.ac),
  fort: v(card.saves.fortitude),
  ref: v(card.saves.reflex),
  will: v(card.saves.will),
  per: v(card.perception),
})
const feat = (name, type = 'Class Feat') => [name, null, type, 1]

function assertCardValid(card) {
  const sheet = { ...minimalSheet(), pets: [card] }
  assertValidSheet(sheet)
  assertSumInvariant(sheet)
}

// ---- 4.1 level 1, capture #509 ----------------------------------------------------------------

for (const name of ['inventor-construct-test', 'cy-an-copperbottom']) {
  test(`4.1 ${name}: prototype construct level 1 (capture #509)`, () => {
    const { card, warnings } = one(loadBuild(name))
    assert.deepEqual(warnings, [])
    assert.deepEqual(summary(card), { hp: 18, ac: 16, fort: 5, ref: 6, will: 4, per: 4 })
    assert.equal(card.kind, 'construct')
    assert.equal(card.title, 'Construct companion')
    assert.equal(card.subtitle, 'Inventor')
    assert.equal(card.key, 'pets:construct-companion#1')
    assert.equal(card.repairOnly, true)
    assert.equal(card.sharedHp, false)
    assert.equal(card.acFromMaster, false)
    assert.deepEqual(card.skills, [])
    assert.deepEqual(card.speeds, [{ type: 'land', feet: 25 }])
    assert.equal(card.size, 'Small or Medium')
    assert.equal(card.note, null)
    assert.deepEqual(card.presets, [])
    assert.deepEqual(card.credit, { source: 'Pathfinder Guns & Gears', license: 'ORC' })
    assert.deepEqual(card.abilityMods, [
      { id: 'str', mod: 3 }, { id: 'dex', mod: 3 }, { id: 'con', mod: 2 }, { id: 'int', mod: -4 }, { id: 'wis', mod: 1 }, { id: 'cha', mod: 0 },
    ])
    const fist = strike(card, 'Fist')
    assert.equal(v(fist.bonus), 6)
    assert.equal(fist.damage, '1d8+3 bludgeoning')
    const spike = strike(card, 'Spike')
    assert.equal(v(spike.bonus), 6)
    assert.equal(spike.damage, '1d6+3 piercing or slashing')
    assert.deepEqual(spike.traits, ['agile', 'finesse'])
    assert.equal(card.attacks.length, 2)
    assertCardValid(card)
  })
}

test('4.1 HP breakdown: Construct HP 10 + 6 x level + Con x level', () => {
  const { card } = one(loadBuild('inventor-construct-test'))
  assert.deepEqual(card.hp.breakdown, [
    { label: 'Construct HP', amount: 10, type: 'base' },
    { label: 'Base HP (6 x level 1)', amount: 6, type: 'base' },
    { label: 'Constitution (+2 x level 1)', amount: 2, type: 'ability' },
  ])
})

// ---- 4.2 level 5 advanced, capture #526 -------------------------------------------------------

test('4.2 advanced construct with Projectile Launcher, level 5 (capture #526)', () => {
  const { card, warnings } = one(loadBuild('inventor-advanced-construct'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(summary(card), { hp: 55, ac: 21, fort: 12, ref: 13, will: 11, per: 11 })
  assert.equal(card.size, 'Small, Medium or Large')
  assert.deepEqual(card.speeds, [{ type: 'land', feet: 25 }])
  assert.equal(strike(card, 'Fist').damage, '2d8+4 bludgeoning')
  assert.equal(v(strike(card, 'Fist').bonus), 11)
  assert.equal(strike(card, 'Spike').damage, '2d6+4 piercing or slashing')
  assert.equal(v(strike(card, 'Spike').bonus), 11)
  const pl = strike(card, 'Projectile Launcher')
  assert.equal(v(pl.bonus), 11)
  assert.equal(pl.damage, '2d4+2 bludgeoning')
  assert.ok(pl.traits.includes('propulsive'))
  assert.deepEqual(card.abilityMods.map((m) => m.mod), [4, 4, 3, -4, 2, 0])
  assert.equal(card.note, null, 'an applied modification adds no situational note')
  assertCardValid(card)
})

test('4.2 prototype construct at level 5 (the export without the Advanced feat and inventorMods) (capture #526)', () => {
  const b = loadBuild('inventor-advanced-construct')
  const build = { ...b, inventorMods: [], feats: b.feats.filter((f) => f[0] !== 'Advanced Construct Companion') }
  const { card } = one(build)
  assert.deepEqual(summary(card), { hp: 50, ac: 20, fort: 9, ref: 10, will: 8, per: 8 })
  assert.equal(v(strike(card, 'Fist').bonus), 10)
  assert.equal(strike(card, 'Fist').damage, '1d8+3 bludgeoning')
  assert.equal(strike(card, 'Spike').damage, '1d6+3 piercing or slashing')
  assert.equal(card.size, 'Small or Medium')
  assert.equal(card.attacks.length, 2)
})

// ---- 4.3 level 15 modifications ---------------------------------------------------------------

test('4.3 incredible construct with Durable Construction, Offensive Boost, level 15 (rules)', () => {
  const { card, warnings } = one(loadBuild('inventor-construct-modifications'))
  assert.deepEqual(warnings, [], 'Wonder Gears and Resistant Coating are known text-only: no warning')
  assert.deepEqual(summary(card), { hp: 190, ac: 33, fort: 24, ref: 25, will: 23, per: 23 })
  assert.deepEqual(card.abilityMods.map((m) => m.mod), [6, 6, 5, -4, 4, 0])
  assert.equal(v(strike(card, 'Fist').bonus), 23)
  assert.equal(strike(card, 'Fist').damage, '2d8+8 bludgeoning plus 1d6 electricity')
  assert.equal(v(strike(card, 'Spike').bonus), 23)
  assert.equal(strike(card, 'Spike').damage, '2d6+8 piercing or slashing plus 1d6 electricity')
  assert.ok(strike(card, 'Fist').traits.includes('magical'))
  assert.ok(card.hp.breakdown.some((l) => l.label === 'Durable Construction (level)' && l.amount === 15))
  assert.equal(card.note, NOTE_SITUATIONAL)
  assert.equal(card.size, 'Small, Medium or Large')
  const names = card.abilities.map((a) => a.name)
  for (const n of ['Wonder Gears', 'Durable Construction', 'Resistant Coating', 'Jolt (Electricity)', 'Advanced Construct Companion', 'Incredible Construct Companion']) {
    assert.ok(names.includes(n), `${n} listed`)
  }
  for (const a of card.abilities) assert.equal(a.tag, 'construct')
  assertCardValid(card)
})

// ---- 4.4 and 4.5 other routes -----------------------------------------------------------------

test('4.4 advanced reanimated construct, level 8 (rules)', () => {
  const { card, warnings } = one(loadBuild('clockwork-reanimator-construct'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(summary(card), { hp: 82, ac: 24, fort: 15, ref: 16, will: 14, per: 14 })
  assert.equal(card.subtitle, 'Clockwork Reanimator')
  assert.equal(card.key, 'pets:construct-companion#1')
  assert.equal(v(strike(card, 'Fist').bonus), 14)
  assert.equal(strike(card, 'Fist').damage, '2d8+4 bludgeoning')
  assert.equal(strike(card, 'Spike').damage, '2d6+4 piercing or slashing')
  assert.equal(card.size, 'Small, Medium or Large')
  assert.equal(card.note, null)
  assertCardValid(card)
})

test('4.5 advanced surgeon construct, level 8 (rules)', () => {
  const { card, warnings } = one(loadBuild('lightning-surgeon-construct'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(summary(card), { hp: 82, ac: 24, fort: 15, ref: 16, will: 14, per: 14 })
  assert.equal(card.subtitle, 'Lightning Surgeon')
  assert.equal(v(strike(card, 'Fist').bonus), 14)
  assertCardValid(card)
})

test('4.5 the Surgeon dedication alone gives no card; Rise, My Creature! creates a prototype', () => {
  assert.deepEqual(buildConstructCards(syntheticBuild({ feats: [feat('Lightning Surgeon Dedication')] })), { cards: [], warnings: [] })
  assert.deepEqual(buildConstructCards(syntheticBuild({ feats: [feat('Lepidstadt Surgeon Dedication')] })), { cards: [], warnings: [] })
  const { card } = one(syntheticBuild({ level: 8, feats: [feat('Lightning Surgeon Dedication'), feat('Rise, My Creature!')] }))
  assert.equal(card.subtitle, 'Lightning Surgeon')
  assert.equal(card.size, 'Small or Medium')
})

// ---- 4.6 modifications and Paragon ------------------------------------------------------------

const adv5 = (mods) => ({ ...loadBuild('inventor-advanced-construct'), inventorMods: mods.map((selection) => ({ ref: 'Initial Modification', selection, level: 1 })) })

for (const [mod, check] of [
  ['Accelerated Mobility', (c) => assert.deepEqual(c.speeds, [{ type: 'land', feet: 40 }])],
  ['Amphibious Construction', (c) => assert.deepEqual(c.speeds, [{ type: 'land', feet: 25 }, { type: 'swim', feet: 25 }])],
  ['Increased Size', (c) => assert.equal(c.size, 'Large')],
  ['Climbing Limbs', (c) => assert.deepEqual(c.speeds, [{ type: 'land', feet: 25 }, { type: 'climb', feet: 10 }])],
  ['Flight Chassis', (c) => assert.deepEqual(c.speeds, [{ type: 'land', feet: 25 }, { type: 'fly', feet: 25 }])],
  ['Miracle Gears', (c) => assert.equal(c.abilityMods.find((m) => m.id === 'int').mod, -2)],
  ['Durable Construction', (c) => assert.equal(v(c.hp), 60)],
  ['Sensory Array', (c) => assert.deepEqual(c.senses, ['low-light vision', 'darkvision', 'tremorsense (imprecise) 30 feet'])],
]) {
  test(`4.6 ${mod} is applied (rules)`, () => {
    const { card, warnings } = one(adv5([mod]))
    assert.deepEqual(warnings, [])
    check(card)
    assert.equal(card.note, null)
    assert.ok(card.abilities.some((a) => a.name === mod))
    assertCardValid(card)
  })
}

test('4.6 Projectile Launcher is absent without the mod', () => {
  const { card } = one(adv5([]))
  assert.equal(card.attacks.length, 2)
})

test('4.6 Accelerated Mobility with Climbing Limbs: climb is half the new land Speed, to a multiple of 5', () => {
  const { card } = one(adv5(['Accelerated Mobility', 'Climbing Limbs']))
  assert.deepEqual(card.speeds, [{ type: 'land', feet: 40 }, { type: 'climb', feet: 20 }])
})

for (const mod of ['Antimagic Construction', 'Resistant Coating', 'Turret Configuration', 'Wall Configuration', 'Advanced Weaponry', 'Runic Keystone', 'Wonder Gears']) {
  test(`4.6 ${mod} is text only: listed, no number change, situational note, no warning (rules)`, () => {
    const { card, warnings } = one(adv5([mod]))
    assert.deepEqual(warnings, [])
    assert.equal(card.note, NOTE_SITUATIONAL)
    assert.ok(card.abilities.some((a) => a.name === mod))
    assert.deepEqual(summary(card), { hp: 55, ac: 21, fort: 12, ref: 13, will: 11, per: 11 })
    assert.deepEqual(card.speeds, [{ type: 'land', feet: 25 }])
  })
}

test('construct_mod_unknown: an unknown modification is text plus one warning (rules, synthetic Frobnicator)', () => {
  const { card, warnings } = one(adv5(['Frobnicator']))
  assert.deepEqual(warnings.map((w) => w.code), ['construct_mod_unknown'])
  assert.match(warnings[0].path, /^pets\[0\]/)
  assert.ok(card.abilities.some((a) => a.name === 'Frobnicator'))
  assert.equal(card.note, NOTE_SITUATIONAL)
  assert.deepEqual(summary(card), { hp: 55, ac: 21, fort: 12, ref: 13, will: 11, per: 11 })
})

test('placeholder modification selections are skipped silently', () => {
  const { card, warnings } = one(adv5(['Not Selected', '', 'None selected']))
  assert.deepEqual(warnings, [])
  assert.equal(card.note, null)
})

function paragonBuild(featName, extra = {}) {
  return syntheticBuild({
    class: 'Inventor',
    level: 14,
    specials: ['Construct Innovation'],
    feats: [feat('Advanced Construct Companion'), feat('Incredible Construct Companion'), feat(featName)],
    ...extra,
  })
}

for (const featName of ['Paragon Companion', 'Paragon Construct Companion']) {
  test(`4.6 Paragon (${featName}), level 14: HP 178, AC 35, Fort 26, Strike +25 and 3d8+11 (rules)`, () => {
    const { card } = one(paragonBuild(featName))
    assert.equal(v(card.hp), 178)
    assert.equal(v(card.ac), 35)
    assert.equal(v(card.saves.fortitude), 26)
    assert.equal(v(strike(card, 'Fist').bonus), 25)
    assert.equal(strike(card, 'Fist').damage, '3d8+11 bludgeoning')
    assert.deepEqual(card.abilityMods.map((m) => m.mod), [7, 7, 6, -4, 5, 0])
    assertCardValid(card)
  })
}

test('4.6 Paragon alone (without the Advanced and Incredible feats) still gives the full cumulative advancement', () => {
  const { card } = one(paragonBuild('Paragon Companion', { feats: [feat('Paragon Companion')] }))
  assert.equal(v(card.hp), 178)
})

test('4.6 Paragon names of the other routes: Paragon Reanimated Companion and A Miracle of Science!', () => {
  const rean = one(syntheticBuild({ level: 14, feats: [feat('Clockwork Reanimator Dedication'), feat('Paragon Reanimated Companion')] })).card
  const surg = one(syntheticBuild({ level: 14, feats: [feat('Lightning Surgeon Dedication'), feat('Rise, My Creature!'), feat('A Miracle of Science!')] })).card
  assert.equal(v(rean.hp), 178)
  assert.equal(v(surg.hp), 178)
})

test('4.6 Incredible Reanimated Companion gives the incredible numbers', () => {
  const { card } = one(syntheticBuild({ level: 8, feats: [feat('Clockwork Reanimator Dedication'), feat('Incredible Reanimated Companion')] }))
  assert.equal(strike(card, 'Fist').damage, '2d8+8 bludgeoning', 'Str 3 +1 +2 = 6, plus 2 extra (golden 4.3 arithmetic)')
})

// ---- 4.7 two routes ---------------------------------------------------------------------------

test('4.7 two routes: one card each, keys #1 and #2, each applies only its own advancement (synthetic)', () => {
  const { cards, warnings } = buildConstructCards(
    syntheticBuild({
      level: 8,
      feats: [feat('Clockwork Reanimator Dedication'), feat('Advanced Reanimated Companion'), feat('Lightning Surgeon Dedication'), feat('Rise, My Creature!')],
    }),
  )
  assert.deepEqual(warnings, [])
  assert.deepEqual(cards.map((c) => [c.key, c.subtitle]), [
    ['pets:construct-companion#1', 'Clockwork Reanimator'],
    ['pets:construct-companion#2', 'Lightning Surgeon'],
  ])
  assert.equal(v(cards[0].hp), 82)
  assert.equal(v(cards[1].hp), 10 + 48 + 16)
  assert.equal(cards[1].size, 'Small or Medium')
})

test('4.7 inventorMods and Offensive Boost go to the Inventor card only; order is Inventor, Reanimator, Surgeon', () => {
  const b = loadBuild('inventor-construct-modifications')
  const build = { ...b, feats: [...b.feats, feat('Clockwork Reanimator Dedication'), feat('Lightning Surgeon Dedication'), feat('Rise, My Creature!')] }
  const { cards, warnings } = buildConstructCards(build, { startIndex: 3 })
  assert.deepEqual(warnings, [])
  assert.deepEqual(cards.map((c) => c.subtitle), ['Inventor', 'Clockwork Reanimator', 'Lightning Surgeon'])
  assert.deepEqual(cards.map((c) => c.key), ['pets:construct-companion#1', 'pets:construct-companion#2', 'pets:construct-companion#3'])
  assert.match(strike(cards[0], 'Fist').damage, /plus 1d6 electricity/)
  for (const c of cards.slice(1)) {
    assert.doesNotMatch(strike(c, 'Fist').damage, /plus/)
    assert.equal(v(c.hp), 10 + 90 + 30, 'prototype at level 15, not advanced by the Inventor feats')
    assert.equal(c.note, null)
    assert.ok(!c.abilities.some((a) => a.name === 'Durable Construction'))
  }
})

// ---- detection, abilities, rows -------------------------------------------------------------

test('detection: Construct Innovation special, or Prototype Companion feat, gives the Inventor card', () => {
  assert.equal(one(syntheticBuild({ specials: ['Construct Innovation'] })).card.subtitle, 'Inventor')
  assert.equal(one(syntheticBuild({ feats: [feat('Prototype Companion')] })).card.subtitle, 'Inventor')
})

test('detection: no construct route gives no card and no warning', () => {
  assert.deepEqual(buildConstructCards(syntheticBuild({ feats: [feat('Clockwork Reanimator')] })), { cards: [], warnings: [] })
  assert.deepEqual(buildConstructCards(loadBuild('dwarf-fighter-toughness')), { cards: [], warnings: [] })
})

test('Offensive Boost: each of the seven remastered boosts adds 1d6 of its type', () => {
  const types = { 'Chill (Cold)': 'cold', 'Ignition (Fire)': 'fire', 'Jolt (Electricity)': 'electricity', 'Momentum (Bludgeoning)': 'bludgeoning', 'Saws (Slashing)': 'slashing', 'Spike (Piercing)': 'piercing', 'Vitriol (Acid)': 'acid' }
  for (const [special, type] of Object.entries(types)) {
    const { card } = one(syntheticBuild({ specials: ['Construct Innovation', special] }))
    assert.equal(strike(card, 'Fist').damage, `1d8+3 bludgeoning plus 1d6 ${type}`, special)
  }
})

test('abilities use the supplied resolver hit and the shared keyer', () => {
  const seen = []
  const { card } = one(loadBuild('inventor-advanced-construct'), {
    hit: (name) => {
      seen.push(name)
      return null
    },
    keyer: (section, name) => `${section}:${name}#7`,
  })
  assert.ok(seen.includes('Projectile Launcher'))
  const pl = card.abilities.find((a) => a.name === 'Projectile Launcher')
  assert.equal(pl.key, 'petAbilities:Projectile Launcher#7')
  assert.equal(pl.rules, null)
  assert.match(pl.aonUrl, /aonprd/)
  assert.equal(strike(card, 'Fist').key, 'petAttacks:Fist#7')
})

test('no warning fires on a clean export', () => {
  for (const name of ['inventor-construct-test', 'cy-an-copperbottom', 'inventor-advanced-construct', 'inventor-construct-modifications', 'clockwork-reanimator-construct', 'lightning-surgeon-construct']) {
    assert.deepEqual(buildConstructCards(loadBuild(name)).warnings, [], name)
  }
})

// ---- sweep: levels 1-20, every tier -----------------------------------------------------------

test('sweep: the construct at levels 1-20 per tier: schema-valid, sum invariant, integers, never lower at a higher level', () => {
  for (const tierFeats of [[], ['Advanced Construct Companion'], ['Advanced Construct Companion', 'Incredible Construct Companion'], ['Advanced Construct Companion', 'Incredible Construct Companion', 'Paragon Companion']]) {
    let prev = null
    for (let level = 1; level <= 20; level++) {
      const { card, warnings } = one(syntheticBuild({ level, specials: ['Construct Innovation'], feats: tierFeats.map((n) => feat(n)) }))
      assert.deepEqual(warnings, [])
      assertCardValid(card)
      const nums = [v(card.hp), v(card.ac), v(card.perception), ...Object.values(card.saves).map(v), ...card.attacks.map((a) => v(a.bonus))]
      for (const n of nums) assert.ok(Number.isInteger(n), `level ${level} integer`)
      if (prev) nums.forEach((n, i) => assert.ok(n >= prev[i], `tier ${tierFeats.length} level ${level} number ${i} never lower`))
      prev = nums
    }
  }
})

test('construct.json is the only row and the card credit is its source', () => {
  const rows = require('../data/pets/construct.json').rows
  assert.equal(rows.length, 1)
  const { card } = one(syntheticBuild({ specials: ['Construct Innovation'] }))
  assert.deepEqual(card.credit, { source: rows[0].title, license: rows[0].license })
})
