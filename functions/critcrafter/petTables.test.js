'use strict'

/**
 * Pet base tables (functions/critcrafter/data/pets/*.json), written by
 * scripts/critcrafter-pets-extract.mjs from pinned upstream sources. The seam is the committed JSON:
 * structure and licence, the licence-tag review table, the gap rows, a drift check against the
 * cross-check snapshot (Pf2eTools rows and Foundry's own eidolon text) and the Pathbuilder
 * Pets-screen ground truth (issues #509 and #510, many-pets-oracle.json).
 */

const test = require('node:test')
const assert = require('node:assert/strict')

const load = (name) => require(`./data/pets/${name}.json`)
const animals = load('animal-companions')
const eidolons = load('eidolons')
const legacy = load('legacy-eidolons')
const construct = load('construct')
const review = load('licence-review')
const gaps = load('gaps')
const crosscheck = load('crosscheck')

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']
const allRows = [
  ...animals.rows.map((r) => ['animalCompanion', r]),
  ...eidolons.rows.map((r) => ['eidolon', r]),
  ...legacy.rows.map((r) => ['legacyEidolon', r]),
  ...construct.rows.map((r) => ['construct', r]),
]
const animal = (name) => animals.rows.find((r) => r.name === name)
const eidolon = (name) => eidolons.rows.find((r) => r.name === name)

const isInt = (n) => Number.isInteger(n)

test('every table is pinned to full commit SHAs, the same ones in every file', () => {
  const pins = animals.meta.pins
  for (const k of ['module', 'foundry', 'pf2eTools']) assert.match(pins[k].sha, /^[0-9a-f]{40}$/)
  for (const t of [eidolons, legacy, construct, review, gaps, crosscheck]) assert.deepEqual(t.meta.pins, pins)
})

test('table sizes match the pinned sources', () => {
  assert.equal(animals.rows.length, 106)
  assert.equal(eidolons.rows.length, 15)
  assert.equal(legacy.rows.length, 12)
  assert.equal(construct.rows.length, 1)
})

test('every row has a title and an ORC or OGL licence, and no row is duplicated', () => {
  for (const [kind, r] of allRows) {
    assert.ok(typeof r.title === 'string' && r.title.length > 0, `${kind} ${r.name} has a title`)
    assert.ok(r.license === 'ORC' || r.license === 'OGL', `${kind} ${r.name} licence ${r.license}`)
    assert.ok(typeof r.name === 'string' && r.name && typeof r.key === 'string' && r.key)
    assert.ok(Array.isArray(r.sizes) && r.sizes.length > 0 && r.sizes.every((s) => SIZES.includes(s)), `${r.name} sizes`)
  }
  for (const t of [animals, eidolons, legacy]) {
    const keys = t.rows.map((r) => r.key)
    assert.equal(new Set(keys).size, keys.length)
  }
  assert.ok(!animals.rows.some((r) => /Community Use|\bCUP\b/i.test(r.title)), 'no Community Use Policy source ships')
})

test('animal rows carry hp, six modifiers, speeds, strikes, support benefit and advanced maneuver', () => {
  for (const r of animals.rows) {
    assert.ok(isInt(r.hp) && r.hp > 0, `${r.name} hp`)
    for (const a of ABILITIES) assert.ok(isInt(r.abilities[a]), `${r.name} ${a}`)
    assert.ok(Object.keys(r.speeds).length > 0, `${r.name} speeds`)
    for (const v of Object.values(r.speeds)) assert.ok(isInt(v) && v > 0, `${r.name} speed value`)
    assert.ok(r.attacks.length > 0, `${r.name} attacks`)
    for (const a of r.attacks) assert.ok(a.name && a.damage && /\d/.test(a.damage), `${r.name} ${a.name} damage`)
    assert.ok(r.supportBenefit && r.supportBenefit.length > 10, `${r.name} support benefit`)
    assert.ok(r.advancedManeuver && r.advancedManeuver.name && r.advancedManeuver.text, `${r.name} maneuver`)
    assert.ok(r.flags && typeof r.flags.mindless === 'boolean')
  }
})

test('eidolon rows carry resolved presets with six modifiers, item AC bonus and Dex cap', () => {
  for (const r of [...eidolons.rows, ...legacy.rows]) {
    assert.equal(r.presets.length, 2, `${r.name} presets`)
    for (const p of r.presets) {
      assert.ok(p.name && (p.key === 'str' || p.key === 'dex'))
      for (const a of ABILITIES) assert.ok(isInt(p[a]), `${r.name} ${p.name} ${a}`)
      assert.ok(isInt(p.acItem) && isInt(p.dexCap))
    }
    assert.ok(r.skills.length > 0 && r.speeds.land > 0, `${r.name} skills and speed`)
  }
  assert.ok(construct.rows[0].hp > 0 && construct.rows[0].attacks.length === 2)
})

test('no enricher or HTML markup survives in table text', () => {
  const text = JSON.stringify([animals.rows, eidolons.rows, construct.rows, legacy.rows])
  assert.doesNotMatch(text, /@(UUID|Damage|Check|Template|Compendium)\[/)
  assert.doesNotMatch(text, /<\/?[a-z][^>]*>/)
  assert.doesNotMatch(text, /\{(@\w+|item\|)/)
})

test('the licence-tag review table has a verdict for every row and no unresolved mismatch', () => {
  const keyOf = (kind, name) => `${kind}:${name}`
  const reviewed = new Map(review.rows.map((r) => [keyOf(r.kind, r.name), r]))
  assert.equal(reviewed.size, review.rows.length, 'no duplicate review rows')
  assert.equal(reviewed.size, allRows.length)
  for (const [kind, r] of allRows) {
    const rv = reviewed.get(keyOf(kind, r.name))
    assert.ok(rv, `${kind} ${r.name} is reviewed`)
    assert.ok(['confirmed', 'single-source', 'corrected'].includes(rv.verdict), `${r.name}: ${rv.verdict}`)
    assert.equal(rv.title, r.title)
    assert.equal(rv.license, r.license)
  }
})

test("Foundry's publication wins over the module's tag for eidolons, and the construct is confirmed ORC", () => {
  const rv = (name) => review.rows.find((r) => r.name === name)
  assert.equal(rv('Dragon Eidolon').verdict, 'corrected')
  assert.equal(eidolon('Dragon Eidolon').license, 'ORC')
  assert.equal(eidolon('Psychopomp Eidolon').license, 'OGL')
  assert.equal(eidolon('Construct Eidolon').title, 'Pathfinder Secrets of Magic')
  assert.equal(rv('Prototype Construct').verdict, 'confirmed')
  assert.equal(construct.rows[0].license, 'ORC')
})

test('gap rows are listed, absent from the animal table, and Boarhound aliases Isgeri Boarhound', () => {
  assert.deepEqual(gaps.rows.map((g) => g.name), ['Cu Sith', 'Giant Dragonfly', 'Unicorn'])
  for (const g of gaps.rows) {
    assert.equal(animal(g.name), undefined)
    assert.ok(g.reason)
  }
  assert.deepEqual(gaps.aliases, [{ alias: 'Boarhound', target: 'Isgeri Boarhound' }])
  assert.ok(animal('Isgeri Boarhound'))
  assert.equal(animal('Boarhound'), undefined)
  assert.deepEqual(gaps.excluded.map((g) => g.name), ['Giant Rock Tuatara', 'Jimothy'])
  for (const g of gaps.excluded) assert.equal(animal(g.name), undefined)
})

// ---- drift: the tables against Pf2eTools rows and Foundry's own prose ----

/** Disagreements between the module-derived table and Pf2eTools that were read and accepted, by hand. */
const KNOWN_PF2ETOOLS_DIFFERENCES = [
  // Pf2eTools has no Speed for Bird (the module and Player Core say land 10, fly 60).
  'Bird:speeds',
  // Pf2eTools carries the Core Rulebook Capybara (land 35); the table is the Howl of the Wild remaster (land 30, swim 15).
  'Capybara:speeds',
  // Pf2eTools lists a Small Cragstone Bear with one attack; the module row is Medium with slam and claw.
  'Cragstone Bear:sizes',
  'Cragstone Bear:attacks',
  // Pf2eTools has all six modifiers as 0 for these two (empty data), the module has the real ones.
  'Crocodile:abilities',
  'Dromaeosaur:abilities',
  // The module's text says "piecing" for the Draft Lizard jaws; Pf2eTools says "piercing".
  'Draft Lizard:attacks',
]

function pf2eToolsDrift() {
  const out = []
  for (const [name, t] of Object.entries(crosscheck.animals)) {
    const r = animal(name)
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    if (r.hp !== t.hp) out.push(`${name}:hp`)
    if (!same(r.abilities, t.abilities)) out.push(`${name}:abilities`)
    if (!same([...r.sizes].sort(), [...t.sizes].sort())) out.push(`${name}:sizes`)
    if (!same(r.speeds, t.speeds)) out.push(`${name}:speeds`)
    if (t.skill && !(r.skillText ?? '').toLowerCase().includes(t.skill.toLowerCase())) out.push(`${name}:skill`)
    const mine = r.attacks.map((a) => [a.name.toLowerCase(), a.damage])
    const theirs = t.attacks.map((a) => [a.name.toLowerCase(), a.damage])
    if (!same(mine, theirs)) out.push(`${name}:attacks`)
    const senseText = (r.senses.text ?? '').toLowerCase()
    for (const s of t.senses) {
      const word = s.toLowerCase().replace(/\s*\(.*$/, '').replace(/\s*\d+ feet$/, '')
      if (word && !senseText.includes(word)) out.push(`${name}:senses`)
    }
  }
  return out
}

test('animal rows agree with the Pf2eTools rows beyond the attributes line, bar the read and accepted differences', () => {
  assert.ok(Object.keys(crosscheck.animals).length >= 40, 'enough overlap to be a real check')
  const drift = pf2eToolsDrift()
  assert.deepEqual([...new Set(drift)].sort(), [...KNOWN_PF2ETOOLS_DIFFERENCES].sort())
})

test("eidolon rows agree with Foundry's own class-feature text for tradition, traits, size, skills, senses, speed and attributes", () => {
  for (const r of eidolons.rows) {
    const f = crosscheck.foundryEidolons[r.name]
    assert.ok(f, `${r.name} has a Foundry snapshot`)
    assert.equal(r.title, f.title, `${r.name} title`)
    assert.equal(r.license, f.license, `${r.name} licence`)
    assert.equal(r.tradition, f.tradition, `${r.name} tradition`)
    assert.equal(r.traits, f.traits, `${r.name} traits`)
    assert.equal(r.senses.text, f.senses, `${r.name} senses`)
    assert.equal(r.skills.join(', '), f.skills, `${r.name} skills`)
    assert.deepEqual(r.speeds, { land: Number(/^(\d+) feet$/.exec(f.speed)[1]) }, `${r.name} speed`)
    assert.deepEqual(r.sizes, SIZES.filter((s) => new RegExp(`\\b${s}\\b`).test(f.sizeText)), `${r.name} sizes`)
    if (f.attributes) {
      const { con, int, wis, cha } = f.attributes
      assert.deepEqual(r.abilities, { con, int, wis, cha }, `${r.name} attributes line`)
      for (const p of r.presets) assert.deepEqual([p.con, p.int, p.wis, p.cha], [con, int, wis, cha])
    } else {
      assert.deepEqual(
        r.presets.map((p) => ({ ...p, key: undefined })),
        f.presets.map((p) => ({ ...p, key: undefined })),
        `${r.name} own presets`,
      )
    }
  }
  assert.ok(Object.values(crosscheck.foundryEidolons).filter((f) => f.attributes).length >= 12)
})

test("the Ooze Eidolon takes Foundry's Speed 20 and no vision over the module's 25 and normal", () => {
  const ooze = eidolon('Ooze Eidolon')
  assert.deepEqual(ooze.speeds, { land: 20 })
  assert.equal(ooze.senses.text, 'motion sense (precise) 60 feet, no vision')
  assert.deepEqual(ooze.foundryOverrides.map((o) => o.field), ['speed', 'senses'])
  for (const r of eidolons.rows) {
    if (r.name !== 'Ooze Eidolon') assert.deepEqual(r.foundryOverrides, [], `${r.name} has no override`)
  }
})

test('legacy eidolons are OGL Pf2eTools rows with modifiers from scores, Psychopomp corrected by hand', () => {
  const psy = legacy.rows.find((r) => r.name === 'Psychopomp Eidolon')
  assert.deepEqual(psy.presets.map((p) => p.name), ['Soul Guardian', 'Scribe of the Dead'])
  const scribe = psy.presets[1]
  assert.deepEqual(
    [scribe.str, scribe.dex, scribe.con, scribe.int, scribe.wis, scribe.cha],
    [1, 4, 1, 2, 1, 0],
    'Str 12, Dex 18, Con 12, Int 14, Wis 12, Cha 10',
  )
  assert.equal(psy.corrections.length, 1)
  assert.equal(psy.corrections[0].from.con, 16)
  for (const r of legacy.rows) assert.equal(r.license, 'OGL', `${r.name} legacy licence`)
  assert.equal(legacy.rows.find((r) => r.name === 'Undead Eidolon').title, 'Pathfinder Book of the Dead')
  // Pf2eTools lacks Aberrant, Ooze and Swarm; the remaster module has them.
  assert.ok(!legacy.rows.some((r) => /Aberrant|Ooze|Swarm/.test(r.name)))
})

test("where the module's rule elements disagree with its printed stat block, the printed block wins and the rule value is kept", () => {
  const withAbilities = animals.rows.filter((r) => r.moduleAbilities).map((r) => r.name)
  assert.deepEqual(withAbilities, [
    'Combat Squox',
    'Goblin Dog',
    'Isgeri Boarhound',
    'Riding Tarantula',
    'Thruneosaurus Rex',
    'War Pig',
  ])
  assert.deepEqual(animals.rows.filter((r) => r.moduleHp).map((r) => [r.name, r.hp, r.moduleHp]), [
    ['Blood Wolf', 6, 8],
    ['Isgeri Boarhound', 4, 6],
  ])
  // The Pathbuilder screen has Riding Tarantula Int -4; the module rule set simply omits the modifier.
  assert.equal(animal('Riding Tarantula').abilities.int, -4)
  assert.equal(animal('Riding Tarantula').moduleAbilities.int, 0)
})

// ---- ground truth: Pathbuilder Pets screens (#509, #510), many-pets-oracle.json at level 7 ----

const young = (name, level) => {
  const r = animal(name)
  return { r, hp: r.hp + (6 + r.abilities.con) * level }
}

test('Scorpion, Beetle and Riding Tarantula reproduce the Pathbuilder Pets screens at level 7', () => {
  const scorpion = young('Scorpion', 7)
  assert.equal(scorpion.hp, 55)
  assert.deepEqual(scorpion.r.abilities, { str: 3, dex: 3, con: 1, int: -4, wis: 1, cha: 0 })
  assert.deepEqual(scorpion.r.speeds, { land: 30 })
  assert.deepEqual(scorpion.r.sizes, ['Small'])
  assert.deepEqual(scorpion.r.attacks.map((a) => [a.name, a.damage.slice(0, 3)]), [['stinger', '1d6'], ['pincer', '1d6']])

  const beetle = young('Beetle', 7)
  assert.equal(beetle.hp, 71)
  assert.deepEqual(beetle.r.abilities, { str: 3, dex: 1, con: 3, int: -4, wis: 1, cha: 0 })
  assert.deepEqual(beetle.r.speeds, { land: 35 })
  assert.deepEqual(beetle.r.sizes, ['Medium', 'Large'])
  assert.match(beetle.r.senses.text ?? beetle.r.senses.vision, /low-light/)
  assert.equal(beetle.r.title, 'Pathfinder Lost Omens: Grand Bazaar')
  assert.equal(beetle.r.license, 'OGL')

  const tarantula = young('Riding Tarantula', 7)
  assert.equal(tarantula.hp, 53)
  assert.deepEqual(tarantula.r.abilities, { str: 2, dex: 3, con: 1, int: -4, wis: 2, cha: 0 })
  assert.deepEqual(tarantula.r.speeds, { land: 30, climb: 30 })
  assert.deepEqual(tarantula.r.attacks.map((a) => [a.name, a.damage.slice(0, 3)]), [['fangs', '1d6'], ['leg', '1d4']])
  assert.equal(tarantula.r.license, 'ORC')
})

test('the level 1 Dragon Eidolon reproduces the Pathbuilder screen: Str +4, Dex +2, Con +1, Int +1, Wis +0, Cha +1, AC 17', () => {
  const dragon = eidolon('Dragon Eidolon')
  const p = dragon.presets[0]
  assert.deepEqual([p.str, p.dex, p.con, p.int, p.wis, p.cha], [4, 2, 1, 1, 0, 1])
  assert.equal(dragon.speeds.land, 25)
  assert.match(dragon.senses.text, /darkvision/)
  // AC = 10 + level 1 + trained 2 + Dex (capped) + item bonus.
  assert.equal(10 + 1 + 2 + Math.min(p.dex, p.dexCap) + p.acItem, 17)
})

test('the level 1 Prototype Construct reproduces the Pathbuilder screen: HP 18, +3/+3/+2/-4/+1/+0, Speed 25, d8 and d6 strikes', () => {
  const c = construct.rows[0]
  assert.equal(c.hp + (6 + c.abilities.con) * 1, 18)
  assert.deepEqual(c.abilities, { str: 3, dex: 3, con: 2, int: -4, wis: 1, cha: 0 })
  assert.deepEqual(c.speeds, { land: 25 })
  assert.equal(c.attacks[0].damage, '1d8 bludgeoning')
  assert.equal(c.attacks[1].damage, '1d6 slashing or piercing')
  assert.deepEqual(c.attacks[1].traits.sort(), ['agile', 'finesse'])
})
