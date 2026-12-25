// The alias table of the rules bundle: old ids to new ids, and Pathbuilder display names to ids.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build, doc, entriesOf } from './critcrafter-bundle-fixtures.mjs'

const OUTSIDE = { license: 'ORC', remaster: true, title: 'Pathfinder Treasure Vault (Remastered)' }
const RAGE = { license: 'OGL', remaster: true, title: 'Pathfinder Player Core' }

const aliasesOf = (bundle) => entriesOf(bundle).filter((e) => e.category === 'alias')
const names = (over) => ({ handAuthored: { corrections: [], tables: [], names: over } })
const feat = (slug, name, over) => doc('feats', slug, { name, ...over })

test("a Pathbuilder display name leads to the entry's id, whatever its spelling", () => {
  const bundle = build(
    [doc('spells', 'weapon-of-judgment', { name: 'Weapon of Judgment', type: 'spell' }), feat('harbingers-caw', "Harbinger's Caw")],
    names({
      'Weapon of Judgement': { type: 'spell', name: 'Weapon of Judgment' },
      "Harbinger's Claw": { type: 'feat', name: "Harbinger's Caw" },
    }),
  )
  assert.deepEqual(aliasesOf(bundle), [
    { category: 'alias', kind: 'name', from: 'harbingers claw', to: ['feat:harbingers-caw'] },
    { category: 'alias', kind: 'name', from: 'weapon of judgement', to: ['spell:weapon-of-judgment'] },
  ])
})

test('a bare name leads to every entry Foundry tells apart by a suffix, for the importer to choose', () => {
  const bundle = build([
    feat('tusks-orc', 'Tusks (Orc)'),
    feat('tusks-half-orc', 'Tusks (Half-Orc)'),
    // The bare name exists as well: it already means that entry.
    feat('soulsight', 'Soulsight'),
    feat('soulsight-bard', 'Soulsight (Bard)'),
    // An item's suffix is its grade, and Pathbuilder writes it.
    doc('equipment', 'healing-potion-minor', { name: 'Healing Potion (Minor)', type: 'consumable' }),
  ])
  assert.deepEqual(aliasesOf(bundle), [
    { category: 'alias', kind: 'name', from: 'tusks', to: ['feat:tusks-half-orc', 'feat:tusks-orc'] },
  ])
})

test('a bare name says when one of its twins is not in the bundle, so a single match is not proof', () => {
  const bundle = build([feat('climber-elf', 'Climber (Elf)'), feat('climber-goblin', 'Climber (Goblin)', { publication: OUTSIDE })])
  assert.deepEqual(aliasesOf(bundle), [
    { category: 'alias', kind: 'name', from: 'climber', to: ['feat:climber-elf'], othersOutside: true },
  ])
})

test('a legacy name that became another entry says so', () => {
  const bundle = build(
    [doc('heritages', 'nephilim', { name: 'Nephilim', type: 'heritage' })],
    names({ Aasimar: { type: 'heritage', name: 'Nephilim', legacy: true } }),
  )
  assert.deepEqual(aliasesOf(bundle), [
    { category: 'alias', kind: 'name', from: 'aasimar', to: ['heritage:nephilim'], legacy: true },
  ])
})

test('a name for an entry outside the boundary is reported; a name for nothing fails the build', () => {
  const docs = [feat('a', 'A'), doc('equipment', 'axe-musket', { name: 'Axe Musket', type: 'weapon', publication: OUTSIDE })]
  const bundle = build(docs, names({ 'Axe Musket - Melee': { type: 'equipment', name: 'Axe Musket' } }))
  assert.deepEqual(aliasesOf(bundle), [])
  assert.deepEqual(bundle.report.namesOutside, ['Axe Musket - Melee'])
  assert.throws(() => build(docs, names({ Typo: { type: 'feat', name: 'Nowhere' } })), /Typo.*Nowhere/)
})

test('aliases are filed under the licence of the entries they lead to', () => {
  const bundle = build([feat('x-orc', 'X (Orc)'), feat('x-elf', 'X (Elf)', { publication: RAGE })])
  const files = bundle.manifest.files.filter((f) => f.category === 'alias')
  assert.deepEqual(files.map((f) => [f.license, f.entries]), [['OGL', 1], ['ORC', 1]])
  assert.deepEqual(aliasesOf(bundle).map((a) => a.to), [['feat:x-elf'], ['feat:x-orc']])
})

test('an entry Foundry renamed since the published bundle keeps its old id as an alias, from then on', () => {
  const first = build([feat('old', 'Old', { _id: 'same' })])
  const second = build([feat('new', 'New', { _id: 'same' })], { previousEntries: entriesOf(first) })
  assert.deepEqual(aliasesOf(second), [{ category: 'alias', kind: 'id', from: 'feat:old', to: ['feat:new'] }])
  const third = build([feat('newer', 'Newer', { _id: 'same' })], { previousEntries: entriesOf(second) })
  assert.deepEqual(aliasesOf(third), [
    { category: 'alias', kind: 'id', from: 'feat:new', to: ['feat:newer'] },
    { category: 'alias', kind: 'id', from: 'feat:old', to: ['feat:newer'] },
  ])
})

test('an entry that left the bundle needs a hand-authored alias, or is reported as gone', () => {
  const previousEntries = entriesOf(build([feat('old', 'Old')]))
  const docs = [feat('new', 'New')]
  assert.deepEqual(build(docs, { previousEntries }).report.gone, ['feat:old'])
  const ids = (rows) => ({ previousEntries, handAuthored: { corrections: [], tables: [], ids: rows } })
  const row = { from: 'feat:old', to: 'feat:new', reason: 'merged' }
  const bundle = build(docs, ids([row]))
  assert.deepEqual(bundle.report.gone, [])
  assert.deepEqual(aliasesOf(bundle), [{ category: 'alias', kind: 'id', from: 'feat:old', to: ['feat:new'] }])
  assert.throws(() => build(docs, ids([{ ...row, to: 'feat:typo' }])), /feat:typo/)
  assert.throws(() => build(docs, ids([{ ...row, from: 'feat:new' }])), /feat:new/)
  assert.throws(() => build(docs, ids([{ ...row, reason: '' }])), /reason/)
})
