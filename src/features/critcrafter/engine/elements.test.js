// What the numeric rule elements of real bundle entries do to a level 1 human fighter. Expected numbers are Player Core's.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, having, stat, value, HUMAN_FIGHTER } from './testing.js'
import { writeDocument } from './document/write.js'
import { isStatKey } from './statKeys.js'

const fighter = async () => choose(await open(), HUMAN_FIGHTER)
const sheet = (s) => s.view.sheet
const sense = (s, type) => sheet(s).senses.find((x) => x.type === type)
const wearing = async (id, { invested = true, worn = true } = {}) => {
  const s = give(await fighter(), { it: id })
  return having(s, [], { setup: (c) => ({ ...c, inventory: { ...c.inventory, items: c.inventory.items.map((x) => ({ ...x, ...(worn ? { worn: true } : {}), ...(invested ? { invested: true } : {}) })) } }) })
}

test('a FlatModifier by formula names its source (Toughness: HP + level, recovery DC 9)', async () => {
  const s = having(await fighter(), ['feat:toughness'])
  assert.equal(value(s, 'hp'), 21)
  assert.ok(stat(s, 'hp').lines.some((l) => l.label === 'Toughness' && l.value === 1))
  assert.deepEqual(sheet(s).dying, { max: 4, recoveryDC: 9 })
})

test('Diehard raises the dying value that kills', async () => {
  assert.equal(sheet(having(await fighter(), ['feat:diehard'])).dying.max, 5)
})

test('a worn and invested item applies, one not invested doesn’t', async () => {
  const s = await wearing('equipment:armbands-of-athleticism')
  assert.ok(stat(s, 'skill:athletics').lines.some((l) => l.type === 'item' && l.value === 2 && /Armbands/.test(l.label)))
  const bare = await wearing('equipment:armbands-of-athleticism', { invested: false })
  assert.ok(!stat(bare, 'skill:athletics').lines.some((l) => /Armbands/.test(l.label)))
  assert.deepEqual(sheet(await wearing('equipment:belt-of-long-life')).tempHp.map((x) => x.value), [15])
})

test('senses come from the ancestry, Sense rules and subfeatures', async () => {
  const dwarf = choose(await open(), { ancestry: 'Dwarf' })
  assert.equal(sense(dwarf, 'darkvision').acuity, 'precise')
  const s = having(await fighter(), ['feat:draconic-scent', 'heritage:cavern-elf'])
  assert.deepEqual([sense(s, 'scent').acuity, sense(s, 'scent').range], ['imprecise', 30])
  assert.equal(sense(s, 'darkvision').range, null)
})

test('a sense that needs low-light vision first', async () => {
  // Hungry Eyes: low-light vision, or darkvision when the character already had low-light vision.
  const human = having(await fighter(), ['feat:hungry-eyes'])
  assert.ok(sense(human, 'low-light-vision'))
  assert.ok(!sense(human, 'darkvision'))
  const elf = having(choose(await open(), { ancestry: 'Elf' }), ['feat:hungry-eyes'])
  assert.ok(sense(elf, 'darkvision'))
})

test('other speeds are stats of their own, from the land Speed where they say so', async () => {
  const s = await wearing('equipment:ring-of-swimming')
  assert.equal(value(s, 'speed:swim'), 12) // half of 25, rounded down
  const flyer = having(await fighter(), ['feat:summiting-dragonblood', 'feat:fleet'])
  assert.equal(value(flyer, 'speed'), 30)
})

test('a predicate that depends on play is listed as situational, never applied', async () => {
  const s = having(await fighter(), ['feat:swamp-gas-form'])
  assert.equal(stat(s, 'speed:fly'), undefined)
  assert.ok(sheet(s).situational.some((x) => x.from === 'Swamp Gas Form'))
})

// #871: Wrestler Dedication and Earthbond give a +2 circumstance bonus to Fortitude and Reflex DCs, but the sheet has no
// save DCs, so the bonus is listed as situational on the saves it defends, as Rock Dwarf's is.
test('a bonus to a save DC is listed as situational on that save, never counted', async () => {
  const base = await fighter()
  const lines = (s, key, label) => (stat(s, key).situational || []).filter((l) => l.label === label).map((l) => [l.label, l.value, l.type])
  for (const [id, label] of [['feat:wrestler-dedication', 'Wrestler Dedication'], ['feat:earthbond', 'Earthbond']]) {
    const s = having(base, [id])
    for (const key of ['save:fortitude', 'save:reflex']) {
      assert.deepEqual(lines(s, key, label), [[label, 2, 'circumstance']], `${label} ${key}`)
      assert.equal(value(s, key), value(base, key), `${label} ${key}`)
    }
    assert.deepEqual(lines(s, 'save:will', label), [], `${label} save:will`)
  }
})

test('resistances keep the highest of a type and follow the level', async () => {
  const s = having(await fighter(), ['heritage:fadrim', 'feat:fey-skin', 'feat:dragonet-immunities'])
  const { resistances, weaknesses, immunities } = sheet(s).defences
  assert.deepEqual(weaknesses.map((w) => [w.type, w.value]), [['cold-iron', 5]])
  assert.deepEqual(immunities.map((i) => i.type), ['paralyzed', 'sleep'])
  assert.ok(Array.isArray(resistances))
})

test('size and reach', async () => {
  const s = having(await fighter(), ['feat:jotuns-heart'])
  assert.equal(sheet(s).size, 'huge')
  assert.equal(sheet(s).reach, 10)
  assert.equal(value(s, 'hp'), 21)
})

test('a Lore written as an ActiveEffectLike is a Lore skill with its own attribute', async () => {
  const s = having(await fighter(), ['feat:bardic-lore'])
  assert.equal(stat(s, 'skill:lore:Bardic').rank, 1)
  assert.equal(value(s, 'skill:lore:Bardic'), 3) // Int 0, trained at level 1
})

test('a rank for one weapon base', async () => {
  const s = having(await fighter(), ['classFeature:wizard-weapon-expertise'])
  assert.equal(s.view.rankWith('equipment:dagger').rank, 2)
  const wizard = choose(await open(), { class: 'Wizard' })
  assert.equal(having(wizard, ['classFeature:wizard-weapon-expertise']).view.rankWith('equipment:club').rank, 2)
})

test('subfeatures grant languages and language slots', async () => {
  const s = having(await fighter(), ['classFeature:angel-eidolon', 'classFeature:anger-phantom-eidolon'])
  assert.ok(sheet(s).languages.some((l) => l.id === 'language:empyrean'))
  assert.ok(s.view.plan.some((p) => p.kind === 'languages'))
})

test('Armored Stealth changes the armor check penalty line', async () => {
  // Full plate asks Strength +4, so a fighter without boosts takes its -3; Expert in Stealth takes 1 off it.
  const s = choose(await open(), { class: 'Fighter', 'skills:class': ['stealth'] })
  s.apply({ type: 'setLevel', level: 3 })
  choose(s, { 'skill-increase-3': 'stealth' })
  give(s, { a: 'equipment:full-plate' })
  s.apply({ type: 'equip', uid: 'a', on: true })
  const penalty = (x) => stat(x, 'skill:stealth').lines.find((l) => /check penalty/.test(l.label)).value
  assert.equal(penalty(s), -3)
  const after = having(s, ['feat:armored-stealth'])
  assert.equal(penalty(after), -2)
  assert.match(stat(after, 'skill:stealth').lines.find((l) => /check penalty/.test(l.label)).label, /Armored Stealth/)
})

test('a multiple attack penalty of a feat shows on the Strikes it fits', async () => {
  const s = give(await fighter(), { d: 'equipment:dagger', l: 'equipment:longsword' })
  const rows = sheet(having(s, ['feat:agile-grace'])).strikes
  assert.deepEqual(rows.find((r) => r.uid === 'l').map, [-5, -10])
  assert.deepEqual(rows.find((r) => r.uid === 'd').map, [-3, -6])
})

test('a special statistic is extended from a class DC', async () => {
  const s = having(await open().then((x) => choose(x, { class: 'Kineticist' })), ['classFeature:impulses'])
  const impulse = stat(s, 'statistic:impulse')
  assert.equal(impulse.attribute, 'con')
  assert.equal(impulse.dc, impulse.value + 10)
})

test('special resources and crafting entries', async () => {
  const s = having(await fighter(), ['feat:alchemist-dedication', 'classFeature:advanced-alchemy', 'feat:deeper-dabbler', 'classFeature:clarity-of-focus'])
  assert.deepEqual([sheet(s).resources['versatile-vials'].max, sheet(s).resources['versatile-vials'].level], [4, 1])
  assert.equal(sheet(s).resources.focus.max, 1)
  assert.equal(sheet(s).crafting.find((c) => c.slug === 'advanced-alchemy').maxSlots, 4) // 4 + Int 0
})

test('the saved snapshot holds senses, weaknesses and an entry’s own statistic, under published keys', async () => {
  const s = having(choose(await open(), { ancestry: 'Dwarf', class: 'Kineticist' }), ['feat:fey-skin', 'classFeature:impulses'])
  const { sheet } = writeDocument(s.view, { id: '6d2f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44' }, { now: '2026-12-25T18:00:00.000Z' }).computed
  assert.deepEqual(sheet.senses, ['Darkvision'])
  assert.equal(sheet.stats['weakness:cold-iron'].value, 5)
  assert.ok(sheet.stats['statistic:impulse'])
  assert.ok(Object.keys(sheet.stats).every(isStatKey))
})
