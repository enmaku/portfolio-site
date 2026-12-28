// The Inventor beyond its ladder (Guns & Gears (Remastered) pg. 15-49): the innovations and their modifications, Overdrive and
// Offensive Boost, the multiclass archetype and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, HUMAN_FIGHTER } from '../testing.js'
import { character } from '../ladders/ladder.js'

const INNOVATION = 'granted:class:innovation'
const INITIAL = `granted:${INNOVATION}:initialModification`
const WEAPON = `granted:${INNOVATION}:weaponInnovation`
const SUIT = `granted:${INNOVATION}:armorInnovation`
const BREAKTHROUGH = 'granted:class:breakthrough-innovation'
const REVOLUTIONARY = 'granted:class:revolutionary-innovation'
const BOOST = 'class:offensive-boost#offensiveBoostDamage'

const inventor = async (kind, level = 1, choices = {}) => {
  const s = await character({ class: 'Inventor', key: 'int', choices: { [INNOVATION]: `${kind} Innovation` } })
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
  assert.match(strike(s, 'i1').text, /^\dd8/)
})

test('an advanced weapon innovation is as trained as a martial one', async () => {
  const s = await inventor('Weapon', 5, { [WEAPON]: 'Dwarven War Axe' })
  assert.equal(stat(s, strike(s, 'i1').attack).rank, 2)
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

// Dual-Form Weapon (Guns & Gears (Remastered) pg. 26).
const SECOND = 'class-4#secondConfiguration'
const second = (what) => `class-4#second:${what}Modification`
const dualForm = async (first, other, level, choices = {}) => {
  const s = await inventor('Weapon', level, { [WEAPON]: first, 'class-4': 'Dual-Form Weapon' })
  choose(s, { [SECOND]: other, ...choices })
  // The tests name the weapon themselves, in place of the one the choice gave.
  s.apply({ type: 'removeItem', uid: 'i1' })
  return give(s, { weapon: `equipment:${first.toLowerCase()}` })
}
const offered = (s, slot) => s.view.choice(slot).options.filter((o) => !o.why).map((o) => o.name)
const form = (s, id) => s.apply({ type: 'chooseForItem', uid: 'weapon', flag: 'configuration', value: `equipment:${id}` })
const gearOf = (s) => s.view.gear.find((g) => g.uid === 'weapon')

test('the second configuration takes its own set of modifications, one for each the innovation has', async () => {
  const s = await dualForm('Longsword', 'Shortbow', 15)
  const steps = s.view.plan.filter((x) => x.id.startsWith('class-4#second:')).map((x) => [x.id.split(':')[1], x.level])
  assert.deepEqual(steps, [['initialModification', 4], ['breakthroughModification', 7], ['revolutionaryModification', 15]])
  assert.ok(offered(s, second('initial')).includes('Blunt Shot'))
  assert.ok(!offered(s, second('initial')).includes('Razor Prongs'))
  assert.ok(offered(s, second('breakthrough')).includes('Rope Shot'))
  choose(s, { [second('initial')]: 'Blunt Shot' })
  assert.ok(!offered(s, second('breakthrough')).includes('Blunt Shot'))
})

test('the one item is whichever configuration is chosen, each with its own modifications and the innovation benefits', async () => {
  const s = await dualForm('Longsword', 'Club', 9, { [INITIAL]: 'Razor Prongs', [second('initial')]: 'Complex Simplicity', [BOOST]: 'fire' })
  equip(s, 'weapon')
  assert.deepEqual(s.view.itemChoices('weapon').map((c) => [c.flag, c.value]), [['configuration', 'equipment:longsword']])
  assert.match(strike(s, 'weapon').text, /^1d8.* slashing.* \+ 1d6 fire$/)
  assert.ok(gearOf(s).entry.system.traits.value)
  assert.ok(s.view.entry('equipment:longsword'))
  form(s, 'club')
  assert.equal(gearOf(s).name, 'Club')
  // Complex Simplicity steps the club's die up, and Offensive Boost stays with the innovation.
  assert.match(strike(s, 'weapon').text, /^1d8.* bludgeoning.* \+ 1d6 fire$/)
  form(s, 'longsword')
  assert.match(strike(s, 'weapon').text, /^1d8.* slashing/)
})

test('a modification of one configuration does nothing to the other', async () => {
  const s = await dualForm('Club', 'Longsword', 7, { [INITIAL]: 'Complex Simplicity', [second('initial')]: 'Razor Prongs' })
  assert.match(strike(s, 'weapon').text, /^1d8/)
  form(s, 'longsword')
  assert.match(strike(s, 'weapon').text, /^1d8/)
  const t = await dualForm('Longsword', 'Club', 7, { [INITIAL]: 'Razor Prongs' })
  form(t, 'club')
  assert.match(strike(t, 'weapon').text, /^1d6/)
})

test('a dual-form weapon weighs as its heavier form, keeps its runes and takes that form\'s hands', async () => {
  const s = await dualForm('Shortsword', 'Greatsword', 4)
  s.apply({ type: 'etchRune', uid: 'weapon', slot: 'potency', value: 1, free: true })
  const bulk = () => gearOf(s).entry.system.bulk.value
  assert.equal(bulk(), 2)
  equip(s, 'weapon')
  form(s, 'greatsword')
  assert.equal(bulk(), 2)
  assert.equal(gearOf(s).held, 2)
  assert.equal(s.view.runesOn('weapon').potency, 1)
  form(s, 'shortsword')
  assert.equal(gearOf(s).held, 1)
})

test('an advanced second weapon is as trained as a martial one only with Advanced Design in its own set', async () => {
  const s = await dualForm('Longsword', 'Dwarven War Axe', 5)
  form(s, 'dwarven-war-axe')
  assert.equal(stat(s, 'strike:weapon').rank, 0)
  choose(s, { [second('initial')]: 'Advanced Design' })
  assert.equal(stat(s, 'strike:weapon').rank, 2)
})

// The light mortar innovation (Battlecry! pg. 64, Munitions Master adjustments): hand-authored in tables/light-mortar.json.
const mortarStep = (what) => `granted:class:innovation#${what}Modification`
const picks = (s, slot) => s.view.choice(slot).options.filter((o) => !o.why).map((o) => o.name)
const mortar = (s) => s.view.sheet.strikes.find((x) => x.uid === 'light-mortar')

test('the light mortar offers its prose-only initial, breakthrough and revolutionary modifications', async () => {
  const s = await inventor('Light Mortar', 15)
  assert.equal(option(s, INNOVATION, 'Light Mortar Innovation').status, 'ok')
  const steps = s.view.plan.filter((p) => p.id.startsWith('granted:class:innovation#')).map((p) => [p.id.split('#')[1], p.level])
  assert.deepEqual(steps, [['initialModification', 1], ['breakthroughModification', 7], ['revolutionaryModification', 15]])
  assert.deepEqual(picks(s, mortarStep('initial')), ['Contained Shrapnel', 'Enhanced Shrapnel', 'Spring-Loaded'])
  assert.deepEqual(picks(s, mortarStep('breakthrough')), ['Contained Shrapnel', 'Enhanced Shrapnel', 'Spring-Loaded', 'Blanching Chamber', 'Earthbreaker', 'Narrow Blast'])
  assert.deepEqual(picks(s, mortarStep('revolutionary')), ['Contained Shrapnel', 'Enhanced Shrapnel', 'Spring-Loaded', 'Blanching Chamber', 'Earthbreaker', 'Narrow Blast', 'Enhanced Damage', 'Impossible Alloy', 'Precise Blast'])
  choose(s, { [mortarStep('initial')]: 'Contained Shrapnel' })
  const later = s.view.choice(mortarStep('breakthrough')).options
  assert.equal(later.find((o) => o.name === 'Contained Shrapnel').why, 'Already chosen')
  assert.equal(later.find((o) => o.name === 'Blanching Chamber').why, '')
})

test('the light mortar Launch is a basic Reflex save against the class DC, its dice growing with level', async () => {
  for (const [level, dice, dc, rank] of [[1, 2, 17, 1], [5, 3, 21, 1], [7, 3, 25, 2], [9, 4, 27, 2], [13, 5, 32, 2], [15, 5, 36, 3], [17, 6, 38, 3]]) {
    const s = await inventor('Light Mortar', level)
    const row = mortar(s)
    assert.equal(row.dc, true, `level ${level}`)
    assert.equal(row.save, 'basic Reflex')
    assert.deepEqual(row.traits, ['uncommon', 'medium', 'mounted'])
    assert.equal(stat(s, 'strike:light-mortar').value, dc, `Launch DC at level ${level}`)
    assert.equal(stat(s, 'strike:light-mortar').value, stat(s, 'class-dc').value)
    assert.equal(stat(s, 'strike:light-mortar').rank, rank)
    assert.deepEqual([stat(s, 'strike-damage:light-mortar').damage.number, stat(s, 'strike-damage:light-mortar').damage.faces], [dice, 6], `Launch dice at level ${level}`)
  }
})

test("the light mortar's own statistics follow its level", async () => {
  const at = async (level) => (await inventor('Light Mortar', level)).view.sheet.lightMortar.object
  assert.deepEqual(await at(1), { level: 1, bulk: 2, speed: 20, crew: 1, ac: 17, hardness: 5, saves: { rank: 1, fortitude: 7, reflex: 7 }, hp: 16, bt: 8 })
  assert.deepEqual(await at(5), { level: 1, bulk: 2, speed: 20, crew: 1, ac: 21, hardness: 10, saves: { rank: 1, fortitude: 11, reflex: 11 }, hp: 40, bt: 20 })
  assert.deepEqual(await at(10), { level: 1, bulk: 2, speed: 20, crew: 1, ac: 29, hardness: 15, saves: { rank: 2, fortitude: 19, reflex: 19 }, hp: 80, bt: 40 })
  assert.deepEqual(await at(15), { level: 1, bulk: 2, speed: 20, crew: 1, ac: 36, hardness: 20, saves: { rank: 3, fortitude: 26, reflex: 26 }, hp: 115, bt: 57 })
})

test('a light mortar modification changes the Launch: traits and die', async () => {
  const s = await inventor('Light Mortar', 15, { [mortarStep('initial')]: 'Contained Shrapnel', [mortarStep('breakthrough')]: 'Enhanced Shrapnel', [mortarStep('revolutionary')]: 'Enhanced Damage' })
  assert.deepEqual(mortar(s).traits, ['uncommon', 'medium', 'mounted', 'nonlethal', 'versatile-p', 'versatile-s'])
  assert.equal(stat(s, 'strike-damage:light-mortar').damage.faces, 8)
  assert.equal(stat(s, 'strike-damage:light-mortar').damage.number, 5)
  assert.deepEqual(s.view.sheet.lightMortar.mods.map((m) => m.name), ['Contained Shrapnel', 'Enhanced Shrapnel', 'Enhanced Damage'])
  const plain = await inventor('Light Mortar', 15)
  assert.equal(stat(plain, 'strike-damage:light-mortar').damage.faces, 6)
})

test('Overdrive and Offensive Boost add to Launches as if they were Strikes', async () => {
  const s = await inventor('Light Mortar', 9, { 'class:offensive-boost#offensiveBoostDamage': 'fire' })
  assert.equal(mortar(s).text, '4d6 bludgeoning + 1d6 fire')
  const found = Object.fromEntries(lines(s, 'strike-damage:light-mortar').filter(([l]) => /^Overdrive/.test(l)))
  assert.deepEqual(found, { 'Overdrive (critical success)': 6, 'Overdrive (success)': 4 })
  const other = await inventor('Construct', 9)
  assert.equal(other.view.sheet.lightMortar, null)
  assert.ok(!other.view.sheet.strikes.some((x) => x.uid === 'light-mortar'))
})

test('the light mortar siege weapon statistics are added to its entry', async () => {
  const s = await inventor('Light Mortar', 1)
  const added = s.view.entry('classFeature:light-mortar-innovation').added || []
  assert.ok(added.some((a) => a.text.includes('Launch') && a.text.includes('2d6 bludgeoning, 10-foot burst, DC 15 basic Reflex')))
})

test('Manifold Modifications gives a light mortar a second initial modification', async () => {
  const s = await inventor('Light Mortar', 15, { 'class-8': 'Manifold Modifications', [mortarStep('initial')]: 'Contained Shrapnel' })
  assert.ok(picks(s, mortarStep('manifold')).includes('Enhanced Shrapnel'))
  assert.ok(!picks(s, mortarStep('manifold')).includes('Contained Shrapnel'))
  choose(s, { [mortarStep('manifold')]: 'Spring-Loaded' })
  const first = s.view.sheet.lightMortar.mods.find((m) => m.slot === 'initialModification')
  const second = s.view.sheet.lightMortar.mods.find((m) => m.slot === 'manifoldModification')
  assert.deepEqual([first.name, second.name], ['Contained Shrapnel', 'Spring-Loaded'])
})


const owned = (s) => s.view.character.inventory.items.map((it) => it.item.name)

test('choosing a weapon innovation puts the weapon in the inventory, free, as the innovation', async () => {
  const s = await inventor('Weapon', 1)
  s.apply({ type: 'setMoney', money: { gp: 15 } })
  choose(s, { [WEAPON]: 'Adze' })
  assert.deepEqual(owned(s), ['Adze'])
  assert.equal(s.view.character.inventory.money.gp, 15)
  assert.ok(strike(s, s.view.gear[0].uid))
  s.undo()
  assert.deepEqual(owned(s), [])
})

test('changing the weapon swaps it in place, keeping its runes and name and putting it away', async () => {
  const s = await inventor('Weapon', 4, { [WEAPON]: 'Longsword' })
  s.apply({ type: 'etchRune', uid: 'i1', slot: 'potency', value: 1, free: true })
  s.apply({ type: 'setNickname', uid: 'i1', nickname: 'Bessie' })
  equip(s, 'i1')
  choose(s, { [WEAPON]: 'Shortbow' })
  assert.deepEqual(owned(s), ['Shortbow'])
  const bow = s.view.gear[0]
  assert.deepEqual([bow.uid, bow.nickname, bow.held, s.view.runesOn('i1').potency], ['i1', 'Bessie', 0, 1])
})

test('a weapon innovation given up takes its untouched weapon with it, and leaves one with runes on it', async () => {
  const plain = await inventor('Weapon', 4, { [WEAPON]: 'Longsword' })
  choose(plain, { [INNOVATION]: 'Armor Innovation' })
  assert.deepEqual(owned(plain), [])
  const runed = await inventor('Weapon', 4, { [WEAPON]: 'Longsword' })
  runed.apply({ type: 'etchRune', uid: 'i1', slot: 'potency', value: 1, free: true })
  choose(runed, { [INNOVATION]: 'Armor Innovation' })
  assert.deepEqual(owned(runed), ['Longsword'])
  assert.ok(!runed.view.character.inventory.items[0].granted)
})

test('a weapon already owned is not given twice, and one removed stays removed', async () => {
  const s = await inventor('Weapon', 4)
  give(s, { mine: 'equipment:adze' })
  choose(s, { [WEAPON]: 'Adze' })
  assert.deepEqual(owned(s), ['Adze'])
  choose(s, { [WEAPON]: 'Longsword' })
  assert.deepEqual(owned(s), ['Adze', 'Longsword'])
  s.apply({ type: 'removeItem', uid: 'i1' })
  s.apply({ type: 'setLevel', level: 5 })
  assert.deepEqual(owned(s), ['Adze'])
})

test('a thrown weapon bought beside the free one stacks apart from it', async () => {
  const s = await inventor('Weapon', 1, { [WEAPON]: 'Javelin' })
  s.apply({ type: 'addItem', item: 'equipment:javelin' })
  assert.deepEqual(s.view.character.inventory.items.map((it) => [!!it.granted, it.qty]), [[true, 1], [false, 1]])
})

test('the free weapon sells for nothing, and for half of what was put into it', async () => {
  const s = await inventor('Weapon', 4, { [WEAPON]: 'Longsword' })
  s.apply({ type: 'sellItem', uid: 'i1' })
  assert.equal(s.view.character.inventory.money.gp, 0)
  const t = await inventor('Weapon', 4, { [WEAPON]: 'Longsword' })
  t.apply({ type: 'etchRune', uid: 'i1', slot: 'potency', value: 1, free: true })
  t.apply({ type: 'sellItem', uid: 'i1' })
  // A +1 potency rune is 35 gp.
  assert.deepEqual(t.view.character.inventory.money, { pp: 0, gp: 17, sp: 5, cp: 0 })
})
test('changing to a weapon already owned gives up the free one rather than making a second', async () => {
  const s = await inventor('Weapon', 4)
  give(s, { mine: 'equipment:longsword' })
  choose(s, { [WEAPON]: 'Adze' })
  choose(s, { [WEAPON]: 'Longsword' })
  assert.deepEqual(owned(s), ['Longsword'])
  assert.ok(!s.view.character.inventory.items[0].granted)
})

test('changing to a weapon already owned leaves a free one with runes on it as an ordinary item', async () => {
  const s = await inventor('Weapon', 4)
  give(s, { mine: 'equipment:longsword' })
  choose(s, { [WEAPON]: 'Adze' })
  const free = s.view.character.inventory.items.find((it) => it.granted).uid
  s.apply({ type: 'etchRune', uid: free, slot: 'potency', value: 1, free: true })
  choose(s, { [WEAPON]: 'Longsword' })
  assert.deepEqual(owned(s), ['Longsword', 'Adze'])
  assert.ok(s.view.character.inventory.items.every((it) => !it.granted))
})
