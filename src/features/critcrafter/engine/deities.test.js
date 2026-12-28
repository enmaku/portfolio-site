// The deity table (scripts/critcrafter-hand-authored/tables/deities.json) as the engine uses it. Expected values: Player Core,
// each deity's Devotee Benefits and the cleric's "Deity" and "Divine Font" class features.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give } from './testing.js'

const DEITY = 'granted:class:deity-cleric'
const made = async (deity) => {
  const session = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Cleric' })
  return choose(session, deity ? { [DEITY]: deity } : {})
}
const rank = (session, skill) => session.view.build.at(session.view.level).skills[skill]

test('a cleric picks one of the twenty deities', async () => {
  const session = await made()
  const names = session.view.choice(DEITY).options.map((o) => o.name)
  assert.equal(names.length, 20)
  assert.ok(names.includes('Abadar') && names.includes('Zon-Kuthon'))
})

test("the deity trains its divine skill and the cleric's favored weapon", async () => {
  const session = give(await made('Abadar'), { bow: 'equipment:crossbow', axe: 'equipment:battle-axe' })
  assert.equal(rank(session, 'society'), 1)
  assert.equal(session.view.rankWith('equipment:crossbow').rank, 1)
  const session2 = await made('Sarenrae')
  assert.equal(rank(session2, 'medicine'), 1)
  assert.equal(session2.view.rankWith('equipment:scimitar').rank, 1) // martial, which a cleric has no training in
  assert.equal(session2.view.rankWith('equipment:longsword').rank, 0)
})

test("the deity limits the font and the sanctification", async () => {
  const session = await made('Sarenrae') // heal only; can be holy
  const font = session.view.choice('class:divine-font#divineFont').options
  assert.deepEqual(font.filter((o) => !o.why).map((o) => o.id), ['heal'])
  const sanctify = session.view.choice('class:deity-cleric#sanctification').options
  assert.deepEqual(sanctify.filter((o) => !o.why).map((o) => o.id), ['holy', 'none'])
  choose(session, { 'class:deity-cleric#sanctification': 'holy' })
  assert.ok(session.view.sheet.traits.includes('holy'))
})

test('Shelyn grants one of two skills', async () => {
  const session = await made('Shelyn')
  const slot = `${DEITY}#skill`
  assert.deepEqual(session.view.choice(slot).options.map((o) => o.id), ['crafting', 'performance'])
  choose(session, { [slot]: 'performance' })
  assert.equal(rank(session, 'performance'), 1)
  assert.equal(rank(session, 'crafting'), 0)
})

test("the character's deity says what it grants", async () => {
  const session = await made('Pharasma')
  const deity = session.view.deity
  assert.equal(deity.name, 'Pharasma')
  assert.equal(deity.from, 'class')
  assert.deepEqual(deity.domains.primary, ['death', 'fate', 'healing', 'knowledge'])
  assert.deepEqual(deity.spells.map((s) => [s.rank, s.name]), [[1, 'Mindlink'], [3, 'Ghostly Weapon'], [4, 'Vision of Death']])
})

test('a domain feat offers the domains of the deity', async () => {
  const session = choose(await made('Pharasma'), { 'granted:class:doctrine': 'Cloistered Cleric' })
  const slot = session.view.plan.find((s) => s.id.endsWith('#domainInitiate'))
  assert.deepEqual(session.view.choice(slot.id).options.map((o) => o.name), ['Death', 'Fate', 'Healing', 'Knowledge'])
})

test('without a class that needs one, the deity comes from the details and gives no benefits', async () => {
  const session = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter' })
  assert.equal(session.view.deity, null)
  session.apply({ type: 'setDetails', details: { deity: 'torag' } })
  assert.equal(session.view.deity.name, 'Torag')
  assert.equal(session.view.deity.from, 'details')
  assert.equal(rank(session, 'crafting'), 0)
  session.apply({ type: 'setDetails', details: { deity: 'A god of my own' } })
  assert.equal(session.view.deity, null)
})

const checksOf = (session, slot, feat) => session.view.choice(slot).options.find((o) => o.name === feat).checks.map((c) => c.ok)

test('prerequisites about the deity are checked', async () => {
  const session = await made('Torag') // harm or heal: heal only for Torag, holy can
  choose(session, { 'class:divine-font#divineFont': 'heal' })
  const feat = 'class-2'
  assert.deepEqual(checksOf(session, feat, 'Versatile Font'), [true, false])
  const nethys = await made('Nethys')
  choose(nethys, { 'class:divine-font#divineFont': 'heal' })
  assert.deepEqual(checksOf(nethys, feat, 'Versatile Font'), [true, true])
})

test('a prerequisite about a deity is not checked until there is one', async () => {
  const session = choose(await open(), { class: 'Fighter' })
  session.apply({ type: 'setLevel', level: 4 })
  const feat = () => session.view.choice('class-2') && checksOf(session, 'general-3', 'Pilgrim\'s Token')
  assert.deepEqual(feat(), [false, null]) // untrained in Religion
  session.apply({ type: 'setDetails', details: { deity: 'Desna' } })
  assert.deepEqual(feat(), [false, true])
})

test("Irori's favored weapon is the fist, with its ordinary Strike", async () => {
  const session = await made('Irori')
  const [fist] = session.view.sheet.strikes
  assert.equal(fist.name, 'Fist')
  assert.match(fist.text, /1d4/)
})

test('a sanctified champion has the trait, and the choice is called by its name', async () => {
  const session = choose(await open(), { ancestry: 'Human', class: 'Champion', 'granted:class:deity-champion': 'Sarenrae' })
  assert.equal(session.view.slot('class:deity-champion#sanctification').label, 'Sanctification')
  choose(session, { 'class:deity-champion#sanctification': 'holy' })
  assert.ok(session.view.sheet.traits.includes('holy'))
  assert.equal(rank(session, 'medicine'), 1)
})

test('a domain the new deity does not offer stays flagged, can be drafted as it is, and is replaced with the new options', async () => {
  const session = choose(await made('Abadar'), { 'granted:class:doctrine': 'Cloistered Cleric' })
  const slot = session.view.plan.find((s) => s.id.endsWith('#domainInitiate'))
  choose(session, { [slot.id]: 'Cities' })
  const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name)
  assert.deepEqual(focus(session), ['Face in the Crowd'])
  choose(session, { [DEITY]: 'Arazni' })
  const stale = session.view.slot(slot.id)
  assert.deepEqual([stale.text, stale.status, stale.problems[0]?.code], ['cities', 'unmet', 'not-an-option'])
  assert.deepEqual(focus(session), ['Face in the Crowd'], 'the old domain focus spell stays until the pick is replaced')
  const d = session.draft({ type: 'choose', slot: slot.id, value: stale.value })
  assert.equal(d.slot(slot.id).status, 'unmet')
  assert.deepEqual(d.choice(slot.id).options.map((o) => o.name), ['Confidence', 'Freedom', 'Pain', 'Protection'])
  choose(session, { [slot.id]: 'Confidence' })
  assert.equal(session.view.slot(slot.id).status, 'ok')
  assert.deepEqual(focus(session), ['Veil of Confidence'])
})
