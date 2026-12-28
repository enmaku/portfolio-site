import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildEntries } from './critcrafter-ingest-lib.mjs'
import { readHandAuthored } from './critcrafter-bundle-io.mjs'
import { SHA, CORE, build, doc, entriesOf, entryOf } from './critcrafter-bundle-fixtures.mjs'
import { assertCited } from './critcrafter-hand-authored-lib.mjs'

test('bundle entries have the same ids as the corpus, slug collisions included', () => {
  const docs = [
    doc('feats', 'toughness'),
    doc('feats', 'dup', { dir: 'feats/a' }),
    // Outside the core books: not in the bundle, but it still decides how the corpus names its twin.
    doc('feats', 'dup', { dir: 'feats/b', publication: { ...CORE, title: 'Pathfinder Lost Omens: X' } }),
    doc('class-features', 'rage'),
  ]
  const corpusIds = new Set(buildEntries(docs).entries.map((e) => e.id))
  const ids = entriesOf(build(docs)).map((e) => e.id)
  assert.deepEqual(ids.sort(), ['classFeature:rage', 'feat:dup-feats', 'feat:toughness'])
  for (const id of ids) assert.ok(corpusIds.has(id), id)
})

test('unchanged input gives identical files and manifest, whatever order the packs are read in', () => {
  const docs = [doc('feats', 'toughness'), doc('feats', 'fleet'), doc('spells', 'fireball', { type: 'spell' })]
  const a = build(docs)
  const b = build([...docs].reverse())
  assert.deepEqual(b, a)
  // The manifest names every file by its content hash.
  assert.equal(a.manifest.foundry.sha, SHA)
  assert.deepEqual(
    a.manifest.files.map((f) => [f.license, f.category, f.entries]),
    [['ORC', 'feat', 2], ['ORC', 'spell', 1]],
  )
  for (const f of a.manifest.files) {
    const { content } = a.files.find((x) => x.path === f.path)
    const hash = createHash('sha256').update(content).digest('hex')
    assert.equal(f.sha256, hash)
    assert.equal(f.bytes, Buffer.byteLength(content))
    assert.equal(f.path, `orc/${f.category}.${hash.slice(0, 16)}.json`)
  }
})

test("changing one entry changes only its category's file and the manifest", () => {
  const docs = (text) => [
    doc('feats', 'toughness', { system: { description: { value: text } } }),
    doc('spells', 'fireball', { type: 'spell' }),
    doc('class-features', 'rage'),
  ]
  const before = build(docs('<p>a</p>'))
  const after = build(docs('<p>b</p>'), { previous: before.manifest })
  const paths = (b) => Object.fromEntries(b.files.map((f) => [f.category, f.path]))
  assert.notEqual(paths(after).feat, paths(before).feat)
  assert.equal(paths(after).spell, paths(before).spell)
  assert.equal(paths(after).classFeature, paths(before).classFeature)
  assert.notEqual(after.manifest.bundle, before.manifest.bundle)
})

test('the bundle version rises only when the content changes, so a newer bundle can be told from an older one', () => {
  const first = build([doc('feats', 'toughness')])
  assert.equal(first.manifest.version, 1)
  assert.match(first.manifest.bundle, /^1-[0-9a-f]{12}$/)
  const same = build([doc('feats', 'toughness')], { previous: first.manifest })
  assert.deepEqual(same.manifest, first.manifest)
  const changed = build([doc('feats', 'fleet')], { previous: first.manifest })
  assert.equal(changed.manifest.version, 2)
})

// ---- licences and tags ------------------------------------------------------

test('ORC and OGL entries go into separate files, each with its tags as shipped', () => {
  const ogl = { license: 'OGL', remaster: false, title: 'Pathfinder Player Core 2' }
  const bundle = build([doc('feats', 'toughness'), doc('feats', 'old-feat', { publication: ogl })])
  assert.deepEqual(
    bundle.manifest.files.map((f) => [f.path.split('.')[0], f.license]),
    [['ogl/feat', 'OGL'], ['orc/feat', 'ORC']],
  )
  for (const file of bundle.files) {
    const parsed = JSON.parse(file.content)
    assert.equal(parsed.license, file.license)
    assert.ok(parsed.entries.every((e) => e.license === file.license))
  }
  const { license, remaster, title } = entryOf(bundle, 'feat:old-feat')
  assert.deepEqual({ license, remaster, title }, ogl)
})

test('a missing or unknown licence, remaster or title tag fails the build and names the entry', () => {
  const tagged = (over) => () => build([doc('feats', 'bad', { publication: { ...CORE, ...over } })])
  assert.throws(tagged({ license: '' }), /feat:bad.*license/)
  assert.throws(tagged({ license: undefined }), /feat:bad.*license/)
  assert.throws(tagged({ license: 'MIT' }), /feat:bad.*license/)
  assert.throws(tagged({ remaster: undefined }), /feat:bad.*remaster/)
  // Without a title nothing says whether the entry belongs in the bundle, so it can't be left out silently.
  assert.throws(tagged({ title: '' }), /title.*feats\/bad\.json/)
  assert.throws(() => build([doc('feats', 'bad', { publication: null })]), /title.*feats\/bad\.json/)
})

test('the known untitled Foundry documents, all outside the boundary, are left out', () => {
  const known = doc('actions', 'hellbreaker-strike', {
    dir: 'actions/archetype/hellbreaker',
    publication: { license: 'OGL', remaster: false, title: '' },
  })
  assert.deepEqual(entriesOf(build([known, doc('feats', 'toughness')])).map((e) => e.id), ['feat:toughness'])
})

// ---- what is left out -------------------------------------------------------

test('an entry keeps its system fields and rule elements, with a clean description', () => {
  const rules = [{ key: 'FlatModifier', selector: 'hp', value: '@actor.level' }]
  const system = {
    rules,
    level: { value: 1 },
    description: { value: '<p onclick="x()">Hardy @UUID[Compendium.pf2e.conditionitems.Item.Dying]</p>', gm: 'secret' },
  }
  assert.deepEqual(entryOf(build([doc('feats', 'toughness', { name: 'Toughness', system })]), 'feat:toughness'), {
    id: 'feat:toughness',
    category: 'feat',
    name: 'Toughness',
    foundry: { type: 'feat', id: 'id-toughness' },
    ...CORE,
    description: '<p>Hardy <a data-ref="Compendium.pf2e.conditionitems.Item.Dying">Dying</a></p>',
    system: { rules, level: { value: 1 }, traits: { rarity: 'common', value: [] } },
  })
})

test('images are left out at every depth, and one in an unexpected place fails the build', () => {
  const bundle = build([
    doc('feats', 'claws', {
      system: {
        rules: [
          { key: 'Strike', slug: 'claw', img: 'systems/pf2e/icons/claw.webp' },
          { key: 'TokenEffectIcon', value: 'icons/a.webp' },
        ],
        items: { ab1: { name: 'Fleet', uuid: 'Compendium.pf2e.feats-srd.Item.Fleet', img: 'icons/b.svg' } },
      },
    }),
    doc('feats', 'fleet', { name: 'Fleet' }),
  ])
  assert.doesNotMatch(bundle.files[0].content, /webp|svg|img/)
  assert.deepEqual(entryOf(bundle, 'feat:claws').system.rules, [{ key: 'Strike', slug: 'claw' }])
  assert.throws(
    () => build([doc('feats', 'odd', { system: { rules: [{ key: 'Note', picture: 'icons/c.png' }] } })]),
    /feat:odd.*icons\/c\.png/,
  )
})

test('journals and deities are left out even if they are passed in with a core title', () => {
  const docs = [doc('journals', 'classes'), doc('deities', 'some-deity'), doc('feats', 'toughness')]
  assert.deepEqual(entriesOf(build(docs)).map((e) => e.id), ['feat:toughness'])
})

test('a spell embedded in a wand is a reference, not a second copy of the spell', () => {
  const spell = {
    name: 'Force Barrage',
    img: 'x.webp',
    _stats: { compendiumSource: 'Compendium.pf2e.spells-srd.Item.gKKq' },
    system: { level: { value: 1 }, location: { heightenedLevel: 3 }, publication: CORE, description: { value: 'text' } },
  }
  const bundle = build([
    doc('equipment', 'wand', { type: 'consumable', system: { spell } }),
    doc('spells', 'force-barrage', { _id: 'gKKq', name: 'Force Barrage', type: 'spell' }),
  ])
  assert.deepEqual(entryOf(bundle, 'equipment:wand').system.spell, {
    name: 'Force Barrage',
    uuid: 'spell:force-barrage',
    rank: 3,
  })
})

test('a Monster Core creature carries its statistics and Strikes, never its prose', () => {
  const wolf = doc('pathfinder-monster-core', 'wolf', {
    name: 'Wolf',
    type: 'npc',
    publication: null,
    items: [
      {
        name: 'Jaws',
        type: 'melee',
        img: 'a.webp',
        system: {
          bonus: { value: 9 },
          damageRolls: { d9: { damage: '1d6+2', damageType: 'piercing' } },
          attackEffects: { value: ['knockdown'] },
          range: null,
          traits: { value: ['unarmed'] },
          description: { value: 'prose' },
        },
      },
      { name: 'Pack Attack', type: 'action', system: { description: { value: 'prose' } } },
    ],
    system: {
      abilities: { str: { mod: 2 } },
      attributes: { ac: { value: 15, details: '' }, hp: { max: 24, value: 24 }, speed: { value: 35, otherSpeeds: [] } },
      details: {
        level: { value: 1 },
        blurb: 'prose',
        publicNotes: '<p>prose</p>',
        privateNotes: 'prose',
        languages: { value: [], details: '' },
        publication: { ...CORE, title: 'Pathfinder Monster Core' },
      },
      perception: { mod: 7, senses: [{ type: 'low-light-vision' }] },
      saves: { fortitude: { value: 6 } },
      skills: { stealth: { base: 7 } },
      traits: { rarity: 'common', size: { value: 'med' }, value: ['animal'] },
    },
  })
  const bundle = build([wolf])
  assert.doesNotMatch(bundle.files[0].content, /prose|Notes|blurb/)
  assert.deepEqual(entryOf(bundle, 'creature:wolf'), {
    id: 'creature:wolf',
    category: 'creature',
    name: 'Wolf',
    foundry: { type: 'npc', id: 'id-wolf' },
    license: 'ORC',
    remaster: true,
    title: 'Pathfinder Monster Core',
    description: '',
    system: {
      abilities: { str: { mod: 2 } },
      attributes: { ac: { value: 15, details: '' }, hp: { max: 24, value: 24 }, speed: { value: 35, otherSpeeds: [] } },
      details: { level: { value: 1 }, languages: { value: [], details: '' } },
      perception: { mod: 7, senses: [{ type: 'low-light-vision' }] },
      saves: { fortitude: { value: 6 } },
      skills: { stealth: { base: 7 } },
      traits: { rarity: 'common', size: { value: 'med' }, value: ['animal'] },
      strikes: [
        {
          name: 'Jaws',
          bonus: 9,
          damage: [{ damage: '1d6+2', damageType: 'piercing' }],
          effects: ['knockdown'],
          range: null,
          traits: ['unarmed'],
        },
      ],
    },
  })
})

// ---- hand-authored layer ----------------------------------------------------

const gladiator = () =>
  doc('backgrounds', 'gladiator', {
    type: 'background',
    system: { trainedSkills: { lore: ['Gladatorial Lore'], value: ['performance'] } },
  })
const loreFix = (over = {}) => ({
  id: 'background:gladiator',
  ...CORE,
  source: 'Player Core, Gladiator background',
  reason: 'Lore name misspelled',
  changes: [{ path: '/system/trainedSkills/lore/0', from: 'Gladatorial Lore', to: 'Gladiatorial Lore' }],
  ...over,
})
const correct = (corrections, docs = [gladiator()]) => build(docs, { handAuthored: { corrections, tables: [] } })

test('a hand-authored correction changes the entry and says where it came from', () => {
  const entry = entryOf(correct([loreFix()]), 'background:gladiator')
  assert.deepEqual(entry.system.trainedSkills, { lore: ['Gladiatorial Lore'], value: ['performance'] })
  assert.deepEqual(entry.corrections, [
    { source: 'Player Core, Gladiator background', reason: 'Lore name misspelled' },
  ])
})

test('a correction can add a value and remove one', () => {
  const rules = [{ key: 'A' }, { key: 'B' }]
  const fix = loreFix({
    id: 'feat:x',
    changes: [
      { path: '/system/rules/0', from: { key: 'A' } },
      { path: '/system/rules/-', to: { key: 'C' } },
      { path: '/system/maxTakable', to: 2 },
    ],
  })
  const { system } = entryOf(correct([fix], [doc('feats', 'x', { system: { rules } })]), 'feat:x')
  assert.deepEqual(system.rules, [{ key: 'B' }, { key: 'C' }])
  assert.equal(system.maxTakable, 2)
})

test('a correction that no longer fits the pinned data fails the build', () => {
  const change = (over) => loreFix({ changes: [{ ...loreFix().changes[0], ...over }] })
  // Foundry fixed it upstream, or the rule moved: the correction needs reading again.
  assert.throws(() => correct([change({ from: 'Other Lore' })]), /background:gladiator.*lore\/0/)
  assert.throws(() => correct([change({ path: '/system/gone/0' })]), /background:gladiator.*gone/)
  assert.throws(() => correct([loreFix({ changes: [{ path: '/system/trainedSkills', to: 1 }] })]), /already/)
  assert.throws(() => correct([loreFix({ id: 'background:nope' })]), /background:nope/)
  assert.throws(() => correct([loreFix({ changes: [{ path: '/license', from: 'ORC', to: 'OGL' }] })]), /license/)
})

const table = (over = {}) => ({
  id: 'table:demo',
  name: 'Demo',
  ...CORE,
  source: 'Player Core, a table',
  rows: [{ level: 1, slots: 2 }],
  ...over,
})

test('hand-authored tables are bundled as their own category, in the file set of their licence', () => {
  const handAuthored = { corrections: [], tables: [table(), table({ id: 'table:old', license: 'OGL', remaster: false })] }
  const bundle = build([doc('feats', 'toughness')], { handAuthored })
  assert.deepEqual(
    bundle.manifest.files.map((f) => f.path.split('.')[0]),
    ['ogl/table', 'orc/feat', 'orc/table'],
  )
  assert.deepEqual(entryOf(bundle, 'table:demo'), { ...table(), category: 'table' })
})

test('uncited, untagged or licence-mixing hand-authored data fails the build', () => {
  const withTable = (over) => () =>
    build([], { handAuthored: { corrections: [], tables: [table(over)] } })
  assert.throws(withTable({ source: '' }), /table:demo.*source/)
  assert.throws(withTable({ license: undefined }), /table:demo.*license/)
  assert.throws(withTable({ id: 'feat:demo' }), /feat:demo.*table:/)
  assert.throws(
    () => build([], { handAuthored: { corrections: [], tables: [table(), table()] } }),
    /table:demo.*twice/,
  )
  assert.throws(() => correct([loreFix({ source: undefined })]), /background:gladiator.*source/)
  assert.throws(() => correct([loreFix({ title: undefined })]), /background:gladiator.*title/)
  assert.throws(() => correct([loreFix({ license: 'OGL' })]), /background:gladiator.*OGL.*ORC/)
})

test('every committed correction and table is cited and licence-tagged', () => {
  const committed = readHandAuthored(fileURLToPath(new URL('./critcrafter-hand-authored', import.meta.url)))
  assert.ok(committed.corrections.length > 0)
  for (const item of [...committed.corrections, ...committed.tables]) assertCited(item)
})

// #877: a hand-written label listed its actions with a comma before the bracket ("Stylish Combatant (Tumble Through,)"),
// and the sheet showed it as written.
test('no hand-authored text leaves a comma before a closing bracket', () => {
  const committed = readHandAuthored(fileURLToPath(new URL('./critcrafter-hand-authored', import.meta.url)))
  const strings = (value) =>
    typeof value === 'string' ? [value]
      : Array.isArray(value) ? value.flatMap(strings)
        : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
  assert.deepEqual(strings([...committed.corrections, ...committed.tables]).filter((s) => /,\s*\)/.test(s)), [])
})

test("the text a rule element adds to a description is taken from Foundry's localisation", () => {
  const rules = [
    { key: 'ItemAlteration', property: 'description', mode: 'add', value: [{ title: 'PF2E.A.Title', text: 'PF2E.A.Text' }, 'PF2E.B'] },
    { key: 'Note', text: 'PF2E.A.Text' },
  ]
  const lang = [{ PF2E: { A: { Title: 'T', Text: '<p>Deals @Damage[1d6[fire]] damage.</p>' } } }, { PF2E: { B: 'Plain' } }]
  const [entry] = entriesOf(build([doc('feats', 'breath', { system: { rules } })], { lang }))
  const [alteration, note] = entry.system.rules
  assert.deepEqual(alteration.value, [{ title: 'T', text: '<p>Deals 1d6 fire damage.</p>' }, 'Plain'])
  assert.equal(note.text, 'PF2E.A.Text') // shown nowhere, left as Foundry has it
})

test('a key the localisation files lack fails the build and names the entry', () => {
  const rules = [{ key: 'ItemAlteration', property: 'description', mode: 'add', value: [{ text: 'PF2E.Nope' }] }]
  assert.throws(() => build([doc('feats', 'breath', { system: { rules } })]), /feat:breath.*PF2E\.Nope/)
})
