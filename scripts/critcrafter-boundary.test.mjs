// What the rules bundle holds, seen through its only interface: which entries come out of a build.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CORE, build, doc, entriesOf, entryOf } from './critcrafter-bundle-fixtures.mjs'

const WIDE = { license: 'ORC', remaster: true, title: 'Pathfinder Impossible Magic' }
const LEGACY = { license: 'OGL', remaster: false, title: 'Pathfinder Secrets of Magic' }

const traits = (...value) => ({ traits: { rarity: 'common', value } })
const tags = (...otherTags) => ({ traits: { rarity: 'common', value: [], otherTags } })
const link = (pack, name) => `@UUID[Compendium.pf2e.${pack}.Item.${name}]`
const text = (value) => ({ description: { value } })
const grant = (pack, name) => ({ key: 'GrantItem', uuid: `Compendium.pf2e.${pack}.Item.${name}` })
const choice = (choices) => ({ key: 'ChoiceSet', choices })

const magus = (system = {}, over = {}) =>
  doc('classes', 'magus', { name: 'Magus', type: 'class', publication: WIDE, system, ...over })
const ids = (bundle) => entriesOf(bundle).map((e) => e.id).sort()

test('a remastered class brings its features, class feats and focus spells, whatever the book', () => {
  const own = { publication: WIDE, system: traits('magus') }
  const bundle = build([
    magus(),
    doc('class-features', 'spellstrike', own),
    doc('feats', 'magus-analysis', { ...own, dir: 'feats/class/magus/level-1' }),
    doc('spells', 'force-fang', { ...own, type: 'spell', dir: 'spells/focus/magus' }),
    // The same book's general content stays out.
    doc('spells', 'mind-of-menace', { type: 'spell', publication: WIDE, dir: 'spells/spells/rank-3' }),
    doc('equipment', 'spell-blade', { type: 'weapon', publication: WIDE }),
    doc('feats', 'book-lore', { publication: WIDE, dir: 'feats/skill/level-1' }),
    // So does legacy content of the class.
    doc('feats', 'old-magus-feat', { publication: LEGACY, system: traits('magus'), dir: 'feats/class/magus/level-2' }),
  ])
  assert.deepEqual(ids(bundle), ['class:magus', 'classFeature:spellstrike', 'feat:magus-analysis', 'spell:force-fang'])
})

test('a legacy class or ancestry brings nothing', () => {
  const bundle = build([
    magus({}, { publication: LEGACY }),
    doc('class-features', 'spellstrike', { publication: WIDE, system: traits('magus') }),
    doc('ancestries', 'kitsune', { type: 'ancestry', publication: LEGACY }),
    doc('feats', 'fox-arson', { publication: WIDE, system: traits('kitsune'), dir: 'feats/ancestry/kitsune/level-9' }),
  ])
  assert.deepEqual(ids(bundle), [])
})

test('a remastered ancestry brings its heritages, feats and features; versatile heritages come with theirs', () => {
  const heritage = (slug, ancestry) =>
    doc('heritages', slug, { type: 'heritage', publication: WIDE, system: { ancestry } })
  const bundle = build([
    doc('ancestries', 'surki', {
      type: 'ancestry',
      publication: WIDE,
      system: { items: { a: { uuid: 'Compendium.pf2e.ancestryfeatures.Item.Magiphage' } } },
    }),
    doc('ancestry-features', 'magiphage', { name: 'Magiphage', publication: WIDE }),
    heritage('elytron-surki', { slug: 'surki', uuid: 'Compendium.pf2e.ancestries.Item.surki' }),
    heritage('fadrim', null),
    doc('feats', 'surki-lore', { publication: WIDE, system: traits('surki'), dir: 'feats/ancestry/surki/level-1' }),
    // Filed under the heritage's own folder, not the versatile heritages' one.
    doc('feats', 'fey-snare', { publication: WIDE, system: traits('fadrim'), dir: 'feats/ancestry/fadrim/level-5' }),
    doc('feats', 'quick-root', { publication: WIDE, dir: 'feats/ancestry/shared-ancestry-feats/level-5' }),
  ])
  assert.deepEqual(ids(bundle), [
    'ancestry:surki',
    'ancestryFeature:magiphage',
    'feat:fey-snare',
    'feat:quick-root',
    'feat:surki-lore',
    'heritage:elytron-surki',
    'heritage:fadrim',
  ])
})

test('a class brings its multiclass archetype; the other archetypes of its book stay out', () => {
  const bundle = build([
    magus(),
    doc('feats', 'spellstriker', { publication: WIDE, dir: 'feats/archetype/magus' }),
    doc('feats', 'living-nexus-dedication', { publication: WIDE, dir: 'feats/archetype/living-nexus' }),
    // Archetypes printed in the core books stay in with their book.
    doc('feats', 'archer-dedication', { publication: CORE, dir: 'feats/archetype/archer' }),
  ])
  assert.deepEqual(ids(bundle), ['class:magus', 'feat:archer-dedication', 'feat:spellstriker'])
})

test('named legacy entries are included with their tags as shipped, in the OGL file set', () => {
  const docs = [magus(), doc('feats', 'magus-dedication', { publication: LEGACY, dir: 'feats/archetype/magus' })]
  assert.deepEqual(ids(build(docs)), ['class:magus'])
  const bundle = build(docs, { boundary: { include: [{ id: 'feat:magus-dedication', reason: '#706' }], exclude: [] } })
  const entry = entryOf(bundle, 'feat:magus-dedication')
  assert.deepEqual([entry.license, entry.remaster, entry.title], ['OGL', false, LEGACY.title])
  assert.equal(bundle.manifest.files.find((f) => f.category === 'feat').license, 'OGL')
})

test('class archetypes are out, and so are the options and grants that lead to them', () => {
  const bundle = build(
    [
      magus({ items: { a: { uuid: 'Compendium.pf2e.classfeatures.Item.Study' } } }),
      doc('class-features', 'study', {
        name: 'Study',
        publication: WIDE,
        system: {
          rules: [
            choice([
              { label: 'Keep', value: 'Compendium.pf2e.classfeatures.Item.Keep' },
              { label: 'Runelord', value: 'Compendium.pf2e.classfeatures.Item.Runelord' },
            ]),
            choice({ filter: ['item:tag:magus-study'] }),
            grant('classfeatures', 'Envy'),
          ],
        },
      }),
      doc('class-features', 'keep', { name: 'Keep', publication: WIDE, system: tags('magus-study') }),
      doc('class-features', 'runelord', {
        name: 'Runelord',
        publication: WIDE,
        system: { traits: { rarity: 'common', value: ['magus'], otherTags: ['class-archetype', 'magus-study'] } },
      }),
      doc('class-features', 'envy', { name: 'Envy', publication: WIDE, system: traits('magus') }),
    ],
    { boundary: { include: [], exclude: [{ id: 'classFeature:envy', reason: 'a Runelord sin' }] } },
  )
  assert.deepEqual(ids(bundle), ['class:magus', 'classFeature:keep', 'classFeature:study'])
  assert.deepEqual(entryOf(bundle, 'classFeature:study').system.rules, [
    choice([{ label: 'Keep', value: 'classFeature:keep' }]),
    choice({ filter: ['item:tag:magus-study'] }),
  ])
  assert.deepEqual(
    bundle.report.removed.map((r) => [r.from, r.to, r.reason]),
    [
      ['classFeature:study', 'classFeature:envy', 'a Runelord sin'],
      ['classFeature:study', 'classFeature:runelord', 'class archetype outside the core books'],
    ],
  )
})

test('everything a boundary entry grants or offers comes in, step by step, legacy tags included', () => {
  const bundle = build([
    magus({ items: { a: { uuid: 'Compendium.pf2e.classfeatures.Item.Twofold Will' } } }),
    doc('class-features', 'twofold-will', {
      name: 'Twofold Will',
      publication: LEGACY,
      system: { rules: [grant('actionspf2e', 'Explode'), choice({ filter: ['item:tag:innovation', { not: 'item:tag:heavy' }] })] },
    }),
    doc('actions', 'explode', { name: 'Explode', type: 'action', publication: LEGACY, system: { rules: [grant('equipment-srd', 'Id1')] } }),
    doc('equipment', 'power-suit', { _id: 'Id1', name: 'Power Suit', type: 'armor', publication: WIDE }),
    doc('class-features', 'construct', { publication: LEGACY, system: tags('innovation') }),
    doc('class-features', 'mortar', { publication: LEGACY, system: tags('innovation', 'heavy') }),
  ])
  assert.deepEqual(ids(bundle), [
    'action:explode',
    'class:magus',
    'classFeature:construct',
    'classFeature:twofold-will',
    'equipment:power-suit',
  ])
  assert.deepEqual(entryOf(bundle, 'action:explode').system.rules, [{ key: 'GrantItem', uuid: 'equipment:power-suit' }])
})

test('an open question over the rules, such as any level 1 magus feat, pulls in nothing', () => {
  const bundle = build([
    doc('feats', 'basic-martial-magic', {
      system: {
        rules: [
          choice({ itemType: 'feat', filter: ['item:category:class', 'item:trait:magus', { lte: ['item:level', 2] }] }),
          // A tag as one of several ways in doesn't make it a list.
          choice({ itemType: 'feat', filter: ['item:level:1', { or: ['item:tag:universal', 'item:trait:{actor|x}'] }] }),
        ],
      },
    }),
    doc('feats', 'old-magus-feat', {
      publication: LEGACY,
      system: { ...traits('magus'), category: 'class', level: { value: 1 } },
      dir: 'feats/class/magus/level-2',
    }),
  ])
  assert.deepEqual(ids(bundle), ['feat:basic-martial-magic'])
})

test('a spell or activity a feature gives in its text comes in, legacy tags included; gear it only mentions does not', () => {
  const bundle = build([
    magus(),
    doc('class-features', 'school', {
      publication: WIDE,
      system: {
        ...traits('magus'),
        ...text(`<p>${link('spells-srd', 'Warp Step')} ${link('actionspf2e', 'Taunt')} ${link('equipment-srd', 'Kris')} ${link('spells-srd', 'Old Spell')}</p>`),
      },
    }),
    doc('spells', 'warp-step', { name: 'Warp Step', type: 'spell', publication: WIDE }),
    doc('spells', 'old-spell', { name: 'Old Spell', type: 'spell', publication: LEGACY }),
    doc('actions', 'taunt', { name: 'Taunt', type: 'action', publication: WIDE }),
    doc('equipment', 'kris', { name: 'Kris', type: 'weapon', publication: WIDE }),
  ])
  assert.deepEqual(ids(bundle), [
    'action:taunt',
    'class:magus',
    'classFeature:school',
    'spell:old-spell',
    'spell:warp-step',
  ])
  // The text itself keeps Foundry's links.
  assert.match(entryOf(bundle, 'classFeature:school').description, /data-ref="Compendium\.pf2e\.equipment-srd\.Item\.Kris"/)
})

test('a reference to something the packs do not have fails the build and names both ends', () => {
  const broken = (rules) => () => build([doc('feats', 'x', { system: { rules } })])
  assert.throws(broken([grant('feats-srd', 'Gone')]), /feat:x.*feats-srd\.Item\.Gone/)
  assert.throws(broken([choice([{ value: 'Compendium.pf2e.feats-srd.Item.Gone' }])]), /feat:x.*Gone/)
  // A pack nobody decided about is not a reason to drop the reference quietly.
  assert.throws(broken([grant('new-pack', 'Thing')]), /feat:x.*new-pack/)
})

test('a correction can not bring in a dangling reference', () => {
  const corrections = [
    {
      ...CORE,
      id: 'feat:x',
      source: 'Player Core',
      reason: 'test',
      changes: [{ path: '/system/rules/-', to: { key: 'GrantItem', uuid: 'feat:gone' } }],
    },
  ]
  assert.throws(() => build([doc('feats', 'x')], { handAuthored: { corrections, tables: [] } }), /feat:x.*feat:gone/)
})

test('references to temporary effects are removed, without the empty shells around them', () => {
  const effect = 'Compendium.pf2e.feat-effects.Item.Effect: Rage'
  const bundle = build([
    doc('feats', 'x', {
      system: {
        selfEffect: { name: 'Effect: Rage', uuid: effect },
        rules: [
          { key: 'Aura', radius: 10, effects: [{ uuid: effect }] },
          { key: 'GrantItem', uuid: effect },
          { key: 'ActiveEffectLike', path: 'flags.x', value: { value: effect } },
          { key: 'FlatModifier', value: 1 },
        ],
      },
    }),
  ])
  const { system } = entryOf(bundle, 'feat:x')
  assert.equal('selfEffect' in system, false)
  assert.deepEqual(system.rules, [{ key: 'Aura', radius: 10, effects: [] }, { key: 'FlatModifier', value: 1 }])
  assert.equal(bundle.report.removed.length, 4)
})

test('a boundary decision about an entry that does not exist, or without a reason, fails the build', () => {
  const docs = [doc('feats', 'x')]
  const rule = (over) => ({ boundary: { include: [], exclude: [], ...over } })
  assert.throws(() => build(docs, rule({ exclude: [{ id: 'feat:gone', reason: 'x' }] })), /feat:gone/)
  assert.throws(() => build(docs, rule({ include: [{ id: 'feat:x' }] })), /feat:x.*reason/)
})

test('the report counts entries by category and book, and names the classes and ancestries', () => {
  const { report } = build([
    magus(),
    doc('feats', 'a', { publication: WIDE, system: traits('magus'), dir: 'feats/class/magus' }),
    doc('feats', 'magus-dedication', { publication: WIDE, dir: 'feats/archetype/magus' }),
    doc('feats', 'toughness'),
  ])
  assert.deepEqual(report.counts, [
    { category: 'class', title: WIDE.title, license: 'ORC', entries: 1 },
    { category: 'feat', title: WIDE.title, license: 'ORC', entries: 2 },
    { category: 'feat', title: CORE.title, license: 'ORC', entries: 1 },
  ])
  assert.deepEqual([report.classes, report.ancestries, report.multiclass], [['magus'], [], { magus: 1 }])
})

test('a book title Foundry left empty can be supplied; licence and remaster tags stay as shipped', () => {
  const untitled = { license: 'OGL', remaster: false, title: '' }
  const docs = (publication) => [
    magus({ items: { a: { uuid: 'Compendium.pf2e.classfeatures.Item.Crafter' } } }),
    doc('class-features', 'crafter', { name: 'Crafter', publication }),
  ]
  const titles = [{ path: 'class-features/crafter.json', title: WIDE.title, reason: 'granted by the class' }]
  const boundary = { include: [], exclude: [], titles }
  const entry = entryOf(build(docs(untitled), { boundary }), 'classFeature:crafter')
  assert.deepEqual([entry.license, entry.remaster, entry.title], ['OGL', false, WIDE.title])
  // Once Foundry has a title, the supplied one must go.
  assert.throws(() => build(docs(LEGACY), { boundary }), /crafter\.json/)
  assert.throws(() => build([magus()], { boundary }), /crafter\.json/)
})
