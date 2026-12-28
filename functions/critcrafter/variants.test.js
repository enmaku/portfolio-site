'use strict'
// Names Foundry disambiguates with a suffix ("Tusks (Orc)") and Pathbuilder writes bare ("Tusks").
const test = require('node:test')
const assert = require('node:assert/strict')
const { entry, memoryStore } = require('./test/memoryStore')
const { syntheticBuild } = require('./test/builds')
const { createResolver } = require('./resolve')
const { buildSheetFor } = require('./assemble')

const feat = (name) => entry('feat', name)

const CORPUS = [
  'Counterspell (Prepared)', 'Counterspell (Spontaneous)',
  'Trample (Centaur)', 'Trample (Sarangay)',
  'Tusks (Orc)', 'Tusks (Half-Orc)',
  'Irrepressible (Halfling)', 'Irrepressible (Nephilim)',
  'Tumble Behind (Rogue)', 'Tumble Behind (Swashbuckler)',
  'Mature Animal Companion (Druid)', 'Mature Animal Companion (Ranger)',
  'Specialized Companion (Animal Trainer)', 'Specialized Companion (Druid)', 'Specialized Companion (Ranger)',
].map(feat)

const caster = (spellcastingType, innate = false) => ({ name: 'C', magicTradition: 'arcane', spellcastingType, innate })
const feats = (...names) => names.map((n) => (Array.isArray(n) ? n : [n, null, 'Class Feat', 2]))

/** The corpus name the bare feat resolved to, or null when it stayed unmatched. */
async function resolved(name, overrides, { resolver = createResolver({ store: memoryStore(CORPUS) }) } = {}) {
  const build = syntheticBuild({ ...overrides, feats: feats(name, ...(overrides.feats || [])) })
  const sheet = await buildSheetFor(build, { resolver })
  const entries = [...sheet.actions.groups, ...sheet.features.groups].flatMap((g) => g.entries)
  const found = entries.find((e) => e.name === name)
  const missed = sheet.warnings.some((w) => w.code === 'name_unmatched' && w.detail.includes(`"${name}"`))
  assert.equal(missed, found.rules === null, 'a miss is warned, a match is not')
  return found.rules ? found.rules.html.replace(/<p>| text\.<\/p>/g, '') : null
}

test('the class picks the variant', async () => {
  assert.equal(await resolved('Tumble Behind', { class: 'Rogue' }), 'Tumble Behind (Rogue)')
  assert.equal(await resolved('Tumble Behind', { class: 'Swashbuckler' }), 'Tumble Behind (Swashbuckler)')
  assert.equal(await resolved('Mature Animal Companion', { class: 'Ranger' }), 'Mature Animal Companion (Ranger)')
  assert.equal(await resolved('Specialized Companion', { class: 'Druid' }), 'Specialized Companion (Druid)')
})

test('a second class, by dual class or dedication, leaves the name unmatched', async () => {
  assert.equal(await resolved('Tumble Behind', { class: 'Rogue', dualClass: 'Swashbuckler' }), null)
  assert.equal(await resolved('Tumble Behind', { class: 'Rogue', feats: ['Swashbuckler Dedication'] }), null)
  assert.equal(await resolved('Specialized Companion', { class: 'Druid', feats: ['Animal Trainer Dedication'] }), null)
})

test('a dedication picks the variant when the class has none', async () => {
  assert.equal(await resolved('Specialized Companion', { class: 'Fighter', feats: ['Animal Trainer Dedication'] }), 'Specialized Companion (Animal Trainer)')
})

test('no matching class leaves the name unmatched', async () => {
  assert.equal(await resolved('Tumble Behind', { class: 'Fighter' }), null)
})

test('the ancestry or versatile heritage picks the variant', async () => {
  assert.equal(await resolved('Trample', { ancestry: 'Centaur' }), 'Trample (Centaur)')
  assert.equal(await resolved('Trample', { ancestry: 'Sarangay' }), 'Trample (Sarangay)')
  assert.equal(await resolved('Tusks', { ancestry: 'Orc', heritage: 'Hold-Scarred Orc' }), 'Tusks (Orc)')
  assert.equal(await resolved('Irrepressible', { ancestry: 'Halfling' }), 'Irrepressible (Halfling)')
  assert.equal(await resolved('Irrepressible', { ancestry: 'Human', heritage: 'Nephilim' }), 'Irrepressible (Nephilim)')
  assert.equal(await resolved('Irrepressible', { ancestry: 'Human', heritage: 'Aasimar' }), 'Irrepressible (Nephilim)')
})

test('Adopted Ancestry counts as an ancestry', async () => {
  const adopted = ['Adopted Ancestry', 'Halfling', 'General Feat', 1]
  assert.equal(await resolved('Irrepressible', { ancestry: 'Human', feats: [adopted] }), 'Irrepressible (Halfling)')
})

test('two ancestries that both fit leave the name unmatched', async () => {
  assert.equal(await resolved('Irrepressible', { ancestry: 'Halfling', heritage: 'Nephilim' }), null)
  // A dromaar takes orc feats as well as dromaar (half-orc) ones.
  assert.equal(await resolved('Tusks', { ancestry: 'Human', heritage: 'Dromaar' }), null)
  assert.equal(await resolved('Tusks', { ancestry: 'Human', heritage: 'Half-Orc' }), null)
})

test('the caster type picks the variant; innate casters do not count', async () => {
  assert.equal(await resolved('Counterspell', { class: 'Wizard', spellCasters: [caster('prepared'), caster('spontaneous', true)] }), 'Counterspell (Prepared)')
  assert.equal(await resolved('Counterspell', { class: 'Sorcerer', spellCasters: [caster('spontaneous'), caster('prepared', true)] }), 'Counterspell (Spontaneous)')
  assert.equal(await resolved('Counterspell', { class: 'Wizard', spellCasters: [caster('prepared'), caster('spontaneous')] }), null)
  assert.equal(await resolved('Counterspell', { class: 'Fighter' }), null)
})

test('one character’s context never answers for the next on a warm instance', async () => {
  const resolver = createResolver({ store: memoryStore(CORPUS) })
  assert.equal(await resolved('Tumble Behind', { class: 'Rogue' }, { resolver }), 'Tumble Behind (Rogue)')
  assert.equal(await resolved('Tumble Behind', { class: 'Swashbuckler' }, { resolver }), 'Tumble Behind (Swashbuckler)')
  assert.equal(await resolved('Tumble Behind', { class: 'Fighter' }, { resolver }), null)
})
