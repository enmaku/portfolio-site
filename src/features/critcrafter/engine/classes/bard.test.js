// The Bard beyond its ladder (Player Core pg. 94-101, the Bard archetype pg. 217): spells a day and the repertoire, muses,
// compositions, class feats, the multiclass archetype and prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, give, stat } from '../testing.js'
import { character } from '../ladders/ladder.js'

const MUSE = 'granted:class:muses'
const bard = async (level = 1, { muse = 'Maestro', choices = {} } = {}) => {
  const s = await character({ class: 'Bard', key: 'cha', choices: { [MUSE]: muse } })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return s
}
const caster = (s, key = 'class:bard') => s.view.casting.find((c) => c.key === key)
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.spell)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const repertoire = (s, rank, key) => (caster(s, key).repertoire[rank] || []).map((r) => r.name)

test('spells a day and the repertoire match the table at levels 1, 2, 5, 10, 15, 19 and 20', async () => {
  const table = { 1: [2], 2: [3], 5: [3, 3, 2], 10: [3, 3, 3, 3, 3], 15: [3, 3, 3, 3, 3, 3, 3, 2], 19: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1], 20: [3, 3, 3, 3, 3, 3, 3, 3, 3, 1] }
  for (const [level, slots] of Object.entries(table)) {
    const s = await bard(Number(level))
    assert.deepEqual(Object.values(caster(s).slots), slots, `level ${level}`)
    assert.equal(caster(s).cantripSlots, 5)
    const size = slots.map((n, i) => n + (i === 0 ? 1 : 0))
    if (size.length === 10) size[9] = 2
    assert.deepEqual(Object.values(caster(s).repSize), size, `level ${level}`)
    assert.equal(caster(s).tradition, 'occult')
  }
})

test('each muse gives its feat and its spell, and the first step asks for two spells and five cantrips', async () => {
  const muses = {
    Enigma: ['feat:bardic-lore', 'Sure Strike'], Maestro: ['feat:lingering-composition', 'Soothe'], Polymath: ['feat:versatile-performance', 'Phantasmal Minion'],
    Trickster: ['feat:bamboozling-performance', 'Biting Words'], Warrior: ['feat:martial-performance', 'Fear'], Zoophonia: ['feat:zoophonic-communication', 'Summon Animal'],
  }
  for (const [muse, [feat, spell]] of Object.entries(muses)) {
    const s = await bard(1, { muse })
    assert.ok(has(s, feat), muse)
    assert.deepEqual(repertoire(s, 1), [spell], muse)
    const step = s.view.choice('spells:class:bard:1')
    assert.deepEqual([step.cantrips, step.spells], [5, 2], muse)
  }
})

test('compositions: Counter Performance and Courageous Anthem, and the feats\u2019 spells', async () => {
  const s = await bard(1)
  assert.deepEqual(focus(s).sort(), ['spell:counter-performance', 'spell:courageous-anthem', 'spell:lingering-composition'])
  assert.equal(s.view.sheet.focus.pool, 2)
  assert.equal(s.view.sheet.focus.sources.bard.tradition, 'occult')
  const feats = {
    'allegro': 14, 'dirge-of-doom': 6, 'house-of-imaginary-walls': 10, 'rallying-anthem': 4, 'song-of-marching': 6, 'triple-time': 4,
    'fatal-aria': 20, 'fortissimo-composition': 8, 'hymn-of-healing': 2, 'ode-to-ouroboros': 10, 'pied-piping': 20, 'soothing-ballad': 14,
    'symphony-of-the-unfettered-heart': 10, 'uplifting-overture': 2, 'song-of-strength': 2,
  }
  for (const [name, level] of Object.entries(feats)) {
    const b = await bard(20, { muse: name === 'song-of-strength' ? 'Warrior' : 'Maestro' })
    choose(b, { [`class-${level}`]: `feat:${name}` })
    assert.ok(focus(b).includes(`spell:${name}`), name)
  }
})

test('class feats: refocus, spiritsense, extra spells and signature spells', async () => {
  const s = await bard(20, { muse: 'Polymath', choices: { 'class-12': 'feat:inspirational-focus', 'class-8': 'feat:soulsight-bard' } })
  assert.equal(s.view.sheet.refocusAll, true)
  assert.ok(s.view.sheet.senses.some((x) => /spiritsense/i.test(x.name ?? x.label ?? x.type)))

  const t = await bard(8, { muse: 'Trickster', choices: { 'class-8': 'feat:faceless-trickster' } })
  assert.deepEqual(repertoire(t, 1).sort(), ['Biting Words', 'Pest Form'])
  assert.deepEqual(repertoire(t, 2), ['Animal Form'])
  assert.deepEqual([caster(t).repSize[1], caster(t).repSize[2]], [5, 4])
  assert.deepEqual(caster(t).locked, { 1: ['spell:pest-form'], 2: ['spell:animal-form'] })

  const d = await bard(18, { muse: 'Enigma', choices: { 'skill-increase-3': 'occultism', 'skill-increase-7': 'occultism', 'skill-increase-15': 'occultism', 'class-18': 'feat:deep-lore' } })
  assert.deepEqual(Object.values(caster(d).repSize), [5, 4, 4, 4, 4, 4, 4, 4, 4])

  const u = await bard(20, { muse: 'Polymath', choices: { 'class-20': 'feat:ultimate-polymath' } })
  assert.deepEqual(caster(u).locked, { 1: ['spell:phantasmal-minion'] })

  const c = await bard(2, { choices: { 'class-2': 'feat:cantrip-expansion' } })
  assert.equal(caster(c).cantripSlots, 7)
  assert.equal(c.view.choice('spells:class:bard:1').cantrips, 5)

  const e = await bard(20, { choices: { 'class-20': 'feat:perfect-encore' } })
  assert.equal(caster(e).slots[10], 2)
})

const dedicated = async (level, muse = 'Enigma', choices = {}) => {
  const s = await character({ class: 'Fighter', key: 'cha' })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'class-2': 'feat:bard-dedication' })
  const slot = s.view.plan.find((x) => /muse/i.test(x.label))?.id
  choose(s, { [slot]: muse, ...choices })
  return s
}

test('the dedication trains its skills and gives two occult cantrips, and no muse feat or spell', async () => {
  const s = await dedicated(2)
  assert.equal(stat(s, 'skill:occultism').rank, 1)
  assert.equal(stat(s, 'skill:performance').rank, 1)
  assert.ok(!has(s, 'feat:bardic-lore'))
  const c = caster(s, 'archetype:bard')
  assert.deepEqual([c.cantripSlots, c.tradition, c.slots, repertoire(s, 1, 'archetype:bard')], [2, 'occult', {}, []])
  assert.equal(option(s, 'class-2', 'Bard Dedication').name, 'Bard Dedication')
})

test('Basic, Expert and Master Bard Spellcasting and Occult Breadth', async () => {
  const s = await dedicated(20, 'Enigma', {
    'skill-increase-3': 'occultism', 'skill-increase-7': 'occultism', 'skill-increase-15': 'occultism',
    'class-4': 'feat:basic-bard-spellcasting', 'class-8': 'feat:occult-breadth', 'class-12': 'feat:expert-bard-spellcasting', 'class-18': 'feat:master-bard-spellcasting',
  })
  assert.deepEqual(Object.values(caster(s, 'archetype:bard').slots), [2, 2, 2, 2, 2, 2, 1, 1])
})

test('Basic and Advanced Muse\u2019s Whispers give bard feats, and the muse counts for them', async () => {
  const s = await dedicated(12, 'Maestro', { 'class-4': 'feat:basic-muses-whispers' })
  const basic = s.view.plan.find((x) => x.id === 'granted:class-4')
  assert.ok(basic)
  assert.equal(option(s, basic.id, 'Lingering Composition').status, 'ok')
  assert.notEqual(option(s, basic.id, 'Bardic Lore').status, 'ok')
  choose(s, { [basic.id]: 'feat:lingering-composition', 'class-6': 'feat:advanced-muses-whispers' })
  assert.ok(focus(s).includes('spell:lingering-composition'))
  const advanced = s.view.plan.find((x) => x.label.startsWith('Advanced Muse') && x.id !== 'class-6')
  assert.ok(advanced, s.view.plan.filter((x) => x.level === 6).map((x) => x.label).join())
})

test('Multifarious Muse: another muse\u2019s 1st-level feat, and its prerequisites met', async () => {
  const s = await bard(4, { muse: 'Maestro', choices: { 'class-2': 'feat:multifarious-muse' } })
  const [muse, feat] = ['class-2#muse', 'granted:class-2'].map((id) => s.view.plan.find((x) => x.id === id))
  choose(s, { [muse.id]: 'classFeature:warrior' })
  choose(s, { [feat.id]: 'feat:martial-performance' })
  assert.ok(has(s, 'feat:martial-performance'))
  assert.equal(option(s, 'class-4', 'Courageous Advance').status, 'ok')
  assert.ok(!repertoire(s, 1).includes('Fear'))
})

test('prerequisites naming muses, compositions and Magnum Opus are checked', async () => {
  const s = await bard(20, { muse: 'Maestro' })
  const status = (level, name) => option(s, `class-${level}`, name).status
  assert.equal(status(8, 'Fortissimo Composition'), 'ok')
  assert.notEqual(status(6, 'Assured Knowledge'), 'ok')
  assert.equal(status(20, 'Perfect Encore'), 'ok')
  assert.equal(status(18, 'Discordant Voice'), 'ok')
  assert.equal(status(4, 'Courageous Advance'), 'unmet')
})

test('Versatile Performance: Performance stands in for skill feats\u2019 Deception, Diplomacy and Intimidation ranks', async () => {
  const feats = async (muse) => {
    const s = await bard(2, { muse })
    return ['Bon Mot', 'Lengthy Diversion'].map((n) => option(s, 'skill-2', n).status)
  }
  assert.deepEqual(await feats('Polymath'), ['ok', 'ok'])
  assert.deepEqual(await feats('Maestro'), ['unmet', 'unmet'])
})

test('Discordant Voice: 1d6 sonic on Strikes while the anthem is on, as situational', async () => {
  const s = await bard(18, { choices: { 'class-18': 'feat:discordant-voice' } })
  give(s, { rapier: 'equipment:rapier' })
  const strike = s.view.sheet.strikes.find((x) => x.uid === 'rapier')
  assert.ok((stat(s, strike.damage).situational || []).some((m) => /Courageous Anthem.*1d6 sonic/i.test(m.label)), JSON.stringify(stat(s, strike.damage).situational))
})
