// Spontaneous casting (#738), the sorcerer. Expected numbers are Player Core 2's: the Sorcerer Spells per Day table, "Spell
// Repertoire", "Signature Spells", "Bloodline" and "Bloodline Paragon" (from pg. 144).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, ids, status } from './testing.js'
import { bloodlineOf } from './casting/bloodline.js'
import { loadBundleFromDisk } from '../editor/rules/bundleFromDisk.js'

const KEY = 'class:sorcerer'
const SORCERER = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Sorcerer' }
const IMPERIAL = { 'granted:class:bloodline': 'classFeature:bloodline-imperial' }

async function sorcerer(level = 1, bloodline = IMPERIAL) {
  const s = choose(await open(), { ...SORCERER, ...bloodline })
  if (level > 1) s.apply({ type: 'setLevel', level })
  return s
}
const source = (s) => s.view.casting[0]
const slots = (s) => Object.fromEntries(source(s).ranks.map((r) => [r, source(s).slots[r]]))
const slotId = (level) => `spells:${KEY}:${level}`
const learn = (s, level, names) => s.apply({ type: 'choose', slot: slotId(level), value: names.map((n) => `spell:${n}`) })
const act = (s, type, more) => s.apply({ type, source: KEY, ...more })
const names = (list = []) => list.map((x) => x.name)
const START = ['shield', 'light', 'message', 'sigil', 'mystic-armor', 'grease']

// Slots by rank from 1st, one row per level; cantrips are always 5.
const PER_DAY = ['3', '4', '43', '44', '443', '444', '4443', '4444', '44443', '44444', '444443', '444444', '4444443', '4444444', '44444443', '44444444', '444444443', '444444444', '4444444441', '4444444441']

test('slots, cantrips and repertoire size at every level', async () => {
  const s = await sorcerer()
  for (const [i, row] of PER_DAY.entries()) {
    s.apply({ type: 'setLevel', level: i + 1 })
    const table = Object.fromEntries([...row].map((n, r) => [r + 1, Number(n)]))
    assert.deepEqual(slots(s), table, `level ${i + 1}`)
    // A spell for each slot up to rank 9; Bloodline Paragon gives two 10th-rank spells for its one slot.
    assert.deepEqual(source(s).repSize, { ...table, ...(table[10] && { 10: 2 }) }, `level ${i + 1} repertoire`)
    assert.equal(source(s).cantripSlots, 5)
  }
})

test('the levels that grant spells have a repertoire step before their feats', async () => {
  const s = await sorcerer(20)
  const read = (level) => { const w = s.view.choice(slotId(level)); return [w.cantrips, w.spells, w.cap] }
  assert.deepEqual(read(1), [4, 2, 1])
  for (let level = 2; level <= 18; level++) assert.deepEqual(read(level), [0, level % 2 ? 2 : 1, Math.ceil(level / 2)], `level ${level}`)
  assert.deepEqual(read(19), [0, 2, 10])
  assert.equal(s.view.slot(slotId(20)), null)
  assert.equal(s.view.slot(slotId(1)).label, 'Repertoire: starting spells')
  const at = ids(s, 2)
  assert.ok(at.indexOf(slotId(2)) < at.indexOf('class-2'), at)
})

test('every bloodline grants a cantrip and a spell of each rank to 9th, in every variant', async () => {
  const bundle = await loadBundleFromDisk()
  const book = { list: (category) => bundle.entries.filter((e) => e.category === category) }
  const bloodlines = bundle.entries.filter((e) => e.system?.traits?.otherTags?.includes('sorcerer-bloodline'))
  assert.equal(bloodlines.length, 18)
  for (const entry of bloodlines) {
    const choice = entry.system.rules.find((r) => r.key === 'ChoiceSet' && ['dragonBloodline', 'elementalBloodline', 'genie'].includes(r.flag))
    for (const option of choice?.choices || [{}]) {
      const { tradition, gifts } = bloodlineOf(book, entry, { picked: option.value })
      const label = `${entry.id} ${option.value?.slug || option.value || ''}`
      assert.ok(['arcane', 'divine', 'occult', 'primal'].includes(tradition), label)
      assert.deepEqual(Object.keys(gifts).map(Number), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], label)
    }
  }
})

test('the bloodline’s spells come by themselves, at the ranks the character casts', async () => {
  const s = await sorcerer(1)
  assert.deepEqual([names(source(s).cantrips), names(source(s).repertoire[1])], [['Detect Magic'], ['Force Barrage']])
  s.apply({ type: 'setLevel', level: 3 })
  assert.deepEqual(source(s).repertoire[2].map((r) => [r.name, r.from]), [['Dispel Magic', 'granted']])
  assert.equal(source(s).tradition, 'arcane')
  assert.ok(!JSON.stringify(s.view.character.spellcasting).includes('dispel'))
  // Elemental: the element decides some of them.
  const air = await sorcerer(1, { 'granted:class:bloodline': 'classFeature:bloodline-elemental', 'granted:class:bloodline#elementalBloodline': 'air' })
  assert.deepEqual([names(source(air).cantrips), names(source(air).repertoire[1]), source(air).tradition], [['Gale Blast'], ['Tailwind'], 'primal'])
})

test('a repertoire step is done when its counts are met, and learns spells at its rank', async () => {
  const s = await sorcerer(3)
  assert.equal(status(s, slotId(1)), 'todo')
  learn(s, 1, START)
  assert.equal(status(s, slotId(1)), 'ok')
  // Grease and Mystic Armor again at rank 2 is a choice the rules allow: heightened.
  learn(s, 3, ['grease', 'invisibility'])
  assert.deepEqual(s.view.character.slots[slotId(3)].value.map((r) => [r.id, r.rank]), [['spell:grease', 2], ['spell:invisibility', undefined]])
  assert.equal(status(s, slotId(3)), 'ok')
  assert.deepEqual(names(source(s).repertoire[2]), ['Dispel Magic', 'Grease', 'Invisibility'])
  // The same spell at a rank it is already known at, and a granted one.
  learn(s, 2, ['grease'])
  assert.deepEqual(s.view.slot(slotId(2)).problems.map((p) => p.code), ['taken-twice:spell:grease'])
  learn(s, 2, ['force-barrage'])
  assert.match(s.view.slot(slotId(2)).problems[0].why, /bloodline/)
  learn(s, 2, ['invisibility'])
  assert.deepEqual(s.view.slot(slotId(2)).problems.map((p) => p.code), ['rank:spell:invisibility'])
})

test('a spell is learned at any rank up to the highest, outside the level steps too', async () => {
  const s = await sorcerer(5)
  act(s, 'learnSpell', { spell: 'spell:grease' })
  act(s, 'learnSpell', { spell: 'spell:grease', rank: 3 })
  act(s, 'learnSpell', { spell: 'spell:light' })
  const c = source(s)
  assert.ok(names(c.repertoire[1]).includes('Grease') && names(c.repertoire[3]).includes('Grease'))
  assert.ok(names(c.cantrips).includes('Light'))
  assert.deepEqual(s.view.character.spellcasting.sources[0].repertoire, { 1: [{ id: 'spell:grease', name: 'Grease' }], 3: [{ id: 'spell:grease', name: 'Grease', rank: 3 }] })
  act(s, 'forgetSpell', { spell: 'spell:grease', rank: 1 })
  assert.ok(!names(source(s).repertoire[1]).includes('Grease') && names(source(s).repertoire[3]).includes('Grease'))
  // A granted spell stays.
  act(s, 'forgetSpell', { spell: 'spell:force-barrage', rank: 1 })
  assert.ok(names(source(s).repertoire[1]).includes('Force Barrage'))
})

test('forgetting and swapping change the level step that learned the spell', async () => {
  const s = await sorcerer(3)
  learn(s, 1, START)
  act(s, 'swapSpell', { spell: 'spell:light', to: 'spell:daze' })
  assert.deepEqual(s.view.character.slots[slotId(1)].value.map((r) => r.id.slice(6)), ['shield', 'daze', 'message', 'sigil', 'mystic-armor', 'grease'])
  act(s, 'forgetSpell', { spell: 'spell:grease', rank: 1 })
  assert.ok(!names(source(s).repertoire[1]).includes('Grease'))
  assert.equal(status(s, slotId(1)), 'todo')
})

test('one signature spell a rank from 3rd level', async () => {
  const s = await sorcerer(2)
  assert.equal(source(s).signing, null)
  s.apply({ type: 'setLevel', level: 3 })
  learn(s, 1, START)
  assert.deepEqual(source(s).signing, { extra: 0, maxRank: 3 })
  act(s, 'setSignature', { spell: 'spell:grease', rank: 1, on: true })
  act(s, 'setSignature', { spell: 'spell:dispel-magic', rank: 2, on: true })
  act(s, 'setSignature', { spell: 'spell:mystic-armor', rank: 1, on: true })
  assert.deepEqual(source(s).signature, { 1: ['spell:mystic-armor'], 2: ['spell:dispel-magic'] })
  act(s, 'swapSpell', { spell: 'spell:mystic-armor', rank: 1, to: 'spell:fear' })
  assert.deepEqual(source(s).signature[1], ['spell:fear'])
  act(s, 'forgetSpell', { spell: 'spell:fear', rank: 1 })
  act(s, 'setSignature', { spell: 'spell:dispel-magic', rank: 2, on: false })
  assert.deepEqual(source(s).signature, {})
})

test('Signature Spell Expansion allows two more, of rank 3 or lower', async () => {
  const s = await sorcerer(20)
  s.apply({ type: 'choose', slot: 'class-20', value: 'feat:signature-spell-expansion' })
  learn(s, 1, START)
  for (const spell of ['grease', 'mystic-armor', 'force-barrage']) act(s, 'setSignature', { spell: `spell:${spell}`, rank: 1, on: true })
  assert.deepEqual(source(s).signature[1].length, 3)
  act(s, 'setSignature', { spell: 'spell:dispel-magic', rank: 2, on: true })
  act(s, 'setSignature', { spell: 'spell:invisibility', rank: 2, on: true })
  assert.deepEqual(source(s).signature[2], ['spell:invisibility'])
  assert.ok(!source(s).issues.some((i) => /signature/.test(i)), source(s).issues)
})

test('the repertoire is flagged where it is short, over, or off the tradition’s list', async () => {
  const s = await sorcerer(1)
  assert.ok(source(s).issues.includes('Cantrips known: 1 of 5'), source(s).issues)
  assert.ok(source(s).issues.includes('Rank 1 repertoire: 1 of 3'))
  act(s, 'learnSpell', { spell: 'spell:heal' })
  assert.ok(source(s).issues.includes('Heal is not on the arcane list'))
  learn(s, 1, START)
  act(s, 'forgetSpell', { spell: 'spell:heal' })
  assert.deepEqual(source(s).issues, [])
})

test('the repertoire, signatures and slot use are saved and reopen', async () => {
  const s = await sorcerer(3)
  learn(s, 1, START)
  learn(s, 3, ['grease'])
  act(s, 'learnSpell', { spell: 'spell:fear' })
  act(s, 'setSignature', { spell: 'spell:grease', rank: 1, on: true })
  act(s, 'useSlots', { rank: 1, used: 2 })
  const document = s.write({ id: '00000000-0000-4000-8000-000000000738', name: 'Ilse', now: '2026-12-26T00:00:00.000Z' })
  assert.deepEqual(document.choices.spellcasting.sources, [{ key: KEY, kind: 'class', name: 'Sorcerer', repertoire: { 1: [{ id: 'spell:fear', name: 'Fear' }] }, signature: { 1: ['spell:grease'] } }])
  const again = await open({ document, table: s.table })
  assert.deepEqual([again.view.casting[0].repertoire, again.view.casting[0].signature, again.view.casting[0].used], [source(s).repertoire, source(s).signature, { 1: 2 }])
})

test('spell DC and attack are Charisma stats of the source', async () => {
  const s = await sorcerer(7)
  const cha = s.view.sheet.attributes.cha.modifier
  assert.deepEqual([value(s, `spell-dc:${KEY}`), value(s, `spell-attack:${KEY}`)], [10 + cha + 4 + 7, cha + 4 + 7])
})

test('an adapted cantrip is in the repertoire, in the place of one the player drops', async () => {
  const s = await sorcerer(2)
  s.apply({ type: 'choose', slot: 'class-2', value: 'feat:adapted-cantrip' })
  choose(s, { 'class-2#adaptedCantripTradition': 'divine' })
  const step = s.view.plan.find((x) => x.id.startsWith('class-2#') && x.id !== 'class-2#adaptedCantripTradition')
  const pick = s.view.choice(step.id).options.find((o) => !source(s).cantrips.some((c) => c.id.endsWith(o.id.split(':').pop())))
  choose(s, { [step.id]: pick.id })
  const got = source(s).cantrips.find((c) => c.id === `spell:${pick.id.split(':').pop()}`)
  assert.equal(got?.from, 'granted')
  assert.ok(!source(s).issues.some((i) => i.includes('list')), source(s).issues.join())
})
