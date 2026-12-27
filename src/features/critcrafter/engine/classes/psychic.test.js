// The Psychic beyond its ladder (Pathfinder Dark Archive (Remastered) pg. 9-25 and the Psychic multiclass archetype):
// the subconscious and conscious minds, psi cantrips and their amps, spontaneous casting, the feats and the archetype.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, stat, value, status, HUMAN_FIGHTER } from '../testing.js'
import { character } from '../ladders/ladder.js'

const KEY = 'class:psychic'
const MIND = 'granted:class:conscious-mind'
const SUB = 'granted:class:subconscious-mind'
const INT_MINDS = ['gathered-lore', 'precise-discipline']
const psychic = async (mind = 'the-distant-grasp', sub = 'gathered-lore', level = 1, choices = {}) => {
  const s = await character({ class: 'Psychic', key: INT_MINDS.includes(sub) ? 'int' : 'cha', choices: { [MIND]: `classFeature:${mind}`, [SUB]: `classFeature:${sub}` } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const source = (s, key = KEY) => s.view.casting.find((c) => c.key === key)
const names = (list = []) => list.map((x) => x.name)
const slotStep = (s, level, key = KEY) => { const w = s.view.choice(`spells:${key}:${level}`); return w && [w.cantrips, w.spells, w.cap] }
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const addedText = (s, id) => (s.view.entry(id).added || []).map((a) => a.text).join(' ')
const psi = (s, key = KEY) => source(s, key).cantrips.map((r) => r.name)

// Each conscious mind: its standard psi cantrips, its surface, deeper and deepest unique ones, and its first and ninth
// granted spells (Dark Archive (Remastered) pg. 16-23).
const MINDS = [
  ['the-distant-grasp', ['telekinetic-hand', 'telekinetic-projectile'], ['telekinetic-rend', 'vector-screen', 'dancing-blade'], 'Kinetic Ram', 'Implosion'],
  ['the-infinite-eye', ['detect-magic', 'guidance'], ['glimpse-weakness', 'omnidirectional-scan', 'foresee-the-path'], 'Sure Strike', 'Foresight'],
  ['the-oscillating-wave', ['frostbite', 'ignition'], ['thermal-stasis', 'entropic-wheel', 'redistribute-potential'], 'Breathe Fire', 'Falling Stars'],
  ['the-silent-whisper', ['daze', 'message'], ['forbidden-thought', 'shatter-mind', 'contagious-idea'], 'Mindlink', 'Telepathic Demand'],
  ['the-tangible-dream', ['figment', 'shield'], ['imaginary-weapon', 'astral-rain', 'hologram-cage'], 'Dizzying Colors', 'Resplendent Mansion'],
  ['the-unbound-step', ['phase-bolt', 'warp-step'], ['distortion-lens', 'ghostly-shift', 'tesseract-tunnel'], 'Thoughtful Gift', 'Bilocation'],
]

test('the subconscious mind sets the key attribute and the spellcasting attribute', async () => {
  for (const [sub, attr] of [['gathered-lore', 'int'], ['precise-discipline', 'int'], ['emotional-acceptance', 'cha'], ['wandering-reverie', 'cha']]) {
    const s = await psychic('the-distant-grasp', sub)
    assert.equal(s.view.sheet.keyAttribute, attr, sub)
    assert.equal(source(s).ability, attr, sub)
    const mod = s.view.sheet.attributes[attr].modifier
    assert.equal(mod, 4, sub)
    assert.equal(value(s, `spell-dc:${KEY}`), 10 + mod + 1 + 2, sub)
    assert.equal(value(s, `spell-attack:${KEY}`), mod + 1 + 2, sub)
    assert.deepEqual(s.view.choice('boosts-1').groups.find((g) => g.key === 'class').fixed, [attr], sub)
  }
})

test('slots, repertoire and cantrips follow the Psychic Spells per Day table', async () => {
  const s = await psychic()
  const SLOTS = { 1: [1], 5: [2, 2, 1], 10: [2, 2, 2, 2, 2], 15: [2, 2, 2, 2, 2, 2, 2, 1], 20: [2, 2, 2, 2, 2, 2, 2, 2, 2, 1] }
  const PSI = { 1: 3, 5: 3, 10: 5, 15: 5, 20: 5 }
  for (const [level, slots] of Object.entries(SLOTS)) {
    s.apply({ type: 'setLevel', level: Number(level) })
    const c = source(s)
    assert.deepEqual(Object.values(c.slots), slots, `level ${level}`)
    const repSize = Object.fromEntries(slots.map((n, i) => [i + 1, slots.length === 10 && i === 9 ? 2 : n + 1]))
    assert.deepEqual(c.repSize, repSize, `level ${level} repertoire`)
    assert.equal(c.cantripSlots, 3 + PSI[level], `level ${level} cantrips`)
  }
})

test('the level steps ask for three occult cantrips and a spell a rank; the conscious mind’s spells come granted', async () => {
  const s = await psychic('the-distant-grasp', 'gathered-lore', 20)
  assert.deepEqual([1, 2, 3, 6, 10, 19].map((l) => slotStep(s, l)), [[3, 1, 1], [0, 1, 1], [0, 1, 2], [0, 1, 3], [0, 1, 5], [0, 2, 10]])
  assert.equal(s.view.slot(`spells:${KEY}:20`), null)
  s.apply({ type: 'setLevel', level: 1 })
  s.apply({ type: 'choose', slot: `spells:${KEY}:1`, value: ['spell:shield', 'spell:light', 'spell:message', 'spell:fear'] })
  assert.equal(status(s, `spells:${KEY}:1`), 'ok')
  const c = source(s)
  assert.deepEqual(names(c.cantrips).sort(), ['Light', 'Message', 'Shield', 'Telekinetic Hand', 'Telekinetic Projectile', 'Telekinetic Rend'])
  assert.equal(c.repertoire[1].find((r) => r.name === 'Kinetic Ram').from, 'granted')
  assert.equal(c.repertoire[1].find((r) => r.name === 'Fear').from, 'step')
  assert.deepEqual(c.issues, [])
  // Each rank has the conscious mind's granted spell as it comes.
  s.apply({ type: 'setLevel', level: 20 })
  for (const r of [1, 5, 9]) assert.deepEqual(source(s).repertoire[r].filter((x) => x.from === 'granted').map((x) => x.name), [['Kinetic Ram', 'Telekinetic Haul', 'Implosion'][[1, 5, 9].indexOf(r)]])
})

test('each conscious mind gives its standard psi cantrips, its unique ones at 1st, 6th and 10th, and its granted spells', async () => {
  for (const [mind, standard, unique, first, ninth] of MINDS) {
    const s = await psychic(mind, 'gathered-lore', 5)
    assert.deepEqual(psi(s), [...standard.map((id) => s.view.book.get(`spell:${id}`).name), ...unique.slice(0, 1).map((id) => s.view.book.get(`spell:${id}`).name)], mind)
    assert.ok(source(s).cantrips.every((r) => r.from === 'granted'), mind)
    assert.equal(source(s).repertoire[1].find((r) => r.from === 'granted').name, first, mind)
    s.apply({ type: 'setLevel', level: 6 })
    assert.equal(psi(s).length, 4, `${mind}: deeper`)
    s.apply({ type: 'setLevel', level: 10 })
    assert.equal(psi(s).length, 5, `${mind}: deepest`)
    assert.deepEqual(psi(s).slice(2), unique.map((id) => s.view.book.get(`spell:${id}`).name), mind)
    s.apply({ type: 'setLevel', level: 20 })
    assert.equal(source(s).repertoire[9].find((r) => r.from === 'granted').name, ninth, mind)
  }
})

test('the conscious mind’s psi cantrips have their amp as readable text', async () => {
  for (const [mind, standard, unique] of MINDS) {
    const s = await psychic(mind, 'gathered-lore', 1)
    const feature = s.view.book.get(`classFeature:${mind}`).name
    for (const id of [standard[0], unique[0]]) {
      const entry = s.view.entry(`spell:${id}`)
      assert.ok(entry.altered?.includes(feature), `${mind}: ${id} altered by ${entry.altered}`)
      assert.ok(addedText(s, `spell:${id}`).length > 20, `${mind}: ${id} has its amp text`)
    }
  }
})

test('Cantrip Expansion, Signature Spell Expansion, Amp Focus, Conscious Spell Specialization and Mind Over Matter', async () => {
  const s = await psychic('the-distant-grasp', 'gathered-lore', 14, { 'class-2': 'Cantrip Expansion', 'class-10': 'Signature Spell Expansion (Psychic)', 'class-12': 'Amp Focus', 'class-14': 'Conscious Spell Specialization' })
  assert.equal(source(s).cantripSlots, 10) // three of the occult list, five psi (surface, deeper and deepest), two from Cantrip Expansion
  assert.deepEqual(source(s).signing, { extra: 2, maxRank: 3 })
  assert.deepEqual(Object.values(source(s).slots), [3, 3, 3, 3, 2, 2, 2])
  s.apply({ type: 'setLevel', level: 18 })
  assert.deepEqual(Object.values(source(s).slots), [3, 3, 3, 3, 3, 2, 2, 2, 2])
  // Amp Focus: Refocus fills the pool, even without a focus spell.
  s.apply({ type: 'useFocus', used: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0)
  s.apply({ type: 'setLevel', level: 20 })
  assert.equal(source(s).slots[10], 1) // Infinite Mind's 10th-rank slot
  choose(s, { 'class-20': 'Mind Over Matter' })
  assert.equal(source(s).slots[10], 2)
})

test('Parallel Breakthrough adds another conscious mind’s psi cantrip', async () => {
  const s = await psychic('the-distant-grasp', 'gathered-lore', 6, { 'class-6': 'Parallel Breakthrough' })
  const chance = s.view.choice('class-6#spell')
  assert.ok(chance.options.some((o) => o.id === 'glimpse-weakness'))
  choose(s, { 'class-6#spell': 'glimpse-weakness' })
  assert.ok(psi(s).includes('Glimpse Weakness'))
  assert.equal(source(s).cantrips.find((r) => r.name === 'Glimpse Weakness').from, 'granted')
  assert.equal(source(s).cantripSlots, 3 + 5)
  assert.match(addedText(s, 'spell:glimpse-weakness'), /precision damage/)
})

test('prerequisites that name a subconscious mind are checked', async () => {
  const s = await psychic('the-distant-grasp', 'gathered-lore', 12)
  assert.equal(option(s, 'class-10', 'Scour the Library').status, 'ok')
  assert.equal(option(s, 'class-10', 'Dream Guise').status, 'unmet')
  assert.equal(option(s, 'class-10', 'Emotional Surge').status, 'unmet')
  assert.equal(option(s, 'class-10', 'Impose Order (Psychic)').status, 'unmet')
  const fighter = choose(await open(), HUMAN_FIGHTER)
  fighter.apply({ type: 'setLevel', level: 2 })
  assert.equal(option(fighter, 'class-2', 'Psychic Dedication').status, 'unmet')
})

const multiclass = async (level, choices = {}, { cha = false } = {}) => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Scholar', class: 'Fighter', 'class#fighterSkill': 'Acrobatics' })
  const boosts = cha
    ? { ancestry: ['cha', 'int'], background: ['wis'], backgroundFree: ['cha'], class: ['str'], free: ['cha', 'int', 'con', 'dex'] }
    : { ancestry: ['str', 'int'], background: ['int'], backgroundFree: ['cha'], class: ['str'], free: ['str', 'int', 'con', 'dex'] }
  choose(s, { 'background#skill': 'occultism', 'boosts-1': boosts })
  s.apply({ type: 'setLevel', level })
  return choose(s, { 'class-2': 'Psychic Dedication', 'granted:class-2': 'classFeature:the-distant-grasp', 'granted:class-2#dedicationCantrip': 'telekinetic-hand', ...choices })
}
const ARCHETYPE = 'archetype:psychic'

test('Psychic Dedication trains Occultism, another skill if already trained, and gives one psi cantrip and archetype casting', async () => {
  const s = await multiclass(2)
  assert.equal(status(s, 'class-2'), 'ok')
  assert.equal(stat(s, 'skill:occultism').rank, 1)
  assert.equal(s.view.choice('granted:class-2:trained').count, 1)
  const c = source(s, ARCHETYPE)
  assert.deepEqual([c.type, c.tradition, c.ability, c.cantripSlots, psi(s, ARCHETYPE), c.ranks], ['spontaneous', 'occult', 'int', 1, ['Telekinetic Hand'], []])
  assert.equal(s.view.choice('granted:class-2#dedicationCantrip').options.find((o) => o.id === 'telekinetic-rend').why, 'Not open to this character')
  assert.ok(addedText(s, 'spell:telekinetic-hand').length > 20)
  // The attribute the character qualified with; a charisma-qualified fighter casts with Charisma.
  const cha = await multiclass(2, {}, { cha: true })
  assert.equal(source(cha, ARCHETYPE).ability, 'cha')
})

test('Basic, Expert and Master Psychic Spellcasting give the archetype’s slots and repertoire, its conscious mind’s spells among them', async () => {
  const s = await multiclass(20, { 'class-4': 'Basic Psychic Spellcasting', 'class-12': 'Expert Psychic Spellcasting', 'class-18': 'Master Psychic Spellcasting' })
  const c = source(s, ARCHETYPE)
  assert.deepEqual(Object.values(c.slots), [1, 1, 1, 1, 1, 1, 1, 1])
  assert.deepEqual([4, 6, 8, 12, 18, 20].map((l) => slotStep(s, l, ARCHETYPE)), [[0, 1, 1], [0, 1, 2], [0, 1, 3], [0, 1, 4], [0, 1, 7], [0, 1, 8]])
  s.apply({ type: 'setLevel', level: 4 })
  s.apply({ type: 'choose', slot: `spells:${ARCHETYPE}:4`, value: ['spell:kinetic-ram'] })
  assert.equal(status(s, `spells:${ARCHETYPE}:4`), 'ok')
  assert.deepEqual(source(s, ARCHETYPE).repertoire[1].map((r) => [r.name, r.from]), [['Kinetic Ram', 'step']])
  assert.deepEqual(source(s, ARCHETYPE).issues.filter((i) => /not on/.test(i)), [])
})

test('Psi Development gives a second psi cantrip, its amp and a focus pool of 1', async () => {
  const s = await multiclass(6)
  assert.equal(s.view.sheet.focus.pool, 0)
  choose(s, { 'class-6': 'Psi Development' })
  assert.equal(s.view.sheet.focus.pool, 1)
  const slot = 'class-6#dedicationCantrip'
  const choices = s.view.choice(slot).options
  assert.equal(choices.find((o) => o.id === 'telekinetic-hand').why, 'Not open to this character')
  assert.equal(choices.find((o) => o.id === 'telekinetic-rend').why, '')
  choose(s, { [slot]: 'telekinetic-rend' })
  const c = source(s, ARCHETYPE)
  assert.deepEqual(psi(s, ARCHETYPE), ['Telekinetic Hand', 'Telekinetic Rend'])
  assert.equal(c.cantripSlots, 2)
  assert.ok(c.cantrips.every((r) => r.from === 'granted'))
  assert.ok(addedText(s, 'spell:telekinetic-rend').length > 40)
})

test('Expert and Master Psychic Spellcasting need the Occultism rank', async () => {
  const s = await multiclass(12, { 'class-4': 'Basic Psychic Spellcasting' })
  assert.equal(option(s, 'class-12', 'Expert Psychic Spellcasting').status, 'unmet')
  s.apply({ type: 'setLevel', level: 12 })
  assert.equal(option(s, 'class-12', 'Expert Psychic Spellcasting').checks.some((c) => c.ok === false && /Occultism/i.test(c.text)), true)
})

test('Basic and Advanced Thoughtform give psychic feats', async () => {
  const s = await multiclass(8, { 'class-4': 'Basic Thoughtform', 'class-6': 'Advanced Thoughtform' })
  const basic = s.view.choice('granted:class-4').options.map((o) => o.name)
  assert.ok(basic.includes('Mental Buffer'))
  assert.ok(!basic.includes('Parallel Breakthrough'))
  choose(s, { 'granted:class-4': 'feat:cantrip-expansion' })
  assert.ok(s.view.plan.some((p) => p.id === 'granted:class-4' && p.value?.id === 'feat:cantrip-expansion'))
  assert.equal(source(s, ARCHETYPE).cantripSlots, 3) // the dedication's psi cantrip and two occult cantrips from Cantrip Expansion
  assert.equal(s.view.plan.find((p) => p.id === 'granted:class-6:feat').label, 'Advanced Thoughtform feat')
  const advanced = s.view.choice('granted:class-6:feat').options
  const status = (name) => advanced.find((o) => o.name === name)?.status
  assert.equal(status('Psi Burst'), 'ok') // 2nd level, at most half the 8th level
  assert.equal(status('Parallel Breakthrough'), 'high') // 6th level
  assert.equal(status('Toughness'), 'other')
})
