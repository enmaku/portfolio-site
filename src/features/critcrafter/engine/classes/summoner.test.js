// The Summoner beyond its ladder (Impossible Magic pg. 63-91): slots, repertoire, link spells, tradition, evolution feats on the
// eidolon, the multiclass archetype and the class feats.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, stat, value } from '../testing.js'
import { character } from '../ladders/ladder.js'

const summoner = async (type = 'Beast', level = 1, choices = {}) => {
  const s = await character({ class: 'Summoner', key: 'cha', choices: { 'granted:class:eidolon': `${type} Eidolon` } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const casting = (s, key = 'class:summoner') => s.view.casting.find((c) => c.key === key)
const pet = (s) => s.view.pets.find((p) => p.key === 'eidolon')
const set = (s, choice, v) => s.apply({ type: 'pet', pet: 'eidolon', choice, value: v })
const row = (s, key) => pet(s).choices.find((c) => c.key === key)
const built = (s) => { set(s, 'preset', `preset:${row(s, 'preset').options[0].name}`); set(s, 'attack:primary', 'eidolonAttack:d8-shove'); return s }
const ability = (s, name) => pet(s).abilities.find(([n]) => n === name)?.[1]
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const options = (s, slot) => s.view.choice(slot).options
const offers = (s, slot, id) => options(s, slot).find((o) => o.id === id)?.status
const focus = (s) => s.view.sheet.focus.spells.map((f) => f.spell.replace('spell:', '')).sort()
const attack = (s, role) => pet(s).attacks[role === 'primary' ? 0 : 1]

test('slots and repertoire follow the table, two a rank from the second', async () => {
  for (const [level, slots] of [[1, [1]], [2, [2]], [3, [2, 1]], [5, [2, 2, 1]], [10, [2, 2, 2, 2, 2]], [15, [2, 2, 2, 2, 2, 2, 2, 1]], [20, [2, 2, 2, 2, 2, 2, 2, 2, 2]]]) {
    const c = casting(await summoner('Beast', level))
    const want = Object.fromEntries(slots.map((n, i) => [i + 1, n]))
    assert.deepEqual(c.slots, want, `slots at ${level}`)
    assert.deepEqual(c.repSize, want, `repertoire at ${level}`)
    assert.equal(c.cantripSlots, 5)
  }
  const s = await summoner()
  assert.equal(s.view.choice('spells:class:summoner:1').count, 6) // five cantrips and one spell
})

test('the eidolon gives the tradition, its type changing it', async () => {
  for (const [type, tradition] of [['Angel', 'divine'], ['Beast', 'primal'], ['Construct', 'arcane'], ['Ooze', 'arcane'], ['Aberrant', 'occult']]) {
    const s = await summoner(type)
    assert.equal(casting(s).tradition, tradition, type)
    assert.equal(s.view.sheet.focus.sources.summoner.tradition, tradition, type)
  }
})

test('the focus spells cast with the tradition chosen for a Dragon Eidolon', async () => {
  const s = await summoner('Dragon')
  for (const tradition of ['Arcane', 'Occult']) {
    choose(s, { 'granted:class:eidolon#eidolonTradition': tradition })
    assert.equal(casting(s).tradition, tradition.toLowerCase())
    assert.equal(s.view.sheet.focus.sources.summoner.tradition, tradition.toLowerCase())
  }
})

test('link spells come from the class and its feats, and Link Focus refills the pool', async () => {
  const s = await summoner('Beast', 12, { 'class-2': 'Reinforce Eidolon', 'class-4': 'Lifelink Surge', 'class-6': 'Eidolon\'s Wrath' })
  assert.deepEqual(focus(s), ['boost-eidolon', 'eidolons-wrath', 'evolution-surge', 'lifelink-surge', 'reinforce-eidolon'])
  assert.equal(s.view.sheet.focus.pool, 3)
  assert.equal(s.view.sheet.refocusAll, false)
  choose(s, { 'class-12': 'Link Focus' })
  assert.equal(s.view.sheet.refocusAll, true)
})

test('evolution feats change the eidolon\'s attacks', async () => {
  const s = built(await summoner('Beast', 20, {
    'granted:class:evolution-feat': 'Advanced Weaponry', 'class-10': 'Weighty Impact', 'class-12': 'Grasping Limbs',
  }))
  set(s, 'advanced', 'advanced:secondary:grapple')
  set(s, 'weighty', 'weighty:primary')
  set(s, 'grasping', 'grasping:secondary')
  assert.ok(['shove', 'trip', 'Knockdown', 'Push'].every((t) => attack(s, 'primary').traits.includes(t)))
  assert.ok(['grapple', 'Grab'].every((t) => attack(s, 'secondary').traits.includes(t)))
  assert.equal(row(s, 'grasping').value, 'Secondary')
  assert.match(row(s, 'grasping').options.find((o) => o.name === 'Primary').why, /grapple/)
})

test('Energy Heart, its second energy and Energy Resistance', async () => {
  const s = built(await summoner('Beast', 8, { 'granted:class:evolution-feat': 'Energy Heart', 'class-4': 'Dual Energy Heart' }))
  set(s, 'damage:primary', 'damage:fire')
  set(s, 'secondEnergy', 'damage:cold')
  assert.ok(attack(s, 'primary').traits.includes('versatile cold'))
  assert.match(ability(s, 'Energy resistance'), /Resistance 4 to fire and cold/)
  choose(s, { 'class-8': 'Energy Resistance' })
  assert.match(ability(s, 'Energy resistance'), /Resistance 8 to fire and cold/)
})

test('the eidolon learns its innate spells from its tradition', async () => {
  const s = await summoner('Angel', 18, { 'class-2': 'Magical Understudy', 'class-8': 'Magical Adept', 'class-18': 'Magical Master' })
  const keys = pet(s).choices.filter((c) => c.key.startsWith('spell:')).map((c) => c.key)
  assert.deepEqual(keys, ['spell:cantrip-1', 'spell:cantrip-2', 'spell:adept-1', 'spell:adept-2', 'spell:master-3', 'spell:master-4', 'spell:master-5', 'spell:master-6', 'spell:master-7'])
  set(s, 'spell:adept-1', 'spell:heal')
  assert.equal(row(s, 'spell:adept-1').value, 'Heal')
  assert.match(ability(built(s), 'Innate spells'), /Heal \(rank 1, once a day\)/)
})

test('Skilled Partner gives the eidolon three skill feats', async () => {
  const s = built(await summoner('Beast', 8, { 'class-4': 'Skilled Partner' }))
  assert.deepEqual(pet(s).choices.filter((c) => c.key.startsWith('skillFeat:')).map((c) => [c.key, c.level]), [['skillFeat:1', 4], ['skillFeat:2', 4], ['skillFeat:7', 7]])
  set(s, 'skillFeat:1', 'feat:titan-wrestler')
  assert.ok(ability(s, 'Titan Wrestler'))
})

test('Dual Studies trains one skill for each, unshared, expert at 7', async () => {
  const s = built(await summoner('Beast', 2, { 'class-2': 'Dual Studies' }))
  choose(s, { 'class-2#dualStudiesYours': 'arcana', 'class-2#dualStudiesEidolon': 'society' })
  const ranks = () => [stat(s, 'skill:arcana').rank, stat(s, 'pet:eidolon:skill:arcana').rank, stat(s, 'skill:society').rank, stat(s, 'pet:eidolon:skill:society').rank]
  assert.deepEqual(ranks(), [1, 0, 0, 1])
  s.apply({ type: 'setLevel', level: 7 })
  assert.deepEqual(ranks(), [2, 0, 0, 2])
})

test('Flexible Transmogrification is a daily evolution feat of 6th level or lower', async () => {
  const s = await summoner('Beast', 12, { 'class-12': 'Flexible Transmogrification' })
  const id = 'daily:flexible-transmogrification'
  assert.equal(offers(s, id, 'feat:alacritous-action'), 'ok')
  assert.equal(offers(s, id, 'feat:hulking-size'), 'high')
  assert.equal(offers(s, id, 'feat:reinforce-eidolon'), 'other')
  const speed = () => value(s, 'pet:eidolon:speed')
  built(s)
  const before = speed()
  choose(s, { [id]: 'Alacritous Action' })
  assert.equal(speed(), before + 10)
})

test('prerequisites that name the eidolon are checked, or marked as not checked', async () => {
  const beast = await summoner('Beast', 10)
  assert.equal(offers(beast, 'class-6', 'feat:phase-out'), 'unmet')
  assert.equal(offers(await summoner('Devotion Phantom', 10), 'class-6', 'feat:phase-out'), 'ok')
  assert.equal(offers(beast, 'class-10', 'feat:weighty-impact'), 'unchecked')
  assert.equal(offers(beast, 'class-10', 'feat:airborne-form'), 'high')
})

// The archetype: a fighter with Charisma, dedicated at 2.
const dedicated = async (level = 2, choices = {}) => {
  const s = await character({ class: 'Fighter', key: 'str', choices: { 'class#fighterSkill': 'acrobatics' } })
  s.apply({ type: 'setLevel', level })
  choose(s, { 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'cha', 'dex'] } })
  return choose(s, { 'class-2': 'Summoner Dedication', 'granted:granted:class-2:eidolon': 'Beast Eidolon', ...choices })
}

test('the dedication gives an eidolon, its skills and no tandem actions', async () => {
  const s = await dedicated()
  assert.ok(pet(s))
  assert.equal(has(s, 'action:act-together'), false)
  assert.equal(stat(s, 'skill:nature').rank, 1)
  assert.equal(casting(s, 'archetype:summoner'), undefined)
  // Intimidation and Nature: one trained already is traded for another skill.
  const again = await character({ class: 'Fighter', key: 'str', choices: { 'class#fighterSkill': 'acrobatics', 'skills:class': ['nature'] } })
  again.apply({ type: 'setLevel', level: 2 })
  choose(again, { 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'cha', 'dex'] }, 'class-2': 'Summoner Dedication', 'granted:granted:class-2:eidolon': 'Beast Eidolon' })
  assert.ok(again.view.plan.some((p) => p.id.endsWith(':trained') && p.kind === 'skills'))
})

test('the archetype eidolon is trained, shares saves and Perception, and Expert Combat Eidolon raises its attacks', async () => {
  const s = built(await dedicated(12))
  const rank = (id) => stat(s, `pet:eidolon:${id}`).rank
  assert.equal(rank('strike:unarmed:primary'), 1)
  assert.equal(rank('ac'), 1)
  for (const id of ['save:fortitude', 'save:reflex', 'save:will', 'perception']) assert.equal(rank(id), stat(s, id).rank, id)
  choose(s, { 'class-12': 'Expert Combat Eidolon' })
  assert.equal(rank('strike:unarmed:primary'), 2)
})

test('the archetype casts from the eidolon\'s tradition once it has Basic Summoner Spellcasting', async () => {
  const s = await dedicated(12, { 'class-4': 'Basic Summoner Spellcasting' })
  const c = casting(s, 'archetype:summoner')
  assert.equal(c.tradition, 'primal')
  assert.equal(c.cantripSlots, 2)
  assert.deepEqual(c.slots, { 1: 1, 2: 1, 3: 1 })
  assert.equal(s.view.choice('spells:archetype:summoner:4').count, 3)
  assert.equal(offers(s, 'class-12', 'feat:expert-summoner-spellcasting'), 'unmet')
})

test('the synergy feats give summoner feats, tandem ones never, and Signature Synergy one of four', async () => {
  const s = built(await dedicated(20, { 'class-4': 'Basic Synergy', 'class-6': 'Advanced Synergy', 'class-14': 'Signature Synergy' }))
  const basic = options(s, 'granted:class-4').map((o) => o.id)
  assert.ok(basic.includes('feat:energy-heart') && !basic.includes('feat:tandem-movement'))
  assert.equal(offers(s, 'granted:class-6:feat', 'feat:tandem-movement'), 'other')
  assert.equal(offers(s, 'granted:class-6:feat', 'feat:reinforce-eidolon'), 'ok')
  assert.equal(offers(s, 'granted:class-6:feat', 'feat:ranged-combatant'), 'ok')
  const signature = options(s, 'granted:class-14:feat').filter((o) => o.status !== 'other').map((o) => o.id).sort()
  assert.deepEqual(signature, ['feat:airborne-form', 'feat:burrowing-form', 'feat:ever-vigilant-senses', 'feat:hulking-size'])
  assert.equal(offers(s, 'granted:class-14:feat', 'feat:ever-vigilant-senses'), 'high') // 16th, and the summoner level is 10
  choose(s, { 'granted:class-14:feat': 'Burrowing Form' })
  assert.ok(pet(s).speeds.some((x) => x.type === 'burrow'))
})
