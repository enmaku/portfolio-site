'use strict'
// Eidolon cards. Every literal cites an entry in docs/critcrafter/fixtures/pet-goldens.md (section 3).
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadBuild, syntheticBuild } = require('../test/builds')
const { assertValidSheet, assertSumInvariant, minimalSheet } = require('../test/schemaHelpers')
const { buildEidolonCards } = require('./eidolon')

const eidolons = require('../data/pets/eidolons.json')
const legacy = require('../data/pets/legacy-eidolons.json')

const one = (build, opts) => {
  const { cards, warnings } = buildEidolonCards(build, opts)
  assert.equal(cards.length, 1, 'one card')
  return { card: cards[0], warnings }
}
const at = (name, level) => ({ ...loadBuild(name), level })
const preset = (card, label) => card.presets.find((p) => p.label === label)
const v = (s) => s.value
const atk = (p) => Object.fromEntries(p.attacks.map((a) => [a.label, a.bonus.value]))

function assertCardValid(card) {
  const sheet = { ...minimalSheet(), pets: [card] }
  assertValidSheet(sheet)
  assertSumInvariant(sheet)
}

// ---- 3.1 summoner-eidolon-format-test, level 1, capture #509 ----------------------------------

test('3.1 Dragon eidolon level 1: card header, shared HP and no top-level AC or Reflex', () => {
  const { card, warnings } = one(loadBuild('summoner-eidolon-format-test'))
  assert.deepEqual(warnings, [])
  assert.equal(card.kind, 'eidolon')
  assert.equal(card.title, 'Eidolon')
  assert.equal(card.subtitle, 'Dragon')
  assert.equal(card.key, 'pets:eidolon#1')
  assert.equal(card.hp, null)
  assert.equal(card.sharedHp, true)
  assert.equal(card.ac, null)
  assert.equal(card.saves.reflex, null)
  assert.equal(card.repairOnly, false)
  assert.match(card.note, /base, before attribute boosts/)
  assert.deepEqual(card.credit, { source: 'Pathfinder Impossible Magic', license: 'ORC' })
  assertCardValid(card)
})

test('3.1 Dragon eidolon level 1: Fort 6, Will 5, Perception 3 (capture #509)', () => {
  const { card } = one(loadBuild('summoner-eidolon-format-test'))
  assert.equal(v(card.saves.fortitude), 6)
  assert.equal(v(card.saves.will), 5)
  assert.equal(v(card.perception), 3)
  assert.deepEqual(card.saves.fortitude.breakdown, [
    { label: 'Constitution', amount: 1, type: 'ability' },
    { label: 'Expert', amount: 4, type: 'proficiency' },
    { label: 'Level', amount: 1, type: 'level' },
  ])
})

test('3.1 Brazen (str-key) level 1: AC 17, Reflex 5, Strikes +7 (capture #509)', () => {
  const { card } = one(loadBuild('summoner-eidolon-format-test'))
  const brazen = preset(card, 'Brazen')
  assert.equal(v(brazen.ac), 17)
  assert.equal(v(brazen.reflex), 5)
  assert.deepEqual(atk(brazen), { Strikes: 7 })
  assert.deepEqual(brazen.abilityMods, [{ id: 'str', mod: 4 }, { id: 'dex', mod: 2 }])
  assert.deepEqual(brazen.ac.breakdown, [
    { label: 'Base', amount: 10, type: 'base' },
    { label: 'Dexterity (cap +3)', amount: 2, type: 'ability' },
    { label: 'Trained', amount: 2, type: 'proficiency' },
    { label: 'Level', amount: 1, type: 'level' },
    { label: 'Eidolon item bonus (Brazen)', amount: 2, type: 'item' },
  ])
})

test('3.1 Slinking (dex-key) level 1: AC 18, Reflex 7, Finesse +7, Other +5 (rules)', () => {
  const { card } = one(loadBuild('summoner-eidolon-format-test'))
  const slinking = preset(card, 'Slinking')
  assert.equal(v(slinking.ac), 18)
  assert.equal(v(slinking.reflex), 7)
  assert.deepEqual(atk(slinking), { 'Finesse Strikes': 7, 'Other Strikes': 5 })
  assert.deepEqual(card.presets.map((p) => p.label), ['Brazen', 'Slinking'])
})

test('3.2 the earlier build of the same eidolon gives the same card numbers', () => {
  const { card } = one(loadBuild('summoner-dragon-eidolon'))
  assert.equal(v(preset(card, 'Brazen').ac), 17)
  assert.equal(card.key, 'pets:eidolon#1')
})

// ---- 3.3 level 5 and 11, capture #526 ---------------------------------------------------------

test('3.3 Dragon eidolon level 5: Brazen AC 21, Fort 10, Ref 9, Will 9, Perception 9, +13 (capture #526)', () => {
  const { card } = one(loadBuild('summoner-eidolon-level5'))
  const b = preset(card, 'Brazen')
  assert.equal(v(b.ac), 21)
  assert.equal(v(card.saves.fortitude), 10)
  assert.equal(v(b.reflex), 9)
  assert.equal(v(card.saves.will), 9)
  assert.equal(v(card.perception), 9)
  assert.deepEqual(atk(b), { Strikes: 13 })
})

test('3.3 Dragon eidolon level 5: Slinking AC 22, Ref 11, +13 and +11 (rules)', () => {
  const { card } = one(loadBuild('summoner-eidolon-level5'))
  const s = preset(card, 'Slinking')
  assert.equal(v(s.ac), 22)
  assert.equal(v(s.reflex), 11)
  assert.deepEqual(atk(s), { 'Finesse Strikes': 13, 'Other Strikes': 11 })
})

test('3.3 level 11 variant, base before boosts: Brazen AC 29, Fort 18, Ref 17, Will 15, Perception 15, +19 (deviates: Pathbuilder 30/19/18/16/16)', () => {
  const { card } = one(at('summoner-eidolon-level5', 11))
  const b = preset(card, 'Brazen')
  assert.equal(v(b.ac), 29)
  assert.equal(v(card.saves.fortitude), 18)
  assert.equal(v(b.reflex), 17)
  assert.equal(v(card.saves.will), 15)
  assert.equal(v(card.perception), 15)
  assert.deepEqual(atk(b), { Strikes: 19 })
})

test('3.3 level 11 variant: Slinking AC 30, Ref 19, +19 and +17 (rules)', () => {
  const { card } = one(at('summoner-eidolon-level5', 11))
  const s = preset(card, 'Slinking')
  assert.equal(v(s.ac), 30)
  assert.equal(v(s.reflex), 19)
  assert.deepEqual(atk(s), { 'Finesse Strikes': 19, 'Other Strikes': 17 })
})

// ---- 3.4 and 3.5 legacy -----------------------------------------------------------------------

test('3.4 legacy Dragon (yggostrus): subtitle, presets, Marauding AC 17 and Fort 8, Cunning AC 18 (rules)', () => {
  const { card, warnings } = one(loadBuild('yggostrus'))
  assert.deepEqual(warnings, [])
  assert.equal(card.subtitle, 'Dragon (legacy)')
  assert.equal(card.key, 'pets:eidolon#1')
  assert.deepEqual(card.presets.map((p) => p.label), ['Marauding Dragon', 'Cunning Dragon'])
  const m = preset(card, 'Marauding Dragon')
  assert.equal(v(m.ac), 17)
  assert.equal(v(m.reflex), 5)
  assert.deepEqual(atk(m), { Strikes: 7 })
  assert.equal(v(card.saves.fortitude), 8)
  assert.equal(v(card.saves.will), 5)
  assert.equal(v(card.perception), 3)
  assert.deepEqual(card.credit, { source: 'Pathfinder Secrets of Magic', license: 'OGL' })
  const c = preset(card, 'Cunning Dragon')
  assert.equal(v(c.ac), 18)
  assert.equal(v(c.reflex), 7)
  assert.deepEqual(atk(c), { 'Finesse Strikes': 7, 'Other Strikes': 4 })
  assertCardValid(card)
})

test('3.4 the second preset differs in Con, so the note names its Fortitude (Cunning Dragon Fort +6, rules)', () => {
  const { card } = one(loadBuild('yggostrus'))
  assert.match(card.note, /Cunning Dragon/)
  assert.match(card.note, /Fortitude \+6/)
})

test('3.5 legacy Beast (anya) level 2: Brutal Beast AC 18, Fort 9, Will 7, Perception 5; Fleet Beast AC 19 (rules)', () => {
  const { card } = one(loadBuild('anya'))
  assert.equal(card.subtitle, 'Beast (legacy)')
  const brutal = preset(card, 'Brutal Beast')
  assert.equal(v(brutal.ac), 18)
  assert.equal(v(brutal.reflex), 6)
  assert.deepEqual(atk(brutal), { Strikes: 8 })
  assert.equal(v(card.saves.fortitude), 9)
  assert.equal(v(card.saves.will), 7)
  assert.equal(v(card.perception), 5)
  const fleet = preset(card, 'Fleet Beast')
  assert.equal(v(fleet.ac), 19)
  assert.equal(v(fleet.reflex), 8)
  assert.deepEqual(atk(fleet), { 'Finesse Strikes': 8, 'Other Strikes': 6 })
})

// ---- 3.6 dedication ---------------------------------------------------------------------------

test('3.6 Summoner Dedication level 6 (Expert Combat Eidolon): Brazen AC 22, Fort 13, Will 11, Perception 11, +14 (rules)', () => {
  const { card, warnings } = one(loadBuild('summoner-dedication-eidolon'))
  assert.deepEqual(warnings, [])
  assert.equal(card.subtitle, 'Beast')
  const b = preset(card, 'Brazen')
  assert.equal(v(b.ac), 22)
  assert.equal(v(b.reflex), 12)
  assert.deepEqual(atk(b), { Strikes: 14 })
  assert.equal(v(card.saves.fortitude), 13)
  assert.equal(v(card.saves.will), 11)
  assert.equal(v(card.perception), 11)
  const s = preset(card, 'Slinking')
  assert.equal(v(s.ac), 23)
  assert.equal(v(s.reflex), 14)
  assert.deepEqual(atk(s), { 'Finesse Strikes': 14, 'Other Strikes': 12 })
  assertCardValid(card)
})

test('3.6 Dedication level 4 variant: key attribute +3, Brazen AC 20, +11; Slinking AC 20, Ref 11, +11 and +10 (rules)', () => {
  const { card } = one(at('summoner-dedication-eidolon', 4))
  const b = preset(card, 'Brazen')
  assert.deepEqual(b.abilityMods, [{ id: 'str', mod: 3 }, { id: 'dex', mod: 2 }])
  assert.equal(v(b.ac), 20)
  assert.equal(v(b.reflex), 10)
  assert.deepEqual(atk(b), { Strikes: 11 })
  assert.equal(v(card.saves.fortitude), 11)
  assert.equal(v(card.saves.will), 9)
  assert.equal(v(card.perception), 9)
  const s = preset(card, 'Slinking')
  assert.deepEqual(s.abilityMods, [{ id: 'str', mod: 2 }, { id: 'dex', mod: 3 }])
  assert.equal(v(s.ac), 20)
  assert.equal(v(s.reflex), 11)
  assert.deepEqual(atk(s), { 'Finesse Strikes': 11, 'Other Strikes': 10 })
})

test('Dedication without Expert Combat Eidolon is trained unarmed (Strikes +4+... = 4 + 2 + 6 = 12 at level 6)', () => {
  const b = loadBuild('summoner-dedication-eidolon')
  const build = { ...b, feats: b.feats.filter((f) => f[0] !== 'Expert Combat Eidolon') }
  const { card } = one(build)
  assert.deepEqual(atk(preset(card, 'Brazen')), { Strikes: 12 })
})

// ---- 3.7 gear ---------------------------------------------------------------------------------

function gearBuild() {
  return {
    ...loadBuild('summoner-eidolon-level5'),
    armor: [{ name: 'Studded Leather', qty: 1, prof: 'light', pot: 1, res: 'resilient', worn: true }],
    weapons: [{ name: 'Handwraps of Mighty Blows', qty: 1, prof: 'unarmed', pot: 1, die: 'd4', runes: [] }],
    mods: { Perception: { 'Item Bonus': 1 } },
  }
}

test('3.7 gear: AC 22 (armor potency), Fort 11 (resilient), Perception 10 (item bonus), Strikes +14 (handwraps), level 5 Dragon (rules)', () => {
  const { card } = one(gearBuild())
  const b = preset(card, 'Brazen')
  assert.equal(v(b.ac), 22)
  assert.ok(b.ac.breakdown.some((l) => l.label === 'Armor potency rune' && l.amount === 1))
  assert.equal(v(card.saves.fortitude), 11)
  assert.ok(card.saves.fortitude.breakdown.some((l) => l.label === 'Resilient rune' && l.amount === 1))
  assert.equal(v(card.perception), 10)
  assert.ok(card.perception.breakdown.some((l) => l.label === 'Item bonus' && l.amount === 1))
  assert.deepEqual(atk(b), { Strikes: 14 })
  assertCardValid(card)
})

test('gear: under automatic bonus progression the Perception potency bonus is the item bonus; stale potency is not', () => {
  const perception = (mods) => one({ ...gearBuild(), mods }).card.perception
  const abp = perception({ Perception: { 'Potency Bonus': 1 } })
  assert.equal(v(abp), 10)
  assert.ok(abp.breakdown.some((l) => l.label === 'Automatic Bonus Progression' && l.amount === 1))
  const off = perception({ Fortitude: { 'Potency Bonus': 1 } })
  assert.equal(v(off), 9)
})

test('gear: greater resilient is +2 on every save, and Reflex is in the preset', () => {
  const build = gearBuild()
  build.armor[0].res = 'greaterResilient'
  const { card } = one(build)
  assert.equal(v(card.saves.fortitude), 12)
  assert.equal(v(preset(card, 'Brazen').reflex), 11)
})

test('gear: no gear lines when the export shows none', () => {
  const { card } = one(loadBuild('anya'))
  const all = [card.perception, card.saves.fortitude, ...card.presets.flatMap((p) => [p.ac, p.reflex, ...p.attacks.map((a) => a.bonus)])]
  for (const s of all) assert.ok(!s.breakdown.some((l) => /rune|^Item bonus$|Handwraps/.test(l.label)), JSON.stringify(s))
})

// ---- 3.8 dex-key lines are covered above; evolution feats ------------------------------------

test('3.8 only a Dex-key preset prints Finesse Strikes and Other Strikes', () => {
  const { card } = one(loadBuild('summoner-eidolon-format-test'))
  assert.equal(preset(card, 'Brazen').attacks.length, 1)
  assert.equal(preset(card, 'Slinking').attacks.length, 2)
})

const withFeats = (names, extra = {}) => {
  const b = loadBuild('summoner-eidolon-level5')
  return {
    ...b,
    ...extra,
    feats: [...b.feats, ...names.map((n) => [n, null, 'Summoner Evolution Feat', 1, 'Evolution Feat 1', 'standardChoice', null])],
  }
}

test('evolution feats: Alacritous Action +10 land Speed, Amphibious Form swim 25, Burrowing Form burrow 15, Airborne Form fly = Speed', () => {
  const { card } = one(withFeats(['Alacritous Action', 'Amphibious Form', 'Burrowing Form', 'Airborne Form']))
  assert.deepEqual(card.speeds, [
    { type: 'land', feet: 35 },
    { type: 'fly', feet: 35 },
    { type: 'swim', feet: 25 },
    { type: 'burrow', feet: 15 },
  ])
})

test('evolution feats: Hulking Size makes it Large, Towering Size Huge; the base is the row size range', () => {
  assert.equal(one(loadBuild('summoner-eidolon-level5')).card.size, 'Medium')
  assert.equal(one(withFeats(['Hulking Size'])).card.size, 'Large')
  assert.equal(one(withFeats(['Hulking Size', 'Towering Size'])).card.size, 'Huge')
  assert.equal(one(loadBuild('anya')).card.size, 'Medium')
  assert.equal(one(loadBuild('summoner-dedication-eidolon')).card.size, 'Medium')
})

test('evolution feats: senses from the row, Expanded Senses and Vibration Sense add theirs', () => {
  assert.deepEqual(one(loadBuild('summoner-eidolon-level5')).card.senses, ['darkvision'])
  const { card } = one(withFeats(['Expanded Senses', 'Vibration Sense']))
  assert.deepEqual(card.senses, ['darkvision', 'low-light vision', 'scent (imprecise) 30 feet', 'tremorsense (imprecise) 30 feet'])
})

test('evolution feats: Ever-Vigilant Senses is +2 circumstance Perception', () => {
  const { card } = one(withFeats(['Ever-Vigilant Senses']))
  assert.equal(v(card.perception), 11)
  assert.deepEqual(card.perception.breakdown.find((l) => l.label === 'Ever-Vigilant Senses'), { label: 'Ever-Vigilant Senses', amount: 2, type: 'circumstance' })
})

test('evolution feats: applied and text-only feats both list as abilities tagged evolution, Glider Form text only', () => {
  const { card } = one(withFeats(['Alacritous Action']))
  const names = card.abilities.map((a) => a.name)
  assert.deepEqual(names, ['Glider Form', 'Alacritous Action'])
  for (const a of card.abilities) assert.equal(a.tag, 'evolution')
  assert.equal(card.speeds[0].feet, 35, 'Glider Form changes no number')
  assert.match(card.abilities[0].key, /^petAbilities:glider-form#\d+$/)
})

test('abilities use the supplied resolver hit and keyer', () => {
  const hits = []
  const keys = []
  const { card } = one(loadBuild('summoner-eidolon-level5'), {
    hit: (name) => {
      hits.push(name)
      return { entry: { data: { name, description: '<p>x</p>', title: 'T', license: 'ORC', remaster: true, traits: ['summoner'], level: 1 } } }
    },
    keyer: (section, name) => {
      keys.push(`${section}:${name}`)
      return `${section}:${name}#9`
    },
  })
  assert.deepEqual(hits, ['Glider Form'])
  assert.equal(card.abilities[0].rules.html, '<p>x</p>')
  assert.equal(card.abilities[0].key, 'petAbilities:Glider Form#9')
  assert.deepEqual(keys, ['petAbilities:Glider Form'])
})

// ---- 3.9 unsupported and unrecognised --------------------------------------------------------

for (const type of ['Elemental', 'Swarm']) {
  test(`3.9 ${type} eidolon: a card with no numbers and eidolon_type_unsupported (rules)`, () => {
    const { card, warnings } = one(syntheticBuild({ class: 'Summoner', specials: [`${type} Eidolon`, 'Manifest Eidolon'] }))
    assert.deepEqual(warnings.map((w) => w.code), ['eidolon_type_unsupported'])
    assert.equal(card.title, 'Eidolon')
    assert.equal(card.subtitle, type)
    assert.equal(card.hp, null)
    assert.equal(card.sharedHp, true)
    assert.equal(card.ac, null)
    assert.equal(card.perception, null)
    assert.deepEqual(card.saves, { fortitude: null, reflex: null, will: null })
    assert.deepEqual([card.abilityMods, card.speeds, card.presets, card.attacks, card.skills], [[], [], [], [], []])
    assert.equal(card.size, null)
    assert.equal(card.credit, null)
    assert.match(card.note, /numbers not available/)
    assertCardValid(card)
  })
}

test('3.9 Frobnicator Eidolon names no table type: no card and eidolon_unrecognized (rules)', () => {
  const { cards, warnings } = buildEidolonCards(syntheticBuild({ class: 'Summoner', specials: ['Frobnicator Eidolon'] }))
  assert.deepEqual(cards, [])
  assert.deepEqual(warnings.map((w) => w.code), ['eidolon_unrecognized'])
})

test('Manifest Eidolon is excluded, duplicates collapse, a variant suffix is ignored, no eidolon means no card', () => {
  assert.deepEqual(buildEidolonCards(syntheticBuild({ specials: ['Manifest Eidolon'] })), { cards: [], warnings: [] })
  assert.deepEqual(buildEidolonCards(loadBuild('dwarf-fighter-toughness')), { cards: [], warnings: [] })
  const dupes = buildEidolonCards(syntheticBuild({ class: 'Summoner', specials: ['Dragon Eidolon', 'Dragon Eidolon (Imperial)'] }))
  assert.equal(dupes.cards.length, 1)
  assert.equal(dupes.cards[0].subtitle, 'Dragon')
})

test('two distinct eidolon types give two cards keyed #1 and #2 from startIndex', () => {
  const { cards } = buildEidolonCards(syntheticBuild({ class: 'Summoner', level: 3, specials: ['Dragon Eidolon', 'Beast Eidolon'] }))
  assert.deepEqual(cards.map((c) => c.key), ['pets:eidolon#1', 'pets:eidolon#2'])
})

test('a legacy signal on a type with no legacy row falls back to the remaster row', () => {
  const { card } = one(syntheticBuild({ class: 'Summoner', specials: ['Swarm Eidolon', 'Evolution Feat'] }))
  assert.equal(card.subtitle, 'Swarm')
})

test('legacy signals: each of the five marks an eidolon legacy', () => {
  for (const sig of ['Evolution Feat', 'Unlimited Signature Spells', 'Breath Weapon', 'Spirit Touch', 'Negative Essence']) {
    const { card } = one(syntheticBuild({ class: 'Summoner', specials: ['Beast Eidolon', sig] }))
    assert.equal(card.subtitle, 'Beast (legacy)', sig)
  }
})

test('dual class Summoner uses the class schedule', () => {
  const { card } = one(syntheticBuild({ class: 'Fighter', dualClass: 'Summoner', specials: ['Dragon Eidolon'] }))
  assert.equal(v(card.saves.fortitude), 6, 'expert Fort at level 1: Con +1 (Dragon), expert 4, level 1 (golden 3.1)')
})

test('no warning fires on a clean export', () => {
  for (const name of ['summoner-eidolon-format-test', 'summoner-dragon-eidolon', 'summoner-eidolon-level5', 'yggostrus', 'anya', 'summoner-dedication-eidolon']) {
    assert.deepEqual(buildEidolonCards(loadBuild(name)).warnings, [], name)
  }
})

// ---- table sweep: every eidolon row, both presets, levels 1-20 --------------------------------

const rows = [
  ...eidolons.rows.map((r) => ({ r, legacy: false })),
  ...legacy.rows.map((r) => ({ r, legacy: true })),
]
const UNSUPPORTED = new Set(['Elemental Eidolon', 'Swarm Eidolon'])

function numbers(card) {
  const out = [card.perception.value, card.saves.fortitude.value, card.saves.will.value]
  for (const p of card.presets) out.push(p.ac.value, p.reflex.value, ...p.attacks.map((a) => a.bonus.value))
  return out
}

for (const { r, legacy: isLegacy } of rows) {
  if (UNSUPPORTED.has(r.name) && !isLegacy) continue
  test(`sweep: ${isLegacy ? 'legacy ' : ''}${r.name} at levels 1-20 for the Summoner class and a Dedication`, () => {
    for (const mode of ['summoner', 'dedication']) {
      if (isLegacy && mode === 'dedication') continue
      let prev = null
      for (let level = 1; level <= 20; level++) {
        const build = syntheticBuild({
          class: mode === 'summoner' ? 'Summoner' : 'Fighter',
          level,
          specials: [r.name, ...(isLegacy ? ['Evolution Feat'] : [])],
          feats: mode === 'dedication' ? [['Summoner Dedication', null, 'Class Feat', 2]] : [],
          proficiencies: { ...syntheticBuild().proficiencies, perception: 2, fortitude: 2, reflex: 2, will: 2 },
        })
        const { cards, warnings } = buildEidolonCards(build)
        const label = `${r.name} ${mode} level ${level}`
        if (UNSUPPORTED.has(r.name)) {
          assert.equal(cards[0].perception, null)
          continue
        }
        assert.equal(cards.length, 1, label)
        assert.deepEqual(warnings, [], label)
        const card = cards[0]
        assertCardValid(card)
        assert.equal(card.presets.length, 2, label)
        const nums = numbers(card)
        for (const n of nums) assert.ok(Number.isInteger(n), `${label} integer`)
        if (prev) nums.forEach((n, i) => assert.ok(n >= prev[i], `${label} number ${i} never lower (${n} < ${prev[i]})`))
        prev = nums
      }
    }
  })
}
