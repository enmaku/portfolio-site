import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTables,
  extractAnimalCompanion,
  extractConstruct,
  extractEidolon,
  extractLegacyEidolons,
  oglTitles,
  refreshSection15,
} from './critcrafter-pets-extract-lib.mjs'

const rule = (path, value, mode = 'add') => ({ key: 'ActiveEffectLike', value, mode, path })

/** Minimal module-shaped docs. Descriptions follow the module's stat block paragraphs verbatim. */
function airElemental() {
  return {
    _id: 'yukG72FSivsrqVoG',
    name: 'Air Elemental',
    type: 'ancestry',
    system: {
      description: {
        value:
          '<p>Your companion is an air elemental.</p><p><strong>Access</strong> You are a member of the @UUID[Compendium.pf2e.classfeatures.Item.acqqlYmti8D9QJi0]{Storm Order}.</p><p><strong>Size</strong> Small</p><p><strong>Melee</strong> <span class="pf2-icon">1</span> gust (finesse), <strong>Damage</strong> 1d6 bludgeoning</p><p><strong>Str</strong> +1, <strong>Dex</strong> +2, <strong>Con</strong> +1, <strong>Int</strong> –4, <strong>Wis</strong> +1, <strong>Cha</strong> +1</p><p><strong>Hit Points</strong> 4</p><p><strong>Skill</strong> Stealth</p><p><strong>Senses</strong> darkvision</p><p><strong>Speed</strong> fly 50 feet</p><p><strong>Support Benefit</strong> Your air elemental swirls around you with @Damage[1d6[fire]] concealing gusts.</p><p><strong>Advanced Maneuver</strong> @UUID[Compendium.pf2e-animal-companions.AC-Advanced-Maneuvers.Item.ePNzRvGvBqzIujJr]{Circling Flyby}</p>',
      },
      rules: [
        rule('system.abilities.str.mod', 1),
        rule('system.abilities.dex.mod', 2),
        rule('system.abilities.con.mod', 1),
        rule('system.abilities.int.mod', -4),
        rule('system.abilities.wis.mod', 1),
        rule('system.skills.stealth.rank', 1),
        rule('system.abilities.cha.mod', 1),
        { key: 'BaseSpeed', selector: 'fly', value: 50 },
        { key: 'FlatModifier', selector: 'land-speed', value: -5 },
      ],
      slug: 'air-elemental',
      traits: { value: ['air', 'elemental'], rarity: 'uncommon' },
      publication: { title: 'Pathfinder Rage of Elements', license: 'OGL', remaster: true },
      hp: 4,
      size: 'sm',
      reach: 5,
      speed: 0,
      vision: 'darkvision',
    },
  }
}

const maneuvers = new Map([
  [
    'ePNzRvGvBqzIujJr',
    {
      _id: 'ePNzRvGvBqzIujJr',
      name: 'Circling Flyby',
      system: { description: { value: '<p>Your companion flies past <em>and</em> circles back.</p>' } },
    },
  ],
])

test('an animal companion doc becomes a row with its numbers, text and licence', () => {
  const row = extractAnimalCompanion(airElemental(), { maneuvers })
  assert.equal(row.name, 'Air Elemental')
  assert.equal(row.key, 'air-elemental')
  assert.equal(row.title, 'Pathfinder Rage of Elements')
  assert.equal(row.license, 'OGL')
  assert.equal(row.hp, 4)
  assert.deepEqual(row.abilities, { str: 1, dex: 2, con: 1, int: -4, wis: 1, cha: 1 })
  assert.deepEqual(row.sizes, ['Small'])
  assert.deepEqual(row.skills, ['stealth'])
  assert.deepEqual(row.speeds, { fly: 50 })
  assert.equal(row.senses.vision, 'darkvision')
  assert.deepEqual(row.attacks, [
    { name: 'gust', actions: 1, traits: ['finesse'], range: 'melee', damage: '1d6 bludgeoning' },
  ])
  assert.equal(
    row.supportBenefit,
    'Your air elemental swirls around you with 1d6 fire concealing gusts.',
  )
  assert.deepEqual(row.advancedManeuver, {
    name: 'Circling Flyby',
    text: 'Your companion flies past and circles back.',
  })
})

test('a size choice yields every option; mindless comes from a mental immunity', () => {
  const doc = airElemental()
  doc.system.rules.push(
    {
      key: 'ChoiceSet',
      flag: 'companionSize',
      choices: [{ value: 'med' }, { value: 'lg' }],
    },
    { key: 'Immunity', type: ['death-effects', 'mental'] },
  )
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.deepEqual(row.sizes, ['Medium', 'Large'])
  assert.equal(row.flags.mindless, true)
  assert.deepEqual(row.immunities, ['death-effects', 'mental'])
})

test('a misspelled skill path and unlabelled attribute zeros are tolerated', () => {
  const doc = airElemental()
  doc.system.rules = doc.system.rules.filter((r) => !String(r.path).includes('skills'))
  doc.system.rules.push(rule('system.skills.atheletics.rank', 1))
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.deepEqual(row.skills, ['athletics'])
})

test("the stat block's attribute line wins over a module rule set that omits a modifier", () => {
  const doc = airElemental()
  doc.system.rules = doc.system.rules.filter((r) => r.path !== 'system.abilities.int.mod')
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.equal(row.abilities.int, -4)
  assert.deepEqual(row.moduleAbilities, { str: 1, dex: 2, con: 1, int: 0, wis: 1, cha: 1 })
  const clean = extractAnimalCompanion(airElemental(), { maneuvers })
  assert.equal('moduleAbilities' in clean, false)
})

test('the printed Hit Points win over a differing module hp field, which is kept as moduleHp', () => {
  const doc = airElemental()
  doc.system.hp = 6
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.equal(row.hp, 4)
  assert.equal(row.moduleHp, 6)
  assert.equal('moduleHp' in extractAnimalCompanion(airElemental(), { maneuvers }), false)
})

test("the stat block's Speed line wins; a differing module speed rule is kept as moduleSpeeds", () => {
  const same = extractAnimalCompanion(airElemental(), { maneuvers })
  assert.equal('moduleSpeeds' in same, false)
  const doc = airElemental()
  doc.system.rules.push({ key: 'BaseSpeed', selector: 'climb', value: 30 })
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.deepEqual(row.speeds, { fly: 50 })
  assert.deepEqual(row.moduleSpeeds, { fly: 50, climb: 30 })
})

test('Special text sets the growth flags', () => {
  const doc = airElemental()
  doc.system.description.value = doc.system.description.value.replace(
    '<p><strong>Support Benefit',
    "<p><strong>Special</strong> Jimothy doesn't grow larger in size when he advances.</p><p><strong>Support Benefit",
  )
  const row = extractAnimalCompanion(doc, { maneuvers })
  assert.equal(row.flags.noGrowth, true)
  assert.equal(row.flags.optionalGrowth, false)
  assert.match(row.special, /doesn't grow larger/)
})

/** Module eidolon doc plus the Foundry class-feature doc that states the same type. */
function oozeModule() {
  return {
    name: 'Ooze Eidolon',
    system: {
      description: {
        value:
          '<p>Tradition  arcane</p><p><strong>Tradition</strong> arcane</p><p><strong>Size</strong> Medium</p><p><strong>Skills</strong> Arcana, Athletics</p><p><strong>Senses</strong> motion sense (precise) 60 feet, no vision</p><p><strong>Speed</strong> 20 feet</p>',
      },
      rules: [
        rule('system.abilities.con.mod', 3, 'upgrade'),
        rule('system.abilities.int.mod', -1, 'upgrade'),
        rule('system.abilities.wis.mod', 1, 'upgrade'),
      ],
      publication: { title: 'Pathfinder Impossible Magic', license: 'ORC', remaster: true },
      size: 'med',
      speed: 25,
      vision: 'normal',
      traits: { value: [] },
    },
  }
}
function oozeFoundry() {
  return {
    name: 'Ooze Eidolon',
    system: {
      description: {
        value:
          '<p><strong>Tradition</strong> arcane</p><p><strong>Traits</strong> eidolon, ooze</p><p><strong>Home Plane</strong> the Universe</p><p><strong>Size</strong> Medium</p><p><strong>Eidolon Attributes</strong> Con +3, Int –1, Wis +1, Cha +0</p><p><strong>Skills</strong> Arcana, Athletics</p><p><strong>Senses</strong> motion sense (precise) 60 feet, no vision</p><p><strong>Speed</strong> 20 feet</p>',
      },
      publication: { title: 'Pathfinder Impossible Magic', license: 'ORC', remaster: true },
    },
  }
}
const presets = [
  { name: 'Brazen', key: 'str', str: 4, dex: 2, acItem: 2, dexCap: 3 },
  { name: 'Slinking', key: 'dex', str: 2, dex: 4, acItem: 1, dexCap: 4 },
]
const sharedEidolon = {
  system: {
    rules: [
      {
        key: 'ChoiceSet',
        flag: 'eidolonKAS',
        choices: [
          { value: { dexCap: 3, item: 2, type: 'strength', str: 4, dex: 2 } },
          { value: { dexCap: 4, item: 1, type: 'dexterity', str: 2, dex: 4 } },
        ],
      },
    ],
  },
}

test("an eidolon takes Speed, size and senses from Foundry's text over the module's fields", () => {
  const row = extractEidolon(oozeModule(), oozeFoundry(), { presets })
  assert.equal(row.speeds.land, 20)
  assert.deepEqual(row.sizes, ['Medium'])
  assert.equal(row.senses.text, 'motion sense (precise) 60 feet, no vision')
  assert.deepEqual(row.abilities, { con: 3, int: -1, wis: 1, cha: 0 })
  assert.deepEqual(row.skills, ['Arcana', 'Athletics'])
  assert.deepEqual(row.presets[0], { name: 'Brazen', key: 'str', str: 4, dex: 2, con: 3, int: -1, wis: 1, cha: 0, acItem: 2, dexCap: 3 })
  assert.deepEqual(row.presets[1], { name: 'Slinking', key: 'dex', str: 2, dex: 4, con: 3, int: -1, wis: 1, cha: 0, acItem: 1, dexCap: 4 })
  assert.deepEqual(row.foundryOverrides, [
    { field: 'speed', module: 25, foundry: 20 },
    { field: 'senses', module: 'normal', foundry: 'motion sense (precise) 60 feet, no vision' },
  ])
})

test('a Foundry tag that differs from the module tag wins and is recorded', () => {
  const foundry = oozeFoundry()
  foundry.system.publication = { title: 'Pathfinder Secrets of Magic', license: 'OGL', remaster: false }
  const row = extractEidolon(oozeModule(), foundry, { presets })
  assert.equal(row.title, 'Pathfinder Secrets of Magic')
  assert.equal(row.license, 'OGL')
  assert.deepEqual(row.moduleTag, { title: 'Pathfinder Impossible Magic', license: 'ORC' })
})

test('the construct row joins the ancestry, the Construct Companion mods and the strikes', () => {
  const row = extractConstruct({
    ancestry: {
      name: 'Prototype Construct',
      system: {
        hp: 10,
        size: 'med',
        speed: 25,
        vision: 'normal',
        publication: { title: 'Pathfinder Guns & Gears', license: 'ORC', remaster: true },
        rules: [
          {
            key: 'ChoiceSet',
            flag: 'companionSize',
            choices: [{ value: 'med' }, { value: 'sm' }],
          },
        ],
      },
    },
    feature: {
      name: 'Construct Companion',
      system: {
        publication: { title: 'Pathfinder Guns & Gears', license: 'ORC', remaster: true },
        rules: [
          rule('system.abilities.str.mod', 3),
          rule('system.abilities.dex.mod', 3),
          rule('system.abilities.con.mod', 2),
          rule('system.abilities.int.mod', -4),
          rule('system.abilities.wis.mod', 1),
          { key: 'Immunity', type: 'bleed' },
          { key: 'Immunity', type: 'poison' },
        ],
      },
    },
    strikes: [
      {
        name: 'Unarmed Strike 1',
        system: {
          description: { value: '<p>1d8 bludgeoning</p>' },
          rules: [
            {
              key: 'Strike',
              label: 'Fist',
              traits: ['unarmed'],
              damage: { base: { dice: 1, die: 'd8', damageType: 'bludgeoning' } },
            },
          ],
        },
      },
      {
        name: 'Unarmed Strike 2',
        system: {
          description: { value: '' },
          rules: [
            {
              key: 'Strike',
              label: 'Spike',
              traits: ['unarmed', 'agile', 'finesse'],
              damage: { base: { dice: 1, die: 'd6', damageType: 'piercing' } },
            },
          ],
        },
      },
    ],
  })
  assert.equal(row.hp, 10)
  assert.deepEqual(row.sizes, ['Small', 'Medium'])
  assert.deepEqual(row.abilities, { str: 3, dex: 3, con: 2, int: -4, wis: 1, cha: 0 })
  assert.deepEqual(row.immunities, ['bleed', 'poison'])
  assert.equal(row.license, 'ORC')
  assert.equal(row.attacks[1].damage, '1d6 piercing')
  assert.deepEqual(row.attacks[1].traits, ['agile', 'finesse'])
})

test('legacy eidolons come from Pf2eTools with ability scores as modifiers and Psychopomp corrected', () => {
  const rows = extractLegacyEidolons(
    {
      eidolon: [
        {
          name: 'Psychopomp Eidolon',
          source: 'SoM',
          tradition: 'divine',
          traits: ['eidolon', 'monitor', 'psychopomp'],
          size: ['medium'],
          speed: { walk: 25 },
          senses: { other: ['darkvision'] },
          skills: ['Intimidation', 'Religion'],
          stats: [
            { name: 'Soul Guardian', abilityScores: { str: 18, dex: 14, con: 16, int: 10, wis: 12, cha: 8 }, ac: { number: 2, dexCap: 3 } },
            { name: 'Scribe of the Dead', abilityScores: { str: 12, dex: 18, con: 16, int: 8, wis: 14, cha: 10 }, ac: { number: 1, dexCap: 4 } },
          ],
        },
      ],
    },
    { SoM: { name: 'Secrets of Magic', license: 'OGL' } },
  )
  assert.equal(rows.length, 1)
  const [psy] = rows
  assert.equal(psy.title, 'Pathfinder Secrets of Magic')
  assert.equal(psy.license, 'OGL')
  assert.deepEqual(psy.presets[0], { name: 'Soul Guardian', key: 'str', str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: -1, acItem: 2, dexCap: 3 })
  assert.deepEqual(psy.presets[1], { name: 'Scribe of the Dead', key: 'dex', str: 1, dex: 4, con: 1, int: 2, wis: 1, cha: 0, acItem: 1, dexCap: 4 })
  assert.deepEqual(psy.corrections, [
    { preset: 'Scribe of the Dead', reason: 'hand correction (Psychopomp row), SPEC Pet base tables', from: { str: 12, dex: 18, con: 16, int: 8, wis: 14, cha: 10 }, to: { str: 12, dex: 18, con: 12, int: 14, wis: 12, cha: 10 } },
  ])
})

test('Section 15 block is replaced between its markers from the distinct OGL titles', () => {
  const doc = 'intro\n<!-- pets-section-15:start -->\nold\n<!-- pets-section-15:end -->\nrest\n'
  const out = refreshSection15(doc, ['Pathfinder Secrets of Magic', 'Pathfinder Core Rulebook', 'Pathfinder Secrets of Magic'])
  assert.match(out, /- Pathfinder Core Rulebook\n- Pathfinder Secrets of Magic\n<!-- pets-section-15:end -->/)
  assert.doesNotMatch(out, /old/)
  assert.ok(out.startsWith('intro\n'))
  assert.ok(out.endsWith('rest\n'))
})

test('Section 15 collapses spelling variants of one book to the most frequent spelling', () => {
  const rows = [
    { license: 'OGL', title: 'Pathfinder: Secrets of Magic' },
    { license: 'OGL', title: 'Pathfinder Secrets of Magic' },
    { license: 'OGL', title: 'Pathfinder Secrets of Magic' },
    { license: 'OGL', title: 'Pathfinder #149: Against the Scarlet Triad' },
    { license: 'ORC', title: 'Pathfinder Player Core' },
  ]
  assert.deepEqual(oglTitles(rows), ['Pathfinder #149: Against the Scarlet Triad', 'Pathfinder Secrets of Magic'])
  const doc = '<!-- pets-section-15:start -->\n<!-- pets-section-15:end -->'
  assert.doesNotMatch(refreshSection15(doc, ['Pathfinder: Secrets of Magic', 'Pathfinder Secrets of Magic']), /Pathfinder: Secrets/)
})

test('buildTables is deterministic and gives every row a review verdict and lists gap rows', () => {
  const sources = {
    pins: { module: { repo: 'x/y', sha: 'a'.repeat(40) } },
    module: {
      ancestries: [airElemental()],
      maneuvers: [...maneuvers.values()],
      eidolons: [oozeModule()],
      sharedEidolon,
      construct: null,
    },
    foundryEidolons: new Map([['Ooze Eidolon', oozeFoundry()]]),
    pf2eTools: { companionsfamiliars: { companion: [], eidolon: [] }, sources: {} },
  }
  const a = buildTables(sources)
  const b = buildTables(sources)
  assert.deepEqual(a, b)
  assert.equal(a.review.rows.length, a.animalCompanions.rows.length + a.eidolons.rows.length)
  for (const r of a.review.rows) assert.ok(r.verdict, `${r.name} has a verdict`)
  assert.deepEqual(
    a.gaps.rows.map((g) => g.name),
    ['Cu Sith', 'Giant Dragonfly', 'Unicorn'],
  )
  // The alias only applies when its target row exists; this fixture has no Isgeri Boarhound.
  assert.deepEqual(a.gaps.aliases, [])
})

function sourcesWith(ancestries, extra = {}) {
  return {
    pins: {},
    module: { ancestries, maneuvers: [], eidolons: [], sharedEidolon, construct: null },
    foundryEidolons: new Map(),
    pf2eTools: {
      companionsfamiliars: { companion: [], eidolon: [] },
      sources: { source: [{ source: 'RoE', name: 'Rage of Elements', license: 'OGL' }] },
    },
    ...extra,
  }
}

test('rows with no source book, or a Community Use Policy source, are excluded from the tables, not tagged', () => {
  const noTitle = airElemental()
  noTitle.name = 'Giant Rock Tuatara'
  noTitle.system.publication = { title: '', license: 'OGL', remaster: false }
  const cup = airElemental()
  cup.name = 'Jimothy'
  cup.system.publication = { title: 'Paizo CUP', license: 'ORC', remaster: true }
  const t = buildTables(sourcesWith([airElemental(), noTitle, cup]))
  assert.deepEqual(t.animalCompanions.rows.map((r) => r.name), ['Air Elemental'])
  assert.deepEqual(t.gaps.excluded.map((r) => r.name), ['Giant Rock Tuatara', 'Jimothy'])
  assert.match(t.gaps.excluded[1].reason, /Community Use Policy/)
  assert.match(t.gaps.excluded[0].reason, /no source book/)
})

test('a row whose book licence agrees with Pf2eTools sources.json is confirmed; a clash is a mismatch', () => {
  const ok = buildTables(sourcesWith([airElemental()]))
  assert.equal(ok.review.rows[0].verdict, 'confirmed')
  const clash = airElemental()
  clash.system.publication.license = 'ORC'
  assert.equal(buildTables(sourcesWith([clash])).review.rows[0].verdict, 'mismatch')
})

test('a same-name Pf2eTools row only counts for the licence when it is from the same book', () => {
  const doc = airElemental()
  doc.system.publication = { title: 'Pathfinder Player Core', license: 'ORC', remaster: true }
  const t = buildTables(
    sourcesWith([doc], {
      pf2eTools: {
        companionsfamiliars: {
          companion: [{ name: 'Air Elemental', source: 'APG', hp: 4, abilityMods: {}, size: ['small'] }],
          eidolon: [],
        },
        sources: { source: [{ source: 'APG', name: "Advanced Player's Guide", license: 'OGL' }] },
      },
    }),
  )
  const [r] = t.review.rows
  assert.equal(r.verdict, 'single-source')
  assert.equal(r.checks.length, 0)
})
