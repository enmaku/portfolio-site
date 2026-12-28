// The Sorcerer beyond its ladder and spell tables (Player Core 2 pg. 144-159 and the Sorcerer multiclass archetype): the
// bloodlines, the archetype, the class feats that change the spells and their prerequisites. Spontaneous casting itself is
// in ../sorcerer.test.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat, status } from '../testing.js'
import { character } from '../ladders/ladder.js'

const KEY = 'class:sorcerer'
const BLOODLINE = 'granted:class:bloodline'
const sorcerer = async (bloodline = 'imperial', level = 1, choices = {}) => {
  const s = await character({ class: 'Sorcerer', key: 'cha', choices: { [BLOODLINE]: `classFeature:bloodline-${bloodline}` } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const source = (s) => s.view.casting.find((c) => c.key === KEY)
const act = (s, type, more) => s.apply({ type, source: KEY, ...more })
const rank = (s, skill) => stat(s, `skill:${skill}`).rank
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name)
const names = (list = []) => list.map((x) => x.name)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)

// Each bloodline's entry: tradition, skills, the initial, advanced and greater bloodline spells.
const BLOODLINES = [
  ['aberrant', 'occult', ['intimidation', 'occultism'], ['Tentacular Limbs', 'Aberrant Whispers', 'Unusual Anatomy']],
  ['aesir', 'divine', ['intimidation', 'religion'], ['Barbed Spear', 'Wings of the Valkyrie', 'Let Not the Fallen Rest']],
  ['angelic', 'divine', ['diplomacy', 'religion'], ['Angelic Halo', 'Angelic Wings', 'Celestial Brand']],
  ['demonic', 'divine', ['intimidation', 'religion'], ["Glutton's Jaws", 'Swamp of Sloth', 'Chthonian Wrath']],
  ['diabolic', 'divine', ['deception', 'religion'], ['Diabolic Edict', 'Embrace the Pit', 'Hellfire Plume']],
  ['draconic', 'occult', ['intimidation', 'occultism'], ['Flurry of Claws', 'Dragon Breath', 'Dragon Wings'], { dragonBloodline: 'occult' }],
  ['elemental', 'primal', ['intimidation', 'nature'], ['Elemental Toss', 'Elemental Motion', 'Elemental Blast'], { elementalBloodline: 'fire' }],
  ['fey', 'primal', ['deception', 'nature'], ['Faerie Dust', 'Fey Disappearance', 'Fey Glamour']],
  ['genie', 'arcane', ['arcana', 'deception'], ["Genie's Veil", "Heart's Desire", 'Wish-Twisted Form'], { genie: 'janni' }],
  ['hag', 'occult', ['deception', 'occultism'], ['Jealous Hex', 'Horrific Visage', "You're Mine"]],
  ['harrow', 'occult', ['occultism', 'performance'], ['Unraveling Blast', 'Invoke the Harrow', 'Rewrite Possibility']],
  ['imperial', 'arcane', ['arcana', 'society'], ['Ancestral Memories', 'Extend Blood Magic', 'Arcane Countermeasure']],
  ['nymph', 'primal', ['diplomacy', 'nature'], ["Nymph's Token", 'Blinding Beauty', 'Establish Ward']],
  ['phoenix', 'primal', ['diplomacy', 'nature'], ['Rejuvenating Flames', 'Shroud of Flame', 'Cleansing Flames']],
  ['psychopomp', 'divine', ['intimidation', 'religion'], ['Sepulchral Mask', 'Spirit Veil', 'Shepherd of Souls']],
  ['shadow', 'occult', ['occultism', 'stealth'], ['Dim the Light', 'Steal Shadow', 'Consuming Darkness']],
  ['undead', 'divine', ['intimidation', 'religion'], ["Undeath's Blessing", 'Drain Life', 'Grasping Grave']],
  ['wyrmblessed', 'divine', ['intimidation', 'religion'], ['Flurry of Claws', 'Dragon Breath', 'Dragon Wings'], { dragonBloodline: 'sky-spirit' }],
]

test('all eighteen bloodlines give their tradition, skills, granted spells and focus spells', async () => {
  for (const [bloodline, tradition, skills, spells, variant = {}] of BLOODLINES) {
    const s = await sorcerer(bloodline)
    for (const [flag, v] of Object.entries(variant)) {
      const slot = `${BLOODLINE}#${flag}`
      const pick = s.view.choice(slot).options.find((o) => o.id === v) || s.view.choice(slot).options[0]
      choose(s, { [slot]: pick.id })
    }
    for (const skill of skills) assert.equal(rank(s, skill), 1, `${bloodline}: ${skill}`)
    assert.equal(source(s).tradition, tradition, bloodline)
    assert.equal(source(s).cantrips.filter((c) => c.from === 'granted').length, 1, `${bloodline}: cantrip`)
    assert.equal(source(s).repertoire[1].filter((c) => c.from === 'granted').length, 1, `${bloodline}: 1st`)
    assert.deepEqual(focus(s), [spells[0]], bloodline)
    s.apply({ type: 'setLevel', level: 10 })
    choose(s, { 'class-6': 'Advanced Bloodline', 'class-10': 'Greater Bloodline' })
    assert.deepEqual(focus(s).sort(), [...spells].sort(), bloodline)
    assert.equal(status(s, 'class-6'), 'ok', bloodline)
    for (let r = 1; r <= 5; r++) assert.equal(source(s).repertoire[r].filter((c) => c.from === 'granted').length, 1, `${bloodline}: rank ${r}`)
  }
})

test('a bloodline skill trained already gives another at 1st level', async () => {
  const s = await character({ class: 'Sorcerer', key: 'cha', choices: { [BLOODLINE]: 'classFeature:bloodline-imperial' } })
  const before = s.view.choice('skills:class').count
  // Scholar trains Arcana, which the bloodline does too.
  choose(s, { background: 'Scholar' })
  choose(s, { 'background#skill': 'arcana' })
  assert.equal(s.view.choice('skills:class').count, before + 1)
})

const WIZARD = { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Wizard' }
const multiclass = async (level, bloodline = 'imperial') => {
  const s = choose(await open(), WIZARD)
  choose(s, { 'boosts-1': { ancestry: ['str', 'cha'], background: ['str'], backgroundFree: ['con'], class: ['int'], free: ['cha', 'dex', 'con', 'int'] } })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Sorcerer Dedication', 'granted:class-2': `classFeature:bloodline-${bloodline}` })
}
const TRAINED = 'granted:granted:class-2:trained'

test('Sorcerer Dedication trains the bloodline’s skills, another for each already trained, and gives no focus spell', async () => {
  const s = await multiclass(2, 'demonic')
  assert.equal(rank(s, 'intimidation'), 1)
  assert.equal(rank(s, 'religion'), 1)
  assert.equal(s.view.slot(TRAINED), null)
  assert.deepEqual(focus(s), [])

  const trained = await multiclass(2, 'imperial') // the wizard has Arcana
  assert.equal(rank(trained, 'society'), 1)
  assert.equal(trained.view.choice(TRAINED).count, 1)
  choose(trained, { [TRAINED]: ['stealth'] })
  assert.equal(rank(trained, 'stealth'), 1)
})

test('the archetype’s bloodline spells, its class feats and its casting', async () => {
  const s = await multiclass(12)
  choose(s, { [TRAINED]: ['stealth'], 'class-4': 'Basic Bloodline Spell', 'class-6': 'Basic Blood Potency', 'class-8': 'Basic Sorcerer Spellcasting', 'class-10': 'Advanced Bloodline' })
  assert.deepEqual(focus(s), ['Ancestral Memories', 'Extend Blood Magic'])
  assert.equal(s.view.sheet.focus.sources.sorcerer.tradition, 'arcane')
  assert.equal(s.view.sheet.focus.pool, 2)
  assert.equal(option(s, 'class-8', 'Basic Sorcerer Spellcasting').status, 'ok')
  assert.ok(s.view.choice('granted:class-6').options.some((o) => o.name === 'Reach Spell'))
  const caster = s.view.casting.find((c) => c.key === 'archetype:sorcerer')
  assert.equal(caster.tradition, 'arcane')
  assert.deepEqual(caster.uses, [])
})

test('prerequisites that name a bloodline or its spells are checked', async () => {
  const s = await sorcerer('imperial', 12)
  assert.equal(option(s, 'class-4', 'Arcane Evolution').status, 'ok')
  for (const name of ['Divine Evolution', 'Occult Evolution', 'Primal Evolution']) assert.equal(option(s, 'class-4', name).status, 'unmet', name)
  assert.equal(option(s, 'class-12', 'Bloodline Focus').status, 'ok')
  choose(s, { 'class-4': 'Arcane Evolution' })
  assert.equal(option(s, 'class-12', 'Greater Physical Evolution').status, 'ok')
  const w = await multiclass(12)
  choose(w, { [TRAINED]: ['stealth'], 'class-4': 'Basic Blood Potency', 'class-6': 'Advanced Blood Potency' })
  const slot = 'granted:class-6:feat'
  assert.equal(option(w, slot, 'Advanced Bloodline').status, 'high') // sorcerer level 3
  choose(w, { 'class-12': 'Advanced Blood Potency' })
  assert.equal(option(w, 'granted:class-12:feat', 'Advanced Bloodline').status, 'unmet')
})

test('Crossblooded Evolution gives no skills, tradition, gifts or focus spells of the second bloodline', async () => {
  const s = await sorcerer('imperial', 8, { 'class-8': 'Crossblooded Evolution', 'granted:class-8': 'classFeature:bloodline-demonic' })
  assert.equal(rank(s, 'religion'), 0)
  assert.equal(source(s).tradition, 'arcane')
  assert.deepEqual(focus(s), ['Ancestral Memories'])
  assert.ok(!names(source(s).repertoire[1]).includes('Fear'))
})

test('Greater Crossblooded Evolution takes up to three of the second bloodline’s gifts, heightened, besides the repertoire', async () => {
  const s = await sorcerer('imperial', 18, { 'class-8': 'Crossblooded Evolution', 'granted:class-8': 'classFeature:bloodline-demonic', 'class-18': 'Greater Crossblooded Evolution' })
  const size = source(s).repSize[9]
  const cantrips = source(s).cantripSlots
  const { options } = source(s).crossblooded
  assert.equal(options.length, 10)
  for (const spell of ['spell:fear', 'spell:slow', 'spell:caustic-blast', 'spell:enlarge']) act(s, 'setCrossblooded', { spell, on: true })
  assert.equal(source(s).crossblooded.chosen, 3)
  assert.deepEqual(names(source(s).repertoire[9]).filter((n) => ['Fear', 'Slow'].includes(n)).sort(), ['Fear', 'Slow'])
  assert.ok(names(source(s).cantrips).includes('Caustic Blast'))
  assert.equal(source(s).repSize[9], size + 2)
  assert.equal(source(s).cantripSlots, cantrips + 1)
  assert.ok(!source(s).issues.some((i) => /Fear|Slow|Caustic/.test(i)), source(s).issues.join())
  const document = s.write({ id: '00000000-0000-4000-8000-000000000781', name: 'Ilse', now: '2026-12-26T00:00:00.000Z' })
  const again = await open({ document })
  assert.equal(again.view.casting[0].crossblooded.chosen, 3)
  act(s, 'setCrossblooded', { spell: 'spell:fear', on: false })
  assert.equal(source(s).repSize[9], size + 1)
})

test('Divine and Primal Evolution add a slot of the highest rank up to 9th for their two spells', async () => {
  for (const [bloodline, feat, spells] of [['demonic', 'Divine Evolution', ['Heal', 'Harm']], ['fey', 'Primal Evolution', ['Summon Animal', 'Summon Plant or Fungus']]]) {
    const s = await sorcerer(bloodline, 5, { 'class-4': feat })
    const [row] = source(s).uses
    assert.deepEqual([row.name, row.rank, row.max, row.used, names(row.spells)], [feat, 3, 1, 0, spells])
    act(s, 'useExtra', { key: row.key, used: 1 })
    assert.equal(source(s).uses[0].used, 1)
    s.apply({ type: 'rest', kind: 'refocus' })
    assert.equal(source(s).uses[0].used, 1)
    s.apply({ type: 'rest', kind: '8h' })
    assert.equal(source(s).uses[0].used, 0)
    s.apply({ type: 'setLevel', level: 20 })
    assert.equal(source(s).uses[0].rank, 9)
  }
})

test('Greater Physical and Greater Vital Evolution are counted by the day', async () => {
  const s = await sorcerer('fey', 16, { 'class-4': 'Primal Evolution', 'class-12': 'Greater Physical Evolution', 'class-16': 'Greater Vital Evolution' })
  assert.deepEqual(source(s).uses.map((u) => [u.name, u.max]), [['Primal Evolution', 1], ['Greater Physical Evolution', 1], ['Greater Vital Evolution', 2]])
  act(s, 'useExtra', { key: 'feat:greater-vital-evolution', used: 5 })
  assert.equal(source(s).uses[2].used, 2)
})

test('Arcane Evolution: a spell for the day, a signature spell if it is known and added if not', async () => {
  const s = await sorcerer('imperial', 5, { 'class-4': 'Arcane Evolution' })
  const size = source(s).repSize[2]
  act(s, 'setDaily', { key: 'feat:arcane-evolution', spell: 'spell:invisibility', rank: 2 })
  assert.deepEqual(source(s).repertoire[2].filter((r) => r.from === 'daily').map((r) => r.name), ['Invisibility'])
  assert.equal(source(s).repSize[2], size + 1)
  act(s, 'setDaily', { key: 'feat:arcane-evolution', spell: 'spell:dispel-magic', rank: 2 })
  assert.deepEqual(source(s).signature[2], ['spell:dispel-magic'])
  assert.equal(source(s).repSize[2], size)
  assert.ok(!source(s).issues.some((i) => /signature/.test(i)), source(s).issues.join())
  assert.equal(s.view.character.spellcasting.sources.length, 0)
  s.apply({ type: 'rest', kind: '8h' })
  assert.equal(source(s).daily[0].spell, null)
  assert.deepEqual(source(s).signature, {})
})

test('Occult Evolution: one mental occult spell added for the day', async () => {
  const s = await sorcerer('hag', 5, { 'class-4': 'Occult Evolution' })
  const [row] = source(s).daily
  assert.deepEqual([row.tradition, row.trait, row.unknown], ['occult', 'mental', true])
  act(s, 'setDaily', { key: row.key, spell: 'spell:fear', rank: 1 })
  assert.ok(names(source(s).repertoire[1]).includes('Fear'))
  act(s, 'setDaily', { key: row.key, spell: null })
  assert.ok(!names(source(s).repertoire[1]).includes('Fear'))
})

test('Bloodline Paragon gives one 10th-rank slot and Bloodline Perfection a second', async () => {
  const s = await sorcerer('imperial', 20)
  assert.equal(source(s).slots[10], 1)
  choose(s, { 'class-20': 'Bloodline Perfection' })
  assert.equal(source(s).slots[10], 2)
  assert.equal(value(s, `spell-slots:${KEY}:10`), 2)
  assert.deepEqual(stat(s, `spell-slots:${KEY}:10`).lines.map((l) => [l.label, l.value]).slice(-1), [['Bloodline Perfection', 1]])
})

test('Bloodline Focus: Refocus fills the pool', async () => {
  const s = await sorcerer('imperial', 12, { 'class-6': 'Advanced Bloodline', 'class-10': 'Greater Bloodline' })
  s.apply({ type: 'useFocus', used: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 2)
  choose(s, { 'class-12': 'Bloodline Focus' })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
})
