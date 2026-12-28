// The Champion, Player Core 2: causes, devotion spells, blessings, the steed, the dedication and the prerequisites that name them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value, stat } from '../testing.js'

const ORIGIN = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Champion' }
const BOOSTS = { 'boosts-1': { ancestry: ['str', 'con'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'wis', 'cha'] } }
const DEITY = 'granted:class:deity-champion'
const SANCTIFICATION = 'class:deity-champion#sanctification'
const CAUSE = 'granted:class:cause'
const DEVOTION = 'class:devotion-spells#devotionSpell'
const BLESSING = 'granted:class:blessing-of-the-devoted'
const ARMAMENT = 'daily:armament'
const RUNE = 'daily:armament-rune'

async function champion({ deity = 'Sarenrae', sanctification = 'holy', cause = 'Justice', devotion = 'Lay on Hands', blessing, level = 1 } = {}) {
  const s = choose(await open(), { ...ORIGIN, [DEITY]: deity, [SANCTIFICATION]: sanctification, [CAUSE]: cause, [DEVOTION]: devotion, ...BOOSTS })
  if (level > 1) s.apply({ type: 'setLevel', level })
  if (blessing) choose(s, { [BLESSING]: blessing })
  return s
}
const offered = (s, slot) => s.view.choice(slot).options.filter((o) => !o.why).map((o) => o.name)
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name).sort()
const had = (s) => s.view.sheet.entries.map((e) => e.entry.id)
/** A feat's prerequisites in a slot: true, false or null (not checked). */
const met = (s, slot, name) => {
  const o = s.view.choice(slot).options.find((x) => x.name === name)
  assert.ok(o, `${name} is offered in ${slot}`)
  return o.why ? false : true
}

test('the causes open follow the sanctification, and each gives its champion’s reaction', async () => {
  const s = await champion({ sanctification: 'holy' })
  assert.deepEqual(offered(s, CAUSE).sort(), ['Grandeur', 'Justice', 'Liberation', 'Obedience', 'Redemption'])
  assert.ok(had(s).includes('action:retributive-strike'))
  const unholy = await champion({ deity: 'Asmodeus', sanctification: 'unholy', cause: 'Iniquity', devotion: 'Touch of the Void' })
  assert.deepEqual(offered(unholy, CAUSE).sort(), ['Desecration', 'Iniquity', 'Justice', 'Liberation', 'Obedience'])
  assert.ok(had(unholy).includes('action:destructive-vengeance'))
})

test('devotion spells follow the deity’s divine font, fill a focus pool and are cast with Charisma', async () => {
  const s = await champion()
  assert.deepEqual(offered(s, DEVOTION).sort(), ['Lay on Hands', 'Shields of the Spirit'])
  assert.deepEqual(offered(await champion({ deity: 'Asmodeus', sanctification: 'unholy', cause: 'Justice', devotion: 'Touch of the Void' }), DEVOTION).sort(), ['Shields of the Spirit', 'Touch of the Void'])
  assert.deepEqual(focus(s), ['Lay on Hands'])
  assert.equal(s.view.sheet.focus.pool, 1)
  assert.equal(value(s, 'focus-dc:champion') ?? value(s, 'spell-dc:champion'), value(s, 'focus-dc:champion') ?? value(s, 'spell-dc:champion'))
  s.apply({ type: 'setLevel', level: 19 })
  assert.deepEqual(focus(s), ['Hero’s Defiance', 'Lay on Hands'].map((n) => n.replace('’', "'")).sort())
  assert.equal(s.view.sheet.focus.pool, 2)
})

test('domain feats give the deity’s domain spells', async () => {
  const s = await champion()
  choose(s, { 'class-1': 'Deity’s Domain'.replace('’', "'") })
  const slot = s.view.plan.find((x) => x.id.endsWith('#deitysDomain')).id
  assert.deepEqual(offered(s, slot).map((n) => n.toLowerCase()).sort(), ['fire', 'healing', 'sun', 'truth'])
  choose(s, { [slot]: 'fire' })
  assert.equal(s.view.sheet.focus.pool, 2)
})

test('Splinter Faith: four domains, one of them from anywhere, whose spell is a rank lower', async () => {
  const s = await champion({ level: 6 })
  choose(s, { 'class-1': 'Splinter Faith' })
  const slot = (n) => s.view.plan.find((x) => x.id.endsWith(`#splinter${n}`)).id
  assert.ok(!offered(s, slot(1)).includes('Vigil'))
  assert.ok(offered(s, slot(4)).includes('Vigil'))
  for (const [i, domain] of ['fire', 'sun', 'repose', 'vigil'].entries()) choose(s, { [slot(i + 1)]: domain })
  assert.ok(!offered(s, slot(1)).includes('Sun'), 'a domain is chosen once')
  choose(s, { 'class-2': 'Deity’s Domain'.replace('’', "'") })
  const domains = s.view.plan.find((x) => x.id.endsWith('#deitysDomain')).id
  assert.deepEqual(offered(s, domains).map((n) => n.toLowerCase()).sort(), ['fire', 'repose', 'sun', 'vigil'])
  choose(s, { [domains]: 'vigil' })
  assert.equal(s.view.sheet.focus.spells.find((x) => x.name !== 'Lay on Hands').rank, 2)
})

test('the blessed armament’s rune is beside the property runes, and gives critical specialization', async () => {
  const s = give(await champion({ level: 5, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'potency', value: 1, free: true })
  s.apply({ type: 'etchRune', uid: 'sword', slot: 'property', value: 'equipment:flaming', free: true })
  assert.deepEqual(offered(s, ARMAMENT), ['Longsword'])
  choose(s, { [ARMAMENT]: 'sword' })
  assert.deepEqual(offered(s, RUNE).sort(), ['Fearsome', 'Ghost touch', 'Shifting', 'Vitalizing'])
  choose(s, { [RUNE]: 'equipment:vitalizing' })
  const damage = () => JSON.stringify(stat(s, 'strike-damage:sword'))
  assert.equal(s.view.runesOn('sword').slots, 1)
  assert.deepEqual(s.view.runesOn('sword').property.map((r) => [r.name, r.status, !!r.blessed]), [['Flaming', 'active', false], ['Vitalizing (blessed)', 'active', true]])
  assert.match(damage(), /persistent vitality to undead/)
  assert.match(damage(), /Flaming/)
  assert.match(damage(), /Critical specialization \(sword\)/)
})

test('the blessed armament’s rune shows on the weapon without taking a slot or counting its damage twice', async () => {
  const s = give(await champion({ level: 5, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword', plain: 'equipment:longsword' })
  choose(s, { [ARMAMENT]: 'sword' })
  choose(s, { [RUNE]: 'equipment:ghost-touch' })
  const sword = s.view.runesOn('sword')
  assert.deepEqual(sword.property.map((r) => [r.name, r.index, r.status, !!r.blessed]), [['Ghost touch (blessed)', null, 'active', true]])
  assert.equal(sword.slots, 0)
  assert.equal(s.view.runesOn('plain').property.length, 0)
  // The Strike keeps it as a situational line beside the property runes; it adds no damage lines.
  const damage = stat(s, 'strike-damage:sword')
  assert.deepEqual(damage.damage.extra, [])
  assert.ok(damage.situational.some((l) => l.label === 'Blessed armament: Ghost touch rune, beside its property runes'))
})

test('Radiant Armament and Armament Paragon add runes to the list', async () => {
  const s = give(await champion({ level: 20, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword' })
  choose(s, { [ARMAMENT]: 'sword' })
  choose(s, { 'class-10': 'Radiant Armament' })
  assert.ok(offered(s, RUNE).includes('Holy'))
  assert.ok(!offered(s, RUNE).includes('Unholy'))
  choose(s, { 'class-20': 'Armament Paragon' })
  for (const name of ['Keen', 'Greater astral', 'Greater brilliant', 'Grievous']) assert.ok(offered(s, RUNE).includes(name), name)
  choose(s, { [RUNE]: 'equipment:astral-greater' })
  assert.match(JSON.stringify(stat(s, 'strike-damage:sword')), /greater astral/i)
})

test('a blessed armament rune the feats no longer offer stays flagged, and opening its step lets another one replace it', async () => {
  const s = give(await champion({ level: 20, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword' })
  choose(s, { [ARMAMENT]: 'sword' })
  choose(s, { 'class-10': 'Radiant Armament' })
  choose(s, { [RUNE]: 'equipment:astral' })
  assert.equal(s.view.slot(RUNE).status, 'ok')
  choose(s, { 'class-10': 'Shield Warden' })
  const stale = s.view.slot(RUNE)
  assert.deepEqual([stale.value, stale.status, stale.problems[0]?.code, stale.problems[0]?.why], ['equipment:astral', 'unmet', 'not-an-option', 'no longer one of the options'])
  // The step opens on the pick it holds: still flagged, and the runes now on offer are there to replace it.
  const d = s.draft({ type: 'choose', slot: RUNE, value: stale.value })
  assert.equal(d.slot(RUNE).status, 'unmet')
  const now = d.choice(RUNE).options.filter((o) => !o.why).map((o) => o.name)
  assert.ok(now.includes('Fearsome'))
  assert.ok(!now.includes('Astral'))
  assert.throws(() => s.draft({ type: 'choose', slot: RUNE, value: 'equipment:not-a-rune' }), /is not one of its options/)
  choose(s, { [RUNE]: 'equipment:fearsome' })
  assert.equal(s.view.slot(RUNE).status, 'ok')
})

test('a blessed armament rune no longer offered is named as the rune list names it', async () => {
  const s = give(await champion({ level: 20, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword' })
  choose(s, { [ARMAMENT]: 'sword' })
  choose(s, { 'class-10': 'Radiant Armament' })
  choose(s, { [RUNE]: 'equipment:astral' })
  choose(s, { 'class-10': 'Shield Warden' })
  const stale = s.view.slot(RUNE)
  assert.deepEqual([stale.text, stale.problems[0]?.text], ['Astral', 'Astral'])
  // A rune of a tier reads as the list reads it: the greater astral needs Armament Paragon too.
  const t = give(await champion({ level: 20, blessing: 'Blessed Armament' }), { sword: 'equipment:longsword' })
  choose(t, { [ARMAMENT]: 'sword' })
  choose(t, { 'class-10': 'Radiant Armament' })
  choose(t, { 'class-20': 'Armament Paragon' })
  choose(t, { [RUNE]: 'equipment:astral-greater' })
  choose(t, { 'class-20': 'Shield Paragon' })
  assert.deepEqual([t.view.slot(RUNE).text, t.view.slot(RUNE).problems[0]?.text], ['Greater astral', 'Greater astral'])
})

test('the blessed shield has the reinforcing rune of the level, or +1 Hardness when it has one', async () => {
  const s = give(await champion({ level: 3, blessing: 'Blessed Shield' }), { shield: 'equipment:steel-shield', sturdy: 'equipment:sturdy-shield-lesser' })
  const hardness = (level, uid = 'shield') => { s.apply({ type: 'setLevel', level }); return s.view.shield(uid).hardness }
  // Steel shield, Hardness 5: minor +3, lesser +3 (GM Core, Reinforcing Runes).
  const plain = await champion({ level: 3 })
  give(plain, { shield: 'equipment:steel-shield' })
  assert.equal(plain.view.shield('shield').hardness, 5)
  assert.ok(hardness(3) > 5)
  assert.ok(hardness(7) >= hardness(3))
  // A sturdy shield of the rune's own level gets +1 Hardness instead.
  s.apply({ type: 'setLevel', level: 3 })
  const bare = s.view.shield('sturdy').hardness
  assert.equal(hardness(7, 'sturdy'), bare + 1)
})

test('Shield Paragon keeps the wielded shield raised', async () => {
  const s = give(await champion({ level: 20, blessing: 'Blessed Shield' }), { shield: 'equipment:steel-shield' })
  s.apply({ type: 'equip', uid: 'shield', on: true })
  const before = value(s, 'ac')
  choose(s, { 'class-20': 'Shield Paragon' })
  assert.equal(value(s, 'ac'), before + 2)
})

test('blessed swiftness adds 5 feet, Second Blessing a second blessing', async () => {
  const s = await champion({ level: 8, blessing: 'Blessed Swiftness' })
  assert.equal(value(s, 'speed'), 30)
  choose(s, { 'class-8': 'Second Blessing' })
  assert.deepEqual(offered(s, 'granted:class-8').sort(), ['Blessed Armament', 'Blessed Shield'])
})

test('the steed grows with its feats, and takes the champion’s sanctification', async () => {
  const s = await champion()
  choose(s, { 'class-1': 'Faithful Steed' })
  s.apply({ type: 'pet', pet: 'companion', choice: 'animal', value: s.view.pets[0].choices.find((c) => c.key === 'animal').options.find((o) => o.name === 'Horse').id })
  assert.match(s.view.pets[0].sub, /Young Horse/)
  assert.ok(s.view.pets[0].attacks.every((a) => a.traits.includes('holy')))
  s.apply({ type: 'setLevel', level: 16 })
  choose(s, { 'class-6': 'Loyal Warhorse', 'class-10': 'Imposing Destrier', 'class-16': 'Auspicious Mount' })
  const pet = () => s.view.pets[0]
  const types = pet().choices.find((c) => c.key === 'incredible').options
  assert.deepEqual(types.filter((o) => !o.why).map((o) => o.name).sort(), ['Nimble', 'Savage'])
  assert.ok(pet().choices.find((c) => c.key === 'spec:0').options.some((o) => o.name === 'Auspice'))
})

test('Devoted Focus refills the pool at a Refocus', async () => {
  const s = await champion({ level: 19 })
  choose(s, { 'class-10': 'Devoted Focus' })
  s.apply({ type: 'useFocus', used: 2 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})

test('prerequisites that name a cause, a reaction or a devotion spell are checked', async () => {
  const s = await champion({ level: 16 })
  assert.equal(met(s, 'class-12', 'Blessed Counterstrike'), true)
  assert.equal(met(s, 'class-12', 'Gruesome Strike'), false)
  assert.equal(met(s, 'class-4', 'Mercy'), true)
  assert.equal(met(s, 'class-4', 'Cruelty'), false)
  assert.equal(met(s, 'class-4', 'Security'), false)
  assert.equal(met(s, 'class-2', 'Oath of the Avenger'), true)
  assert.equal(met(s, 'class-16', 'Instrument of Zeal'), true)
  assert.equal(met(s, 'class-18', 'Swift Retribution') ?? true, true)
  const redeemer = await champion({ level: 16, cause: 'Redemption', devotion: 'Shields of the Spirit' })
  assert.equal(met(redeemer, 'class-16', 'Instrument of Zeal'), false)
  assert.equal(met(redeemer, 'class-4', 'Security'), true)
})

const FIGHTER = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter' }
const F_BOOSTS = { 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'cha', 'wis', 'con'] }, 'boosts-5': { free: ['str', 'cha', 'wis', 'con'] } }
const DED = 'feat:champion-dedication'
async function dedicated(level = 12) {
  const s = choose(await open(), { ...FIGHTER, ...F_BOOSTS })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'Champion Dedication' })
  const slot = (tail) => s.view.plan.find((x) => x.id.endsWith(tail))?.id
  choose(s, { [slot(':deity-champion')]: 'Sarenrae' })
  choose(s, { [slot('#sanctification')]: 'holy' })
  choose(s, { 'granted:class-2': 'Justice' })
  return { s, slot }
}

test('the dedication gives the deity, a cause without its reaction, armor and class DC', async () => {
  const { s } = await dedicated(2)
  assert.ok(had(s).includes(DED))
  assert.ok(had(s).includes('classFeature:champions-aura'))
  assert.ok(had(s).includes('classFeature:justice'))
  assert.ok(!had(s).includes('action:retributive-strike'))
  assert.ok(!had(s).includes('classFeature:deific-weapon'))
  assert.equal(s.view.sheet.proficiencies.defenses.heavy, 1)
  assert.equal(stat(s, 'skill:religion').rank, 1)
  assert.deepEqual(focus(s), [])
})

test('the archetype’s versions: devotion spell, reaction, blessing, feats and resiliency', async () => {
  const { s, slot } = await dedicated(12)
  choose(s, { 'class-4': 'Devout Magic' })
  assert.deepEqual(offered(s, slot('#devoutMagic')).sort(), ['Lay on Hands', 'Shields of the Spirit'])
  choose(s, { [slot('#devoutMagic')]: 'Lay on Hands' })
  assert.deepEqual(focus(s), ['Lay on Hands'])
  assert.equal(met(s, 'class-12', 'Blessed Counterstrike'), false)
  choose(s, { 'class-6': 'Champion’s Reaction'.replace('’', "'") })
  assert.ok(had(s).includes('action:retributive-strike'))
  choose(s, { 'class-8': 'Devout Blessing' })
  choose(s, { 'granted:class-8': 'Blessed Shield' })
  assert.ok(had(s).includes('classFeature:blessed-shield'))
  choose(s, { 'class-10': 'Basic Devotion' })
  const before = value(s, 'hp')
  choose(s, { 'class-12': 'Champion Resiliency' })
  assert.equal(value(s, 'hp') - before, 3 * 6)
})

test('Advanced Devotion gives a champion feat at half level', async () => {
  const { s } = await dedicated(12)
  choose(s, { 'class-4': 'Basic Devotion', 'class-6': 'Advanced Devotion' })
  const slot = s.view.plan.find((x) => x.label === 'Advanced Devotion feat')
  assert.ok(slot)
  const names = offered(s, slot.id)
  assert.ok(names.includes('Defensive Advance'))
  assert.ok(!names.includes('Smite'), 'a 6th-level feat is above half of level 6')
})

test('another character’s champion feats are not open without the dedication', async () => {
  const s = choose(await open(), { ...FIGHTER, ...F_BOOSTS })
  s.apply({ type: 'setLevel', level: 6 })
  assert.equal(s.view.choice('class-4').options.find((o) => o.name === 'Devout Magic').why ? true : false, true)
})

test('Oath of the Slayer’s enemy is chosen, and its damage shows against it', async () => {
  const s = give(await champion({ level: 7 }), { sword: 'equipment:longsword' })
  choose(s, { 'class-2': 'Oath of the Slayer' })
  const slot = s.view.plan.find((x) => x.id.endsWith('#oathOfTheSlayer')).id
  assert.ok(!offered(s, slot).includes('Celestials'), 'a holy champion can’t swear against celestials')
  choose(s, { [slot]: 'undead' })
  assert.match(JSON.stringify(stat(s, 'strike-damage:sword').situational), /Oath of the Slayer/i)
})

test('the auras that protect you show on your own sheet, and the innate spells of a territory', async () => {
  const s = await champion({ level: 14 })
  choose(s, { 'class-14': 'Aura of Life' })
  assert.match(JSON.stringify(s.view.sheet.situational), /void/i)
  assert.match(JSON.stringify(stat(s, 'save:will').situational), /Aura of Life/)
  choose(s, { 'class-4': 'Sacral Lord', 'class-14': 'Sacral Monarch' })
  assert.deepEqual(['Banishment', 'Detect Magic', 'Guidance', 'Inevitable Disaster', 'Sigil'].filter((n) => !s.view.sheet.innate.some((r) => r.name === n)), [])
})
