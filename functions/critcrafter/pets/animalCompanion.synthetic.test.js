'use strict'

/**
 * Synthetic animal companion cases (#615): pet-goldens.md section 1.4 (all `rules`), the feat table,
 * row flags and the minimal cards. Each test names the entry whose Value column it quotes.
 */

const test = require('node:test')
const assert = require('node:assert/strict')
const { buildAnimalCompanionCards } = require('./animalCompanion')
const { syntheticBuild } = require('../test/builds')
const { val, speeds, skill, strike, assertGolden } = require('./goldenHelpers')

const pet = (animal, over = {}) => ({
  type: 'Animal Companion', name: animal, equipment: [], animal, mature: true, incredible: false,
  incredibleType: 'Nimble', specializations: [], armor: 'Unarmored', ...over,
})
const incredible = (animal, type, specializations = [], over = {}) => pet(animal, { incredible: true, incredibleType: type, specializations, ...over })
const cards = (level, pets, feats = [], opts) => buildAnimalCompanionCards(syntheticBuild({ level, pets, feats: feats.map((f) => [f, null, 'Class Feat', 1]) }), opts)
const one = (level, p, feats, opts) => cards(level, [p], feats, opts).cards[0]
const abilityNames = (c) => c.abilities.map((a) => a.name)

test('1.4 Racer forms: Speed status bonus and legendary Fortitude', () => {
  // Crocodile, Mature, Racer (Swimming), level 8: land 20, swim 35 (deviates: Pathbuilder swim 25)
  let c = one(8, pet('Crocodile', { specializations: ['Racer (Swimming)'] }))
  assert.deepEqual(speeds(c), { land: 20, swim: 35 })
  assert.equal(val(c.saves.fortitude), 20)
  // Bird, Mature, Racer (Flying), level 8: land 10, fly 70 (deviates: Pathbuilder fly 60)
  c = one(8, pet('Bird', { specializations: ['Racer (Flying)'] }))
  assert.deepEqual(speeds(c), { land: 10, fly: 70 })
  assert.equal(val(c.saves.fortitude), 19)
  // Wolf, Mature, Racer (plain), level 8: land 50
  c = one(8, pet('Wolf', { specializations: ['Racer'] }))
  assert.deepEqual(speeds(c), { land: 50 })
  assert.equal(val(c.saves.fortitude), 20)
  // Wolf, Mature, Racer (Swimming), level 8 (no swim Speed): land 40
  c = one(8, pet('Wolf', { specializations: ['Racer (Swimming)'] }))
  assert.deepEqual(speeds(c), { land: 40 })
  assert.equal(val(c.saves.fortitude), 20)
})

const genie = (type, spec) => incredible('Wolf', `Genie-Touched (${type})`, [spec])

test('1.4 Genie-only specializations: Deep Diver on a Marid-Touched Wolf', () => {
  const c = one(16, genie('Marid', 'Deep Diver'))
  assertGolden(c, {
    hp: 182, ac: 34,
    strikes: { jaws: [26, '3d8+10 piercing'] }, skills: { Athletics: 26, Acrobatics: 24 }, speeds: { land: 40, swim: 30 },
  })
  assert.equal(val(c.saves.reflex), 28)
})

test('1.4 Genie-only specializations: Steadfast Strider on a Shaitan-Touched Wolf', () => {
  const c = one(16, genie('Shaitan', 'Steadfast Strider'))
  assertGolden(c, {
    hp: 166, ac: 34, strikes: { jaws: [26, '3d8+11 piercing'] }, skills: { Athletics: 25, Acrobatics: 24 }, speeds: { land: 40 },
  })
  assert.equal(val(c.saves.reflex), 28)
})

test('1.4 Genie-only specializations: Wildfire Scorcher on an Efreeti-Touched Wolf', () => {
  const c = one(16, genie('Efreeti', 'Wildfire Scorcher'))
  assertGolden(c, {
    hp: 166, ac: 37, strikes: { jaws: [27, '3d8+4 piercing plus 6 fire'] }, skills: { Athletics: 22, Acrobatics: 27 }, speeds: { land: 40 },
  })
  assert.equal(val(c.saves.reflex), 31)
})

test('1.4 Genie-only specializations: Wind Chaser - Land on a Djinni-Touched Wolf', () => {
  const c = one(16, genie('Djinni', 'Wind Chaser - Land'))
  assertGolden(c, {
    hp: 166, ac: 37, strikes: { jaws: [27, '3d8+10 piercing'] }, skills: { Athletics: 22, Acrobatics: 29 }, speeds: { land: 60 },
  })
  assert.equal(val(c.saves.reflex), 31)
})

test('1.4 Auspice, Peerless Mascot, Shade, Spirit-blessed', () => {
  // Auspice on a Mature Horse, level 16
  let c = one(16, pet('Horse', { specializations: ['Auspice'] }))
  assert.equal(val(c.hp), 172)
  assert.equal(val(c.ac), 32)
  assert.equal(val(c.perception), 25)
  assert.deepEqual(speeds(c), { land: 40, fly: 40 })
  assert.equal(skill(c, 'Religion'), 23)
  assert.ok(abilityNames(c).includes('Auspice'))
  // Peerless Mascot on a Mature Wolf, level 16: an extra Warfare Lore row
  c = one(16, pet('Wolf', { specializations: ['Peerless Mascot'] }))
  assert.equal(val(c.hp), 170)
  assert.equal(val(c.ac), 33)
  assert.equal(val(c.perception), 25)
  assert.deepEqual(speeds(c), { land: 40, climb: 40, swim: 40 })
  assert.equal(skill(c, 'Warfare Lore'), 20)
  // Shade on a Nimble Wolf, level 12: unarmored master
  c = one(12, incredible('Wolf', 'Nimble', ['Shade']))
  assert.equal(val(c.hp), 126)
  assert.equal(val(c.ac), 35)
  assert.equal(val(c.perception), 21)
  assert.deepEqual(speeds(c), { land: 40 })
  // Spirit-blessed on a Mature Wolf, level 16: only the Specialized one-time bonuses
  c = one(16, pet('Wolf', { specializations: ['Spirit-blessed'] }))
  assert.equal(val(c.hp), 150)
  assert.equal(val(c.ac), 33)
  assert.equal(val(c.perception), 24)
  assert.deepEqual(speeds(c), { land: 40 })
  assert.ok(abilityNames(c).includes('Spirit-blessed'))
})

test('1.4 feats that change companion numbers (one companion)', () => {
  // Fell Rider (Young Horse 5): Intimidation +7
  assert.equal(skill(one(5, pet('Horse', { mature: false }), ['Fell Rider']), 'Intimidation'), 7)
  assert.equal(skill(one(5, pet('Horse', { mature: false })), 'Intimidation'), 0)
  // Chorus Companion (Young Horse 5): Performance +7; already trained (Animal Trainer): +9
  assert.equal(skill(one(5, pet('Horse', { mature: false }), ['Chorus Companion']), 'Performance'), 7)
  assert.equal(skill(one(5, pet('Wolf', { mature: false }), ['Animal Trainer Dedication', 'Chorus Companion']), 'Performance'), 9)
  // Stealthy Companion (Mature Wolf 14, Ambusher): Stealth +26, 24 without
  const ambusher = pet('Wolf', { specializations: ['Ambusher'] })
  assert.equal(skill(one(14, ambusher), 'Stealth'), 24)
  assert.equal(skill(one(14, ambusher, ['Stealthy Companion']), 'Stealth'), 26)
  // Nidalese Horselord Dedication and Chiardmar Steed (Horse): land 45; Racer's +10 status wins over Chiardmar's +5
  assert.deepEqual(speeds(one(6, pet('Horse'), ['Nidalese Horselord Dedication'])), { land: 45 })
  assert.deepEqual(speeds(one(6, pet('Horse'), ['Chiardmar Steed'])), { land: 45 })
  assert.deepEqual(speeds(one(6, pet('Horse', { specializations: ['Racer'] }), ['Chiardmar Steed'])), { land: 50 })
  // Beast Lord Dedication (Horse): Int -4 becomes +0
  assert.equal(one(6, pet('Horse'), ['Beast Lord Dedication']).abilityMods[3].mod, 0)
  // Billowing Wings (Bird 5 Young): gust +10, 1d4 + half Str
  const bird = one(5, pet('Bird', { mature: false }), ['Billowing Wings'])
  assert.equal(val(strike(bird, 'gust').bonus), 10)
  assert.equal(strike(bird, 'gust').damage, '1d4+1 bludgeoning')
  // Gigantic Megafauna Companion (Elephant): Huge
  assert.equal(one(6, pet('Elephant'), ['Gigantic Megafauna Companion']).size, 'Huge')
  assert.equal(one(6, pet('Elephant')).size, 'Large')
  // Animal Trainer Dedication (Young Wolf 5): Performance +7, Survival +1
  const trainer = one(5, pet('Wolf', { mature: false }), ['Animal Trainer Dedication'])
  assert.equal(skill(trainer, 'Performance'), 7)
  assert.equal(skill(trainer, 'Survival'), 1)
  // Mature Trained Companion (Mature Wolf 6): Performance +10, Survival +2 (not raised)
  const mtc = one(6, pet('Wolf'), ['Animal Trainer Dedication', 'Mature Trained Companion'])
  assert.equal(skill(mtc, 'Performance'), 10)
  assert.equal(skill(mtc, 'Survival'), 2)
  assert.equal(skill(mtc, 'Intimidation'), 8)
  assert.equal(skill(mtc, 'Stealth'), 12)
  // Celestial Mount / Fiendish Mount: max HP +40
  const base = val(one(20, pet('Horse')).hp)
  assert.equal(val(one(20, pet('Horse'), ['Celestial Mount']).hp), base + 40)
  // Demon-Hunting Companion, Rough Rider: text only, no number changes
  const plain = one(6, pet('Wolf'))
  const texted = one(6, pet('Wolf'), ['Demon-Hunting Companion', 'Rough Rider'])
  assert.equal(val(texted.hp), val(plain.hp))
  assert.ok(abilityNames(texted).includes('Demon-Hunting Companion'))
})

test('1.4 feat assignment with several companions: one identifiable fit applies, otherwise text and pet_feat_unassigned', () => {
  // One Horse among a Wolf and a Bear: Chiardmar Steed applies to the Horse only
  let r = cards(6, [pet('Wolf'), pet('Horse'), pet('Bear')], ['Chiardmar Steed'])
  assert.deepEqual(r.warnings, [])
  assert.deepEqual(r.cards.map((c) => speeds(c).land), [40, 45, 35])
  // No Horse (many-pets-oracle shape): text on every companion and one warning
  r = cards(7, [pet('Scorpion'), pet('Beetle'), pet('Riding Tarantula')], ['Chiardmar Steed'])
  assert.deepEqual(r.warnings.map((w) => w.code), ['pet_feat_unassigned'])
  assert.ok(r.cards.every((c) => abilityNames(c).includes('Chiardmar Steed')))
  assert.deepEqual(r.cards.map((c) => speeds(c).land), [30, 35, 30])
  // A feat any companion fits is ambiguous with two companions
  r = cards(6, [pet('Wolf'), pet('Bear')], ['Chorus Companion'])
  assert.deepEqual(r.warnings.map((w) => w.code), ['pet_feat_unassigned'])
  // Unlisted feats are ignored silently
  r = cards(6, [pet('Wolf'), pet('Bear')], ['Power Attack'])
  assert.deepEqual(r.warnings, [])
})

test('1.4 row flags and size: mindless, optional growth', () => {
  // Zombie 6, Mature, mindless
  const z = one(6, pet('Zombie'))
  assert.equal(val(z.hp), 76)
  assert.equal(val(z.ac), 19)
  assert.equal(val(z.perception), 11)
  assert.deepEqual([val(z.saves.fortitude), val(z.saves.reflex), val(z.saves.will)], [15, 11, 11])
  assert.equal(skill(z, 'Acrobatics'), 9)
  assert.equal(skill(z, 'Athletics'), 11)
  assert.deepEqual([skill(z, 'Intimidation'), skill(z, 'Stealth'), skill(z, 'Survival')], [0, 1, 1])
  assert.equal(z.size, 'Medium or Large')
  // Goblin Dog 3 Young (optionalGrowth): Medium; Mature at 6: Large or Medium
  assert.equal(one(3, pet('Goblin Dog', { mature: false })).size, 'Medium')
  assert.equal(one(6, pet('Goblin Dog')).size, 'Large or Medium')
})

test('1.4 minimal cards: unknown animals, unsupported advancement, unmatched barding', () => {
  const minimal = (c) => {
    assert.equal(c.hp, null)
    assert.equal(c.ac, null)
    assert.equal(c.perception, null)
    assert.deepEqual(c.saves, { fortitude: null, reflex: null, will: null })
    assert.deepEqual([c.skills, c.attacks, c.speeds, c.abilityMods], [[], [], [], []])
    assert.equal(c.note, 'numbers not available')
    assert.equal(c.credit, null)
  }
  // Unicorn, Cu Sith, Giant Dragonfly: gaps.json rows
  for (const animal of ['Unicorn', 'Cu Sith', 'Giant Dragonfly', 'Frobnicator']) {
    const r = cards(6, [pet(animal, { equipment: [['Saddle', 1]] })])
    assert.deepEqual(r.warnings.map((w) => w.code), ['pet_animal_unknown'], animal)
    assert.deepEqual(r.warnings.map((w) => w.path), ['pets[0]'])
    minimal(r.cards[0])
    assert.deepEqual(r.cards[0].equipment, [{ name: 'Saddle', qty: 1 }])
  }
  // Boarhound is an alias of Isgeri Boarhound and resolves
  const hound = cards(6, [pet('Boarhound')])
  assert.deepEqual(hound.warnings, [])
  assert.notEqual(hound.cards[0].hp, null)
  // Unrecognised specialization, incredible with blank or unrecognised type
  for (const p of [pet('Wolf', { specializations: ['Frobnicator'] }), incredible('Wolf', ''), incredible('Wolf', 'Unseen')]) {
    const r = cards(16, [p])
    assert.deepEqual(r.warnings.map((w) => w.code), ['pet_advancement_unsupported'])
    minimal(r.cards[0])
    assert.ok(r.cards[0].abilities.length > 0, 'the known animal keeps its ability cards')
  }
  // Unmatched barding: ac null, other numbers still shown
  const barded = cards(6, [pet('Horse', { armor: 'Barding, Magical Wondrous' })])
  assert.deepEqual(barded.warnings.map((w) => w.code), ['barding_unknown'])
  assert.equal(barded.cards[0].ac, null)
  assert.equal(val(barded.cards[0].hp), 62)
})

test('barding uses the corpus entry bonus and Dex cap when the lookup supplies them', () => {
  const lookup = (name) => (name === 'Light Barding' ? { acBonus: 2, dexCap: 1 } : null)
  const c = one(6, pet('Horse', { armor: 'Barding, Light (Large)' }), [], { barding: lookup })
  // 10 + Dex 3 capped at 1 + barding trained 2 + level 6 + item 2
  assert.equal(val(c.ac), 21)
  assert.ok(c.ac.breakdown.some((l) => l.label === 'Dexterity (capped at 1)' && l.amount === 1))
})
