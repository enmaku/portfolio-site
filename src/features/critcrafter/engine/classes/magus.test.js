// The Magus beyond its ladder (Impossible Magic pg. 9-24 and 88): the bounded spellcasting table, hybrid studies, studious
// spells, conflux spells and the multiclass archetype.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat } from '../testing.js'
import { character } from '../ladders/ladder.js'

const KEY = 'class:magus'
const STUDY = 'granted:class:hybrid-study'
const magus = async (study = 'Laughing Shadow', level = 1, choices = {}) => {
  const s = await character({ class: 'Magus', key: 'str', choices: { [STUDY]: study } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const caster = (s, key = KEY) => s.view.casting.find((c) => c.key === key)
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.spell.replace('spell:', '')).sort()
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const book = (s) => (caster(s)?.spellbook || []).map((r) => r.name)

test('prepared slots follow the bounded Magus Spells per Day table, five cantrips a day', async () => {
  const at = {
    1: { 1: 1 }, 5: { 1: 2, 2: 2, 3: 1 }, 10: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2 },
    15: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2, 8: 1 }, 20: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2, 8: 2, 9: 2 },
  }
  const s = await magus('Laughing Shadow')
  for (const [level, slots] of Object.entries(at)) {
    s.apply({ type: 'setLevel', level: Number(level) })
    assert.equal(caster(s).type, 'prepared')
    assert.equal(caster(s).tradition, 'arcane')
    assert.equal(caster(s).ability, 'int')
    assert.deepEqual(caster(s).slots, slots, `slots at ${level}`)
    assert.equal(caster(s).cantripSlots, 5, `cantrips at ${level}`)
  }
  const step = (level) => s.view.choice(`spells:${KEY}:${level}`)
  assert.deepEqual([step(1).cantrips, step(1).spells], [8, 5])
  assert.deepEqual([step(2).cantrips, step(2).spells], [0, 2])
  assert.equal(option(s, 'spells:class:magus:1', 'Shield') !== undefined, true)
  const expanded = await magus('Laughing Shadow', 2, { 'class-2': 'Cantrip Expansion' })
  assert.equal(caster(expanded).cantripSlots, 7)
})

test('every hybrid study gives its conflux spell, at arcane Int, and its studious spells join the spellbook', async () => {
  const studies = [
    ['Aloof Firmament', 'sky-laughs-at-waves', ['Water Walk', 'Wall of Wind', 'Variable Gravity']],
    ['Inexorable Iron', 'thunderous-strike', ['Enlarge', 'Earthbind', 'Planar Tether']],
    ['Laughing Shadow', 'dimensional-assault', ['Blur', 'Ghostly Weapon', 'Translocate']],
    ['Resurgent Maelstrom', 'turbulent-tide', ['Water Walk', 'Aqueous Orb', 'Unfettered Movement']],
    ['Sparkling Targe', 'shielding-strike', ['Resist Energy', 'Warding Aggression', 'Mountain Resilience']],
    ['Starlit Span', 'shooting-star', ['Telekinetic Maneuver', 'Wall of Wind', 'Unfettered Movement']],
    ['Twisting Tree', 'spinning-staff', ['Oaken Resilience', 'Slow', 'Flicker']],
    ['Twofold Tine', 'force-fling', ['Blur', 'Gravity Well', 'Unfettered Movement']],
    ['Unfurling Brocade', 'home-among-mulberry-leaves', ['Web', 'Whirling Scarves', 'Planar Tether']],
    ['Volatile Spark', 'booming-blast', ['Entangling Flora', 'Earthbind', 'Seal Fate']],
  ]
  for (const [name, spell, studious] of studies) {
    const s = await magus(name, 13)
    assert.deepEqual(focus(s), [spell], name)
    assert.equal(s.view.sheet.focus.sources.magus.tradition, 'arcane', name)
    assert.equal(s.view.sheet.focus.sources.magus.attribute, 'int', name)
    assert.equal(s.view.sheet.focus.pool, 1, name)
    assert.deepEqual(book(s), ['Gecko Grip', 'Haste', 'Fly', ...studious], name)
  }
})

test('studious spells come at 7th, 11th and 13th, are marked, and carry the free-action text', async () => {
  const s = await magus('Laughing Shadow')
  const at = (level) => { s.apply({ type: 'setLevel', level }); return book(s) }
  assert.deepEqual(at(6), [])
  assert.deepEqual(at(7), ['Gecko Grip', 'Blur'])
  assert.deepEqual(at(10), ['Gecko Grip', 'Blur'])
  assert.deepEqual(at(11), ['Gecko Grip', 'Haste', 'Blur', 'Ghostly Weapon'])
  assert.deepEqual(at(13), ['Gecko Grip', 'Haste', 'Fly', 'Blur', 'Ghostly Weapon', 'Translocate'])
  const step = s.view.choice(`spells:${KEY}:7`)
  assert.equal(step.options.find((o) => o.name === 'Gecko Grip')?.known, 'taught')
  assert.equal(step.taughtNote, 'already in your spellbook as a studious spell')
  const gecko = s.view.entry('spell:gecko-grip')
  assert.ok(gecko.system.traits.otherTags.includes('studious-spell'))
  assert.match(gecko.added.map((a) => a.text).join(' '), /Arcane Cascade<\/a> as a free action/)
})

test('conflux focus feats raise the focus pool, and Conflux Focus makes Refocus fill it', async () => {
  const before = await magus('Laughing Shadow', 14, { 'class-2': 'Force Fang' })
  assert.deepEqual(focus(before), ['dimensional-assault', 'force-fang'])
  assert.equal(before.view.sheet.focus.pool, 2)
  assert.equal(before.view.sheet.refocusAll, false)
  before.apply({ type: 'useFocus', used: 2 })
  before.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(before.view.sheet.focus.used, 1)
  const s = await magus('Laughing Shadow', 14, { 'class-2': 'Force Fang', 'class-8': 'Runic Impression', 'class-12': 'Conflux Focus', 'class-14': 'Hasted Assault' })
  assert.equal(s.view.sheet.focus.pool, 3)
  s.apply({ type: 'useFocus', used: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})

test('prerequisites naming a hybrid study or the Dimensional Assault focus spell are checked; Spell Parry is not checked', async () => {
  const laughing = await magus('Laughing Shadow', 20, { 'class-2': 'Raise a Tome', 'class-6': 'Shielded Tome' })
  assert.equal(option(laughing, 'class-10', 'Dimensional Disappearance').status, 'ok')
  assert.equal(option(laughing, 'class-10', 'Distant Waterbird\'s Poise').status, 'unmet')
  assert.match(option(laughing, 'class-10', 'Distant Waterbird\'s Poise').why, /Aloof Firmament/)
  assert.equal(option(laughing, 'class-4', 'Expansive Spellstrike').status, 'ok')
  assert.equal(option(laughing, 'class-14', 'Preternatural Parry').status, 'unchecked')
  const iron = await magus('Inexorable Iron', 12)
  assert.equal(option(iron, 'class-10', 'Dimensional Disappearance').status, 'unmet')
  assert.equal(option(iron, 'class-4', 'Devastating Spellstrike').status, 'ok')
  assert.equal(option(iron, 'class-4', 'Distracting Spellstrike').status, 'unmet')
})

test('hybrid studies give their own benefits: Cat Fall, Shield Block, Reloading Cascade and the twisting staff', async () => {
  assert.ok(has(await magus('Aloof Firmament'), 'feat:cat-fall'))
  assert.ok(has(await magus('Sparkling Targe'), 'feat:shield-block'))
  assert.ok(has(await magus('Volatile Spark'), 'action:reloading-cascade'))
  const s = await magus('Twisting Tree')
  give(s, { staff: 'equipment:staff' })
  s.apply({ type: 'equip', uid: 'staff', on: true })
  assert.equal(stat(s, 'strike:staff').agile, true)
  assert.equal(stat(s, 'strike-damage:staff').value, 4)
  assert.match(s.view.sheet.strikes.find((x) => x.uid === 'staff').text, /^1d6/)
  s.apply({ type: 'setGrip', uid: 'staff', hands: 2 })
  assert.equal(stat(s, 'strike:staff').agile, false)
  assert.match(s.view.sheet.strikes.find((x) => x.uid === 'staff').text, /^1d8/)
})

test('Spellstrike and Arcane Cascade are granted, and Double Spellstrike comes at 19th', async () => {
  const s = await magus('Laughing Shadow', 18)
  assert.ok(has(s, 'action:spellstrike'))
  assert.ok(has(s, 'action:arcane-cascade'))
  assert.ok(!has(s, 'action:double-spellstrike'))
  s.apply({ type: 'setLevel', level: 19 })
  assert.ok(has(s, 'action:double-spellstrike'))
  assert.match(s.view.entry('spell:dimensional-assault').added.map((a) => a.text).join(' '), /recharge your Spellstrike/)
})

const member = async (level, feats = {}) => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' })
  choose(s, { 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Magus Dedication', ...feats })
}

test('the legacy Magus Dedication stays OGL, casts arcane Int cantrips and grows through Basic, Expert and Master Spellcasting', async () => {
  const s = await member(2)
  assert.equal(s.view.book.get('feat:magus-dedication').license, 'OGL')
  assert.equal(s.view.book.get('feat:magus-dedication').remaster, false)
  const c = caster(s, 'archetype:magus')
  assert.equal(c.type, 'prepared')
  assert.equal(c.tradition, 'arcane')
  assert.equal(c.ability, 'int')
  assert.equal(c.cantripSlots, 2)
  assert.deepEqual(c.slots, {})
  assert.deepEqual([s.view.choice('spells:archetype:magus:2').cantrips, s.view.choice('spells:archetype:magus:2').spells], [4, 0])
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { 'class-6': 'Basic Magus Spellcasting', 'class-12': 'Expert Magus Spellcasting' })
  assert.deepEqual(caster(s, 'archetype:magus').slots, { 1: 1, 2: 1, 3: 1, 4: 1 })
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'class-18': 'Master Magus Spellcasting' })
  assert.deepEqual(caster(s, 'archetype:magus').slots, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 })
})

test('Magus Dedication trains in another skill when Arcana was already trained', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' })
  choose(s, { 'skills:class': ['arcana', 'athletics', 'stealth'], 'boosts-1': { ancestry: ['str', 'int'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Magus Dedication' })
  assert.equal(stat(s, 'skill:arcana').rank, 1)
  const slot = 'granted:class-2:trained'
  assert.equal(s.view.choice(slot).count, 1)
  s.apply({ type: 'choose', slot, value: ['survival'] })
  assert.equal(stat(s, 'skill:survival').rank, 1)
})

test("the archetype's own mechanics: Spellstriker, Hybrid Study Spell, Basic and Advanced Martial Magic", async () => {
  const s = await member(6, { 'class-4': 'Spellstriker' })
  assert.ok(has(s, 'action:spellstrike'))
  assert.equal(option(s, 'class-6', 'Advanced Martial Magic').status, 'unmet')
  assert.match(option(s, 'class-6', 'Advanced Martial Magic').why, /Basic Martial Magic/)
  const magic = await member(6, { 'class-4': 'Basic Martial Magic', 'class-6': 'Advanced Martial Magic' })
  const basic = magic.view.choice('granted:class-4')
  assert.ok(basic.options.some((o) => o.name === 'Raise a Tome' && o.status === 'ok'))
  choose(magic, { 'granted:class-4': 'Raise a Tome' })
  assert.ok(has(magic, 'feat:raise-a-tome'))
  assert.equal(option(magic, 'granted:class-6:feat', 'Spirit Sheath').status, 'ok')
  assert.equal(option(magic, 'granted:class-6:feat', 'Devastating Spellstrike').status, 'high')
  const study = await member(4, { 'class-4': 'Hybrid Study Spell' })
  const spells = study.view.choice('class-4#hybridStudySpell')
  assert.equal(spells.options.length, 10)
  choose(study, { 'class-4#hybridStudySpell': 'Shooting Star' })
  assert.deepEqual(focus(study), ['shooting-star'])
  assert.equal(study.view.sheet.focus.pool, 1)
})
