// Prepared casting (#737), the wizard. Expected numbers are Player Core's: the Wizard Spells per Day table, "Wizard Spellcasting",
// "Spellbook" and "Arcane School" (pg. 192-200).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, ids, status } from './testing.js'

const KEY = 'class:wizard'
const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Wizard' }
const BOOSTS = { 'boosts-1': { ancestry: ['int', 'con'], background: ['int'], backgroundFree: ['dex'], class: ['int'], free: ['int', 'con', 'dex', 'wis'] } }
const BATTLE = { 'granted:class:arcane-school': 'classFeature:school-of-battle-magic' }
const UNIFIED = { 'granted:class:arcane-school': 'classFeature:school-of-unified-magical-theory' }

async function wizard(school = BATTLE, level = 1) {
  const s = choose(await open(), { ...WIZARD, ...school, ...BOOSTS })
  if (level > 1) s.apply({ type: 'setLevel', level })
  return s
}
const source = (s) => s.view.casting[0]
const slots = (s) => Object.fromEntries(source(s).ranks.map((r) => [r, source(s).slots[r]]))
const learn = (s, level, names) => s.apply({ type: 'choose', slot: `spells:${KEY}:${level}`, value: names.map((n) => `spell:${n}`) })
const act = (s, type, more) => s.apply({ type, source: KEY, ...more })
const names = (list) => list.map((x) => x.name)

// Cantrips are always 5; slots by rank from 1st, one row per level.
const PER_DAY = ['2', '3', '32', '33', '332', '333', '3332', '3333', '33332', '33333', '333332', '333333', '3333332', '3333333', '33333332', '33333333', '333333332', '333333333', '3333333331', '3333333331']

test('slots and cantrips per day at every level, with the school’s curriculum slot up to rank 9', async () => {
  const battle = await wizard(); const unified = await wizard(UNIFIED)
  for (const [i, row] of PER_DAY.entries()) {
    for (const s of [battle, unified]) s.apply({ type: 'setLevel', level: i + 1 })
    const table = Object.fromEntries([...row].map((n, r) => [r + 1, Number(n)]))
    assert.deepEqual(slots(unified), table, `level ${i + 1}`)
    assert.deepEqual(slots(battle), Object.fromEntries(Object.entries(table).map(([r, n]) => [r, n + (r <= 9 ? 1 : 0)])), `level ${i + 1} with a curriculum`)
    assert.deepEqual([source(unified).cantripSlots, source(battle).cantripSlots], [5, 6])
    assert.equal(value(unified, `spell-slots:${KEY}:1`), table[1])
  }
})

test('learned spells are a step at every level, before its feats', async () => {
  const s = await wizard(BATTLE, 20)
  const wants = (level) => s.view.choice(`spells:${KEY}:${level}`)
  const read = (level) => { const w = wants(level); return [w.cantrips, w.spells, w.curriculum, w.cap] }
  assert.deepEqual(read(1), [10, 5, 2, 1])
  for (let level = 2; level <= 20; level++) {
    const cap = Math.min(10, Math.ceil(level / 2))
    assert.deepEqual(read(level), [0, 2, level % 2 && cap <= 9 ? 1 : 0, cap], `level ${level}`)
  }
  for (const level of [1, 2, 3, 19]) {
    const at = ids(s, level)
    const spells = at.indexOf(`spells:${KEY}:${level}`)
    const feat = at.findIndex((id) => /^(ancestry|class|skill|general)-\d+$/.test(id))
    assert.ok(spells >= 0 && (feat < 0 || spells < feat), `level ${level}: ${at}`)
  }
})

test('without a curriculum the school adds one rank 1 spell instead', async () => {
  const w = (await wizard(UNIFIED, 3)).view
  assert.deepEqual([w.choice(`spells:${KEY}:1`).spells, w.choice(`spells:${KEY}:1`).curriculum, w.choice(`spells:${KEY}:3`).curriculum], [6, 0, 0])
})

const CANTRIPS = ['shield', 'telekinetic-projectile', 'detect-magic', 'prestidigitation', 'light', 'message', 'sigil', 'read-aura', 'figment', 'daze']
const START = [...CANTRIPS, 'grease', 'fear', 'sleep', 'alarm', 'charm', 'breathe-fire', 'force-barrage']

test('a spells step is done when its counts are met, and flags what does not fit', async () => {
  const s = await wizard()
  const slot = `spells:${KEY}:1`
  assert.equal(status(s, slot), 'todo')
  learn(s, 1, START.slice(0, -1))
  assert.equal(status(s, slot), 'todo')
  learn(s, 1, START)
  assert.equal(status(s, slot), 'ok')
  assert.equal(source(s).spellbook.length, 17)
  // Two of the seventeen rank 1 spells have to be from the curriculum.
  learn(s, 1, [...START.slice(0, -1), 'command'])
  assert.equal(status(s, slot), 'todo')
  learn(s, 1, [...START.slice(0, -1), 'fireball'])
  assert.deepEqual(s.view.slot(slot).problems.map((p) => p.code), ['rank:spell:fireball'])
  learn(s, 1, START)
  learn(s, 2, ['grease', 'command'])
  assert.deepEqual(s.view.slot(`spells:${KEY}:2`).problems.map((p) => p.code), ['taken-twice:spell:grease'])
})

test('preparing, preparing again and heightening count against the slots', async () => {
  const s = await wizard(UNIFIED, 3)
  learn(s, 1, START)
  act(s, 'setCantrip', { spell: 'spell:shield' })
  act(s, 'prepare', { rank: 1, spell: 'spell:grease' })
  act(s, 'prepare', { rank: 1, spell: 'spell:grease' })
  act(s, 'prepare', { rank: 2, spell: 'spell:fear' })
  const c = source(s)
  assert.deepEqual([names(c.cantrips), names(c.prepared[1]), names(c.prepared[2])], [['Shield'], ['Grease', 'Grease'], ['Fear']])
  assert.ok(c.issues.includes('4 cantrips not prepared'), c.issues)
  assert.ok(c.issues.includes('Rank 1: 1 slot unprepared'), c.issues)
  act(s, 'unprepare', { rank: 1, index: 0 })
  assert.deepEqual(names(source(s).prepared[1]), ['Grease'])
  act(s, 'prepare', { rank: 1, spell: 'spell:heal' })
  assert.ok(source(s).issues.includes('Heal is not on the arcane list'))
  assert.ok(source(s).issues.includes('Heal is not in the spellbook'))
  assert.equal(s.history.at(-1), 'Prepare Heal (rank 1)')
})

test('a curriculum slot wants a curriculum spell', async () => {
  const s = await wizard()
  learn(s, 1, START)
  for (const spell of ['grease', 'fear', 'sleep']) act(s, 'prepare', { rank: 1, spell: `spell:${spell}` })
  assert.ok(source(s).issues.includes('Rank 1: one slot takes only a curriculum spell'), source(s).issues)
  act(s, 'unprepare', { rank: 1, index: 0 })
  act(s, 'prepare', { rank: 1, spell: 'spell:force-barrage' })
  assert.ok(!source(s).issues.some((i) => i.includes('curriculum')))
})

test('spells are added outside level-up, and forgetting one takes it from everywhere', async () => {
  const s = await wizard()
  learn(s, 1, START)
  act(s, 'learnSpell', { spell: 'spell:command' })
  act(s, 'prepare', { rank: 1, spell: 'spell:command' })
  act(s, 'prepare', { rank: 1, spell: 'spell:grease' })
  assert.ok(names(source(s).spellbook).includes('Command'))
  act(s, 'forgetSpell', { spell: 'spell:command' })
  act(s, 'forgetSpell', { spell: 'spell:grease' })
  assert.ok(!names(source(s).spellbook).some((n) => ['Command', 'Grease'].includes(n)))
  assert.deepEqual(source(s).prepared[1] || [], [])
  assert.equal(status(s, `spells:${KEY}:1`), 'todo')
})

test('slot use is table state per rank, rests give it back, and prepared spells are saved', async () => {
  const s = await wizard(BATTLE, 3)
  learn(s, 1, START)
  act(s, 'prepare', { rank: 1, spell: 'spell:grease' })
  act(s, 'useSlots', { rank: 1, used: 2 })
  act(s, 'useSlots', { rank: 2, used: 9 })
  assert.deepEqual(source(s).used, { 1: 2, 2: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.deepEqual(source(s).used, { 1: 2, 2: 3 })

  const document = s.write({ id: '00000000-0000-4000-8000-000000000737', name: 'Ysolde', now: '2026-12-25T00:00:00.000Z' })
  assert.deepEqual(document.choices.spellcasting.sources, [{ key: KEY, kind: 'class', name: 'Wizard', prepared: { 1: [{ id: 'spell:grease', name: 'Grease' }] } }])
  assert.ok(!JSON.stringify(document.choices).includes('used'))
  const again = await open({ document, table: s.table })
  assert.deepEqual([again.view.casting[0].used, names(again.view.casting[0].prepared[1])], [{ 1: 2, 2: 3 }, ['Grease']])

  s.apply({ type: 'rest', kind: '8h' })
  assert.deepEqual(source(s).used, {})
})

test('slots take a custom modifier per rank, ranks outside the table too', async () => {
  const s = await wizard(UNIFIED)
  s.apply({ type: 'setModifier', stat: `spell-slots:${KEY}:1`, amount: 1 })
  s.apply({ type: 'setModifier', stat: `spell-slots:${KEY}:3`, amount: 2 })
  assert.deepEqual(slots(s), { 1: 3, 3: 2 })
  assert.deepEqual([source(s).table.slots, source(s).modifiers], [{ 1: 2 }, { 1: 1, 3: 2 }])
  assert.match(source(s).table.cite, /Player Core/)
})

test('spell DC and attack are stats of the source', async () => {
  const s = await wizard(BATTLE, 7)
  // Int +4, expert from 7th, level 7.
  assert.deepEqual([value(s, `spell-dc:${KEY}`), value(s, `spell-attack:${KEY}`)], [10 + 4 + 4 + 7, 4 + 4 + 7])
})

test('a character without spellcasting has no source and no spells step', async () => {
  const s = choose(await open(), { class: 'Fighter' })
  assert.deepEqual(s.view.casting, [])
  assert.ok(!s.view.plan.some((x) => x.kind === 'spells'))
})
