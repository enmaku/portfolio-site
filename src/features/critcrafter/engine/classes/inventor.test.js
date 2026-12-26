// The Inventor beyond its ladder (Guns & Gears (Remastered) pg. 15-49): the innovations and their modifications, Overdrive and
// Offensive Boost, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, HUMAN_FIGHTER } from '../testing.js'
import { hero } from '../ladders/ladder.js'

const INNOVATION = 'granted:class:innovation'
const INITIAL = `granted:${INNOVATION}:initialModification`
const WEAPON = `granted:${INNOVATION}:weaponInnovation`
const SUIT = `granted:${INNOVATION}:armorInnovation`
const BREAKTHROUGH = 'granted:class:breakthrough-innovation'
const REVOLUTIONARY = 'granted:class:revolutionary-innovation'
const BOOST = 'class:offensive-boost#offensiveBoostDamage'

const inventor = async (kind, level = 1, choices = {}) => {
  const s = await hero({ class: 'Inventor', key: 'int', choices: { [INNOVATION]: `${kind} Innovation` } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const equip = (s, uid) => s.apply({ type: 'equip', uid, on: true })
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)
const lines = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const names = (s, slot) => s.view.choice(slot).options.filter((o) => o.status === 'ok').map((o) => o.name)
const resists = (s) => Object.fromEntries(s.view.sheet.defences.resistances.map((r) => [r.type, r.value]))
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)

test('a weapon innovation is offered the modifications its weapon can take, before it is owned', async () => {
  const sword = await inventor('Weapon', 7, { [WEAPON]: 'Longsword' })
  assert.ok(names(sword, INITIAL).includes('Entangling Form'))
  assert.ok(!names(sword, INITIAL).includes('Blunt Shot'))
  assert.ok(!names(sword, INITIAL).includes('Complex Simplicity'))
  assert.ok(names(sword, BREAKTHROUGH).includes('Aerodynamic Construction'))
  const bow = await inventor('Weapon', 7, { [WEAPON]: 'Shortbow' })
  assert.ok(names(bow, INITIAL).includes('Blunt Shot'))
  assert.ok(!names(bow, INITIAL).includes('Razor Prongs'))
  assert.ok(names(bow, BREAKTHROUGH).includes('Rope Shot'))
  const club = await inventor('Weapon', 1, { [WEAPON]: 'Club' })
  assert.ok(names(club, INITIAL).includes('Complex Simplicity'))
})

test('the modifications change the one item that is the innovation', async () => {
  const s = await inventor('Weapon', 9, { [WEAPON]: 'Longsword', [INITIAL]: 'Complex Simplicity' })
  give(s, { club: 'equipment:club' })
  const t = await inventor('Weapon', 9, { [WEAPON]: 'Club', [INITIAL]: 'Complex Simplicity', [BOOST]: 'fire' })
  give(t, { mine: 'equipment:club', spare: 'equipment:club' })
  equip(t, 'mine')
  assert.match(strike(t, 'mine').text, /^1d8.* \+ 1d6 fire$/)
  assert.match(strike(t, 'spare').text, /^1d6/)
  assert.doesNotMatch(strike(t, 'spare').text, /fire/)
  assert.match(strike(s, 'club').text, /^1d6/)
})

test('Enhanced Damage does not raise the die again over Complex Simplicity', async () => {
  const s = await inventor('Weapon', 15, { [WEAPON]: 'Club', [INITIAL]: 'Complex Simplicity', [REVOLUTIONARY]: 'Enhanced Damage' })
  give(s, { club: 'equipment:club' })
  assert.match(strike(s, 'club').text, /^\dd8/)
})

test('an advanced weapon innovation is as trained as a martial one', async () => {
  const s = await inventor('Weapon', 5, { [WEAPON]: 'Dwarven War Axe' })
  give(s, { sword: 'equipment:dwarven-war-axe' })
  assert.equal(stat(s, strike(s, 'sword').attack).rank, 2)
})

test('Overdrive adds Intelligence, more with each rank of it, while it lasts', async () => {
  for (const [level, crit, success] of [[1, 4, 2], [3, 5, 3], [7, 6, 4], [15, 8, 5]]) {
    const s = await inventor('Construct', level)
    give(s, { club: 'equipment:club' })
    const found = Object.fromEntries(lines(s, strike(s, 'club').damage).filter(([l]) => /^Overdrive/.test(l)))
    assert.deepEqual(found, { 'Overdrive (critical success)': crit, 'Overdrive (success)': success }, `level ${level}`)
  }
})

test('an armor innovation resists while worn, and heavy construction makes a power suit heavy and trained', async () => {
  const s = await inventor('Armor', 7, { [SUIT]: 'Power Suit', [INITIAL]: 'Metallic Reactance', [BREAKTHROUGH]: 'Dense Plating' })
  give(s, { suit: 'equipment:power-suit' })
  assert.deepEqual(resists(s), {})
  equip(s, 'suit')
  assert.deepEqual(resists(s), { acid: 6, electricity: 6, slashing: 3 })
  const h = await inventor('Armor', 7, { [SUIT]: 'Power Suit', [BREAKTHROUGH]: 'Heavy Construction' })
  give(h, { suit: 'equipment:power-suit' })
  equip(h, 'suit')
  assert.equal(stat(h, 'ac').rank, 1)
  // Speed -10 for heavy armor, without the Strength to shed it.
  assert.equal(stat(h, 'speed').value, 15)
})

test('the armor modifications are offered by suit, and the later ones build on the earlier', async () => {
  const s = await inventor('Armor', 15, { [SUIT]: 'Subterfuge Suit', [INITIAL]: 'Speed Boosters' })
  assert.ok(!names(s, BREAKTHROUGH).includes('Heavy Construction'))
  assert.ok(names(s, BREAKTHROUGH).includes('Hyper Boosters'))
  assert.ok(names(s, REVOLUTIONARY).includes('Hyper Boosters'))
  assert.ok(!names(s, REVOLUTIONARY).includes('Perfect Fortification'))
})

test('Incredible Resistance raises the one breakthrough chosen', async () => {
  const s = await inventor('Armor', 15, { [SUIT]: 'Power Suit', [BREAKTHROUGH]: 'Dense Plating', 'class-8': 'Manifold Modifications' })
  choose(s, { [REVOLUTIONARY]: 'Incredible Resistance' })
  choose(s, { [`${REVOLUTIONARY}#incredibleResistance`]: 'Dense Plating' })
  give(s, { suit: 'equipment:power-suit' })
  equip(s, 'suit')
  assert.equal(resists(s).slashing, 15)
})

test('the feats naming an innovation or a modification check it', async () => {
  const s = await inventor('Construct', 20)
  assert.equal(option(s, 'class-20', 'Full Automation').status, 'ok')
  assert.equal(option(s, 'class-14', 'No! No! I Created You!').status, 'ok')
  assert.equal(option(s, 'class-20', 'Devastating Weaponry').status, 'unmet')
  assert.equal(option(s, 'class-20', 'Negate Damage').status, 'unmet')
  assert.equal(option(s, 'class-14', 'Manifold Modifications').status, 'ok')
  assert.equal(option(s, 'class-16', 'Paragon Companion').status, 'unmet')
})

test('the dedication gives an innovation with no modification, no Explode and no Overdrive', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['int'], class: ['str'], free: ['str', 'int', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level: 16 })
  choose(s, { 'class-2': 'Inventor Dedication' })
  choose(s, { 'granted:class-2': 'Construct Innovation' })
  assert.ok(!has(s, 'action:explode') && !has(s, 'action:overdrive'))
  assert.equal(stat(s, 'class-dc:inventor')?.rank ?? 1, 1)
  const pet = () => s.view.pets.find((p) => p.kind === 'construct')
  assert.deepEqual(pet().choices.filter((c) => c.key.startsWith('mod:')), [])
  choose(s, { 'class-4': 'Brilliant Crafter', 'class-6': 'Explosion', 'class-8': 'Basic Modification' })
  assert.ok(has(s, 'action:explode'))
  assert.equal(stat(s, 'skill:crafting').rank, 4)
  assert.deepEqual(pet().choices.filter((c) => c.key.startsWith('mod:')).map((c) => c.key), ['mod:initial'])
})

test('Basic Modification gives a weapon or armor innovation of the archetype a modification', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['int'], class: ['str'], free: ['str', 'int', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level: 8 })
  choose(s, { 'class-2': 'Inventor Dedication' })
  choose(s, { 'granted:class-2': 'Weapon Innovation' })
  choose(s, { 'granted:granted:class-2:weaponInnovation': 'Longsword', 'class-4': 'Basic Breakthrough', 'class-8': 'Basic Modification' })
  const slot = s.view.plan.find((x) => x.id.startsWith('granted:class-8'))
  assert.ok(names(s, slot.id).includes('Razor Prongs'))
  choose(s, { [slot.id]: 'Razor Prongs' })
  assert.ok(has(s, 'classFeature:razor-prongs'))
})

test('Advanced Breakthrough brings an inventor feat of up to half the level', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['int'], class: ['str'], free: ['str', 'int', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level: 8 })
  choose(s, { 'class-2': 'Inventor Dedication', 'class-4': 'Basic Breakthrough', 'class-8': 'Advanced Breakthrough' })
  const slot = s.view.plan.find((x) => x.label === 'Advanced Breakthrough feat')
  assert.ok(names(s, slot.id).includes('Collapse Armor') || names(s, slot.id).includes('Haphazard Repair'))
  assert.ok(!names(s, slot.id).includes('Megavolt'))
})

test('Dual-Form Weapon asks for the second weapon', async () => {
  const s = await inventor('Weapon', 4, { [WEAPON]: 'Longsword', 'class-4': 'Dual-Form Weapon' })
  const slot = s.view.plan.find((x) => x.id.startsWith('class-4') && x.id !== 'class-4')
  assert.ok(option(s, slot.id, 'Shortbow'))
})

test('Visual Fidelity gives darkvision and sight of the invisible', async () => {
  const s = await inventor('Armor', 6, { 'class-6': 'Visual Fidelity' })
  assert.deepEqual(s.view.sheet.senses.map((x) => x.type).sort(), ['darkvision', 'see-invisibility'])
})
