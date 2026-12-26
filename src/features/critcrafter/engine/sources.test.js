// Spellcasting sources beside a class's (#741): staves, wands, attached spells and sources of the player's own. Staff numbers are
// GM Core's, "Staves": a prepared staff has charges equal to the rank of the highest spell slot; a spell costs its rank in charges,
// cantrips none; a staff is prepared only by someone with one of its spells on their list.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, value } from './testing.js'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { staffSpells } from './casting/items.js'
import { rulebookOf } from './rulebook.js'
import { loadBundleFromDisk } from '../editor/rules/bundleFromDisk.js'

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Wizard' }

async function wizard(level = 5, items = {}) {
  const s = choose(await open(), { ...WIZARD, 'granted:class:arcane-school': 'classFeature:school-of-battle-magic' })
  s.apply({ type: 'setLevel', level })
  return give(s, items)
}
const sources = (s) => s.view.itemSources
const source = (s, key) => sources(s).find((x) => x.key === key)
const names = (list) => list.map((x) => x.name)

test('every published staff has its spells', async () => {
  const book = rulebookOf(await loadBundleFromDisk())
  const staves = book.list('equipment').filter((e) => e.system.traits?.value?.includes('staff'))
  assert.deepEqual(staves.filter((e) => !staffSpells(book, e).length).map((e) => e.id), [])
  assert.deepEqual(staffSpells(book, book.get('equipment:staff-of-fire-greater')).map((x) => `${x.rank} ${x.name}`),
    ['0 Ignition', '1 Breathe Fire', '2 Breathe Fire', '2 Floating Flame', '3 Floating Flame', '3 Fireball'])
})

test('a staff is a source of its own for one who casts from it, and goes with the item', async () => {
  const s = await wizard(5, { staff: 'equipment:staff-of-fire', healing: 'equipment:staff-of-healing' })
  assert.deepEqual(sources(s).map((x) => x.key), ['item:staff'])
  const staff = source(s, 'item:staff')
  assert.deepEqual([staff.kind, staff.name, staff.tradition, staff.max, staff.used], ['staff', 'Staff of Fire', 'arcane', 3, 0])
  assert.deepEqual(names(staff.spells), ['Ignition', 'Breathe Fire'])
  assert.equal(value(s, 'charges:item:staff'), 3)
  assert.deepEqual(staff.issues, [])
  assert.equal(s.view.itemMagic('healing').why, 'You don’t cast spells on its list')

  s.apply({ type: 'moveItem', uid: 'staff', to: 'not-carried' })
  assert.deepEqual(sources(s), [])
  s.apply({ type: 'moveItem', uid: 'staff', to: null })
  s.apply({ type: 'removeItem', uid: 'staff' })
  assert.deepEqual(sources(s), [])
})

test('nobody without spellcasting has a staff source', async () => {
  const s = give(choose(await open(), { ...WIZARD, class: 'Fighter' }), { staff: 'equipment:staff-of-fire' })
  assert.deepEqual(sources(s), [])
})

test('a staff’s spells off the list or above the highest slot are flagged', async () => {
  const s = await wizard(1, { staff: 'equipment:staff-of-fire-greater' })
  assert.deepEqual(source(s, 'item:staff').issues.sort(), ['Floating Flame (rank 2) is above your highest slot rank', 'Floating Flame (rank 3) is above your highest slot rank',
    'Fireball (rank 3) is above your highest slot rank', 'Breathe Fire (rank 2) is above your highest slot rank'].sort())
})

test('charges are spent as table state, a night gives them back, a refocus does not', async () => {
  const s = await wizard(5, { staff: 'equipment:staff-of-fire' })
  s.apply({ type: 'useCharges', source: 'item:staff', used: 9 })
  assert.equal(source(s, 'item:staff').used, 3)
  assert.equal(s.write({ id: '00000000-0000-4000-8000-000000000000', now: '2026-01-01T00:00:00.000Z' }).choices.inventory.items[0].spells, undefined)
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(source(s, 'item:staff').used, 3)
  s.apply({ type: 'rest', kind: '8h' })
  assert.equal(source(s, 'item:staff').used, 0)
})

test('a new item under a gone one’s uid starts unused', async () => {
  const s = await wizard(5, { staff: 'equipment:staff-of-fire' })
  s.apply({ type: 'useCharges', source: 'item:staff', used: 2 })
  s.apply({ type: 'removeItem', uid: 'staff' })
  give(s, { staff: 'equipment:staff-of-fire' })
  assert.equal(source(s, 'item:staff').used, 0)
})

test('all wands share one section, each used once a day', async () => {
  const s = await wizard(5, { a: 'equipment:wand-of-smoldering-fireballs-3rd-rank-spell', b: 'equipment:magic-wand-1st-rank-spell' })
  assert.deepEqual(s.view.itemMagic('b'), { kind: 'wand', attached: false, tradition: null, charges: null, spells: [], choose: 1, why: 'No spells yet' })
  s.apply({ type: 'setItemSpells', uid: 'b', spells: { kind: 'wand', tradition: 'arcane', spells: [{ spell: 'spell:force-barrage' }] } })
  const wands = source(s, 'wands')
  assert.deepEqual(wands.spells.map((x) => [x.name, x.rank, x.uid, x.used]), [['Fireball', 3, 'a', 0], ['Force Barrage', 1, 'b', 0]])
  s.apply({ type: 'useCharges', source: 'item:a', used: 1 })
  assert.deepEqual(source(s, 'wands').spells.map((x) => x.used), [1, 0])
  s.apply({ type: 'rest', kind: '8h' })
  assert.deepEqual(source(s, 'wands').spells.map((x) => x.used), [0, 0])
})

test('spells attached to any item make it a staff or wand, kept on the item', async () => {
  const s = await wizard(5, { ring: 'equipment:dagger' })
  s.apply({ type: 'setItemSpells', uid: 'ring', spells: { kind: 'staff', attached: true, tradition: 'arcane', charges: 4, spells: [{ spell: 'spell:heal' }, { spell: 'spell:shield' }, { spell: 'spell:force-barrage', rank: 2 }] } })
  const ring = source(s, 'item:ring')
  assert.deepEqual([ring.max, ring.attached], [4, true])
  assert.deepEqual(ring.spells.map((x) => `${x.rank} ${x.name}`), ['0 Shield', '1 Heal', '2 Force Barrage'])
  assert.deepEqual(ring.issues, ['Heal is not on the arcane list'])
  const stored = s.write({ id: '00000000-0000-4000-8000-000000000000', now: '2026-01-01T00:00:00.000Z' }).choices.inventory.items[0].spells
  assert.deepEqual(stored.spells[2], { spell: { id: 'spell:force-barrage', name: 'Force Barrage' }, rank: 2 })
  s.apply({ type: 'setItemSpells', uid: 'ring', spells: { kind: 'staff', attached: true, tradition: 'divine', charges: 4, spells: [{ spell: 'spell:heal' }] } })
  assert.equal(s.view.itemMagic('ring').why, 'You don’t cast divine spells')
  s.apply({ type: 'setItemSpells', uid: 'ring', spells: null })
  assert.equal(s.view.itemMagic('ring'), null)
})

const add = (s, more) => s.apply({ type: 'addSource', name: 'Scroll case', kind: 'uses', tradition: 'divine', ability: 'wis', charges: 2, ...more })

test('a custom source of charges or uses is added, edited and deleted', async () => {
  const s = await wizard(5)
  add(s)
  const key = 'custom:1'
  s.apply({ type: 'addSourceSpell', source: key, spell: 'spell:heal' })
  s.apply({ type: 'addSourceSpell', source: key, spell: 'spell:fireball' })
  let mine = source(s, key)
  assert.deepEqual([mine.kind, mine.name, mine.tradition, mine.ability, mine.max], ['custom', 'Scroll case', 'divine', 'wis', 2])
  assert.deepEqual(mine.issues, ['Fireball is not on the divine list'])
  s.apply({ type: 'useCharges', source: key, used: 2 })
  s.apply({ type: 'updateSource', source: key, name: 'Case', tradition: 'arcane', ability: 'int', charges: 1 })
  mine = source(s, key)
  assert.deepEqual([mine.name, mine.max, mine.used], ['Case', 1, 1])
  assert.deepEqual(mine.issues, ['Heal is not on the arcane list'])
  s.apply({ type: 'removeSourceSpell', source: key, index: 0 })
  assert.deepEqual(names(source(s, key).spells), ['Fireball'])
  s.apply({ type: 'setModifier', stat: `charges:${key}`, amount: 2 })
  s.apply({ type: 'deleteSource', source: key })
  assert.deepEqual(sources(s), [])
  assert.deepEqual(s.view.character.modifiers, [])
  assert.deepEqual(s.view.character.table.casting, {})
})

test('a custom caster has slots of your own, its own DC, and lets you cast its tradition’s staves', async () => {
  const s = await wizard(5, { healing: 'equipment:staff-of-healing' })
  add(s, { name: 'Blessing', kind: 'spontaneous' })
  const key = 'custom:1'
  s.apply({ type: 'setSourceSlots', source: key, rank: 4, count: 2 })
  const caster = () => s.view.casting.find((c) => c.key === key)
  assert.deepEqual([caster().type, caster().tradition, caster().slots, caster().issues], ['spontaneous', 'divine', { 4: 2 }, []])
  // Trained (5 + 2), Wisdom +0, the level in it.
  assert.equal(value(s, `spell-dc:${key}`), 10 + 7 + s.view.sheet.attributes.wis.modifier)
  assert.equal(source(s, 'item:healing').max, 4)
  s.apply({ type: 'learnSpell', source: key, spell: 'spell:heal', rank: 4 })
  s.apply({ type: 'learnSpell', source: key, spell: 'spell:fireball', rank: 4 })
  assert.deepEqual(caster().issues, ['Fireball is not on the divine list'])
  s.apply({ type: 'useSlots', source: key, rank: 4, used: 1 })
  assert.deepEqual(caster().used, { 4: 1 })
  assert.deepEqual(s.view.plan.filter((p) => p.source === key), [])
  s.apply({ type: 'deleteSource', source: key })
  assert.equal(source(s, 'item:healing'), undefined)
})

test('a custom prepared caster prepares from its own spellbook', async () => {
  const s = await wizard(5)
  add(s, { name: 'Order', kind: 'prepared' })
  const key = 'custom:1'
  s.apply({ type: 'setSourceSlots', source: key, rank: 1, count: 1 })
  s.apply({ type: 'learnSpell', source: key, spell: 'spell:heal' })
  s.apply({ type: 'prepare', source: key, rank: 1, spell: 'spell:heal' })
  const caster = s.view.casting.find((c) => c.key === key)
  assert.deepEqual([names(caster.spellbook), names(caster.prepared[1]), caster.issues], [['Heal'], ['Heal'], []])
})

test('sources the rules grant cannot be deleted or edited', async () => {
  const s = await wizard(5, { staff: 'equipment:staff-of-fire' })
  for (const key of ['class:wizard', 'item:staff', 'wands']) assert.throws(() => s.apply({ type: 'deleteSource', source: key }))
  assert.throws(() => s.apply({ type: 'updateSource', source: 'class:wizard', name: 'x', tradition: 'arcane', ability: 'int' }))
})

test('what these keep fits the published schema', async () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true })
  addFormats(ajv)
  const validate = ajv.compile(JSON.parse(readFileSync(new URL('../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8')))
  const s = await wizard(5, { ring: 'equipment:dagger', staff: 'equipment:staff-of-fire' })
  s.apply({ type: 'setItemSpells', uid: 'ring', spells: { kind: 'staff', attached: true, tradition: 'arcane', charges: 2, spells: [{ spell: 'spell:shield' }] } })
  add(s)
  s.apply({ type: 'addSourceSpell', source: 'custom:1', spell: 'spell:heal' })
  add(s, { kind: 'spontaneous' })
  s.apply({ type: 'setSourceSlots', source: 'custom:2', rank: 2, count: 2 })
  s.apply({ type: 'learnSpell', source: 'custom:2', spell: 'spell:heal', rank: 2 })
  s.apply({ type: 'setSignature', source: 'custom:2', spell: 'spell:heal', rank: 2, on: true })
  s.apply({ type: 'setModifier', stat: 'charges:item:staff', amount: 3 })
  const document = s.write({ id: '00000000-0000-4000-8000-000000000000', now: '2026-01-01T00:00:00.000Z' })
  assert.ok(validate(document), ajv.errorsText(validate.errors))
  const again = await open({ document })
  assert.deepEqual(again.view.itemSources.map((x) => [x.key, x.max]), [['item:ring', 2], ['item:staff', 6], ['custom:1', 2]])
})
