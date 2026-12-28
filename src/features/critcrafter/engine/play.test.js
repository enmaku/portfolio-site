// What happens in play: hit points, temp HP, rests, shields and what is in hand. All of it is table state: beside the character, never in it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, item, HUMAN_FIGHTER } from './testing.js'

const NOW = '2027-01-01T00:00:00Z'
const ID = '11111111-1111-4111-8111-111111111111'
/** Human 8 HP, fighter 10 a level, Con +2: 20 at level 1, 44 at level 3. */
async function fighter(level = 3) {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level })
  return s
}
const hp = (s) => { const { current, max, temp } = s.view.hp(); return [current, max, temp] }
const act = (s, mode, amount, more) => s.apply({ type: 'hp', mode, amount, ...more })

test('damage takes temp HP first, temp HP does not stack, and healing stops at max', async () => {
  const s = await fighter()
  assert.deepEqual(hp(s), [44, 44, 0])
  act(s, 'temp', 8)
  assert.equal(act(s, 'temp', 5).changed, false)
  assert.deepEqual(hp(s), [44, 44, 8])
  act(s, 'damage', 5)
  assert.deepEqual(hp(s), [44, 44, 3])
  act(s, 'damage', 13)
  assert.deepEqual(hp(s), [34, 44, 0])
  act(s, 'heal', 4)
  assert.deepEqual(hp(s), [38, 44, 0])
  act(s, 'heal', 100)
  assert.deepEqual(hp(s), [44, 44, 0])
  assert.equal(act(s, 'heal', 1).changed, false)
})

test('current HP stops at 0, and healing from there counts from 0', async () => {
  const s = await fighter()
  act(s, 'damage', 999)
  act(s, 'heal', 3)
  assert.deepEqual(hp(s), [3, 44, 0])
})

test('damage is kept over the sheet: another level keeps what was lost', async () => {
  const s = await fighter(1)
  act(s, 'damage', 7)
  s.apply({ type: 'setLevel', level: 3 })
  assert.deepEqual(hp(s), [37, 44, 0])
})

test('play shares the undo history with edits', async () => {
  const s = await fighter()
  assert.equal(act(s, 'damage', 5).label, 'Damage 5')
  s.apply({ type: 'setDetails', name: 'Ada' })
  s.undo(); s.undo()
  assert.deepEqual(hp(s), [44, 44, 0])
  s.redo()
  assert.deepEqual(hp(s), [39, 44, 0])
})

test('table state is never in the document or its hash, and comes back beside it', async () => {
  const s = await fighter()
  give(s, { sword: 'equipment:longsword', steel: 'equipment:steel-shield' })
  const clean = s.write({ id: ID, now: NOW })
  act(s, 'temp', 2); act(s, 'damage', 9)
  s.apply({ type: 'equip', uid: 'sword', on: true })
  s.apply({ type: 'equip', uid: 'steel', on: true })
  s.apply({ type: 'raise', uid: 'steel', on: true })
  s.apply({ type: 'shieldHp', uid: 'steel', mode: 'damage', amount: 6, max: 20 })
  const document = s.write({ id: ID, now: NOW })
  assert.deepEqual(document, clean)

  const again = await open({ document, table: JSON.parse(JSON.stringify(s.table)) })
  assert.deepEqual(hp(again), [37, 44, 0])
  assert.deepEqual([item(again, 'sword').held, item(again, 'steel').held, item(again, 'steel').raised, item(again, 'steel').shieldDamage], [1, 1, true, 6])
  assert.equal(again.view.sheet.stats.ac.value, s.view.sheet.stats.ac.value)
  assert.deepEqual(hp(await open({ document })), [44, 44, 0])
})

test('armor worn is build data; what is in hand, and drawn from a pack, is table state', async () => {
  const s = await fighter()
  give(s, { plate: 'equipment:full-plate', pack: 'equipment:backpack' })
  s.apply({ type: 'addItem', uid: 'axe', item: 'equipment:hatchet', in: 'pack' })
  s.apply({ type: 'equip', uid: 'plate', on: true })
  s.apply({ type: 'equip', uid: 'axe', on: true })
  assert.deepEqual([item(s, 'axe').held, item(s, 'axe').in], [1, null])
  const stored = Object.fromEntries(s.write({ id: ID, now: NOW }).choices.inventory.items.map((it) => [it.uid, it]))
  assert.equal(stored.plate.worn, true)
  assert.deepEqual([stored.axe.held, stored.axe.in], [undefined, 'pack'])
})

test('an edit of the items keeps what is in hand out of the character', async () => {
  const s = await fighter()
  give(s, { sword: 'equipment:longsword', pack: 'equipment:backpack' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  // The store hands back the items as they are in play, with the edit made.
  const inPlay = () => s.view.character.inventory.items.map((it) => (item(s, it.uid).held ? { ...it, held: item(s, it.uid).held } : it))
  s.apply({ type: 'mark', label: 'Two packs', items: inPlay().map((it) => (it.uid === 'pack' ? { ...it, qty: 2 } : it)) })
  assert.equal(item(s, 'sword').held, 1)
  assert.equal(s.view.character.inventory.items[0].held, undefined)
  // Moving it into the pack is an edit, and it leaves the hand.
  s.apply({ type: 'mark', label: 'Stowed', items: inPlay().map((it) => (it.uid === 'sword' ? { uid: it.uid, item: it.item, qty: 1, in: 'pack' } : it)) })
  assert.deepEqual([item(s, 'sword').held, item(s, 'sword').in], [0, 'pack'])
})

test('rests apply at once and say what they changed (Player Core, "Rest and Daily Preparations")', async () => {
  const s = await fighter() // Con +2, level 3: 6 HP a night, 12 for a day and night
  act(s, 'damage', 30); act(s, 'temp', 4)
  const night = s.apply({ type: 'rest', kind: '8h' })
  assert.deepEqual([night.label, night.changes], ['8 h rest', ['+6 HP', '4 temp HP cleared']])
  assert.deepEqual(hp(s), [20, 44, 0])
  assert.deepEqual(s.apply({ type: 'rest', kind: '24h' }).changes, ['+12 HP'])
  assert.deepEqual(s.apply({ type: 'rest', kind: 'extended' }).changes, ['+12 HP'])
  assert.deepEqual(hp(s), [44, 44, 0])
  const idle = s.apply({ type: 'rest', kind: 'refocus' })
  assert.deepEqual([idle.changed, idle.changes], [true, []]) // a rest is always one entry
  s.undo(); s.undo()
  assert.deepEqual(hp(s), [32, 44, 0])
})

test('a pet has its own HP and temp HP, and rests with its own Constitution', async () => {
  const s = await fighter()
  const pet = { who: 'companion', max: 30 }
  const of = () => s.view.hp(pet)
  act(s, 'damage', 20, pet); act(s, 'temp', 3, pet)
  assert.deepEqual(of(), { current: 10, max: 30, temp: 3 })
  assert.deepEqual(hp(s), [44, 44, 0])
  const r = s.apply({ type: 'rest', kind: '8h', pets: [{ ...pet, con: 0 }] }) // Con 0 counts as 1: 3 HP
  assert.deepEqual(r.pets, { companion: ['+3 HP', '3 temp HP cleared'] })
  assert.equal(of().current, 13)
  s.apply({ type: 'rest', kind: 'extended', pets: [{ ...pet, con: 0 }] })
  assert.equal(of().current, 30)
})

const belted = async () => give(await fighter(20), { belt: 'equipment:belt-of-long-life' })
const invest = (s, on = true) => s.apply({ type: 'invest', uid: 'belt', on })

test('investing a Belt of Long Life gives its 15 temporary HP, and says so (#1038)', async () => {
  const s = await belted()
  const done = invest(s)
  assert.equal(s.view.hp().temp, 15)
  assert.deepEqual(done.tempHp, { amount: 15, name: 'Belt of Long Life' })
  s.undo()
  assert.equal(s.view.hp().temp, 0)
  s.redo()
  // Accepted: uninvesting and investing again the same day fills it up again.
  act(s, 'damage', 10)
  invest(s, false)
  assert.equal(s.view.hp().temp, 5)
  assert.ok(invest(s).tempHp)
  assert.equal(s.view.hp().temp, 15)
})

test('temporary HP do not add up: a higher pool stays, and the Belt says nothing (#1038)', async () => {
  const s = await belted()
  act(s, 'temp', 20)
  assert.equal(invest(s).tempHp, undefined)
  assert.equal(s.view.hp().temp, 20)
})

test('a 24 h rest gives an invested Belt of Long Life its temporary HP again; 8 h and Refocus do not (#1038)', async () => {
  const s = await belted()
  const rest = (kind) => s.apply({ type: 'rest', kind })
  assert.deepEqual(rest('24h').changes, [], 'not invested')
  invest(s)
  act(s, 'damage', 15)
  assert.deepEqual(rest('24h').changes, ['15 temp HP from Belt of Long Life'])
  assert.equal(s.view.hp().temp, 15)
  act(s, 'damage', 4)
  rest('refocus')
  assert.equal(s.view.hp().temp, 11)
  assert.deepEqual(rest('8h').changes, ['11 temp HP cleared'])
  assert.equal(s.view.hp().temp, 0)
})
