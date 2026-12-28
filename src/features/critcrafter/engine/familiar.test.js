// Familiars through the engine interface. Numbers are the Player Core rules', the same cases as the sheet function's familiar
// tests (functions/critcrafter/pets/familiar.test.js; docs/critcrafter/fixtures/pet-goldens.md, section 2).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat } from './testing.js'

const at = async (level, answers) => {
  const s = await open()
  s.apply({ type: 'setLevel', level })
  return choose(s, answers)
}
// Int +4 at level 5.
const SCHOLAR = {
  ancestry: 'ancestry:human', heritage: 'heritage:versatile-human', background: 'background:scholar',
  'boosts-1': { ancestry: ['int', 'con'], background: ['int'], backgroundFree: ['dex'], free: ['int', 'con', 'dex', 'wis'] },
  'boosts-5': { free: ['int', 'con', 'dex', 'wis'] },
}
const witch = (level = 1, more = {}) => at(level, { class: 'Witch', 'granted:class:patron': 'classFeature:baba-yaga', ...SCHOLAR, ...more })
const pet = (s, key = 'familiar') => s.view.pets.find((p) => p.key === key)
const row = (s, choice, key) => pet(s, key).choices.find((c) => c.key === choice)
const set = (s, choice, v, key = 'familiar') => s.apply({ type: 'pet', pet: key, choice, value: v })
const take = (s, names, key) => set(s, 'abilities', names.map((n) => `familiarAbility:${n}`), key)
const k = (x, key = 'familiar') => `pet:${key}:${x}`
const values = (s, ids, key) => ids.map((x) => value(s, k(x, key)))
const own = (s) => s.view.character.pets[0].familiar

test('a witch has a familiar with two abilities more than a pet\'s, one of them the patron\'s', async () => {
  const s = await witch()
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.kind, p.label]), [['familiar', 'familiar', 'Familiar']])
  assert.equal(row(s, 'abilities').count, 3)
  assert.equal(row(s, 'abilities').status, 'todo')
  assert.equal(pet(s).abilities[0][0], 'Familiar of Obscuring Snowfall')
})

test('the number of abilities follows the class, feats and level', async () => {
  const count = async (level, answers) => row(await at(level, answers), 'abilities').count
  assert.equal((await witch(6)).view.pets[0].choices.find((c) => c.key === 'abilities').count, 4)
  assert.equal(await count(1, { class: 'Wizard', 'granted:class:arcane-thesis': 'classFeature:improved-familiar-attunement' }), 3)
  assert.equal(await count(6, { class: 'Wizard', 'granted:class:arcane-thesis': 'classFeature:improved-familiar-attunement' }), 4)
  assert.equal(await count(2, { class: 'Wizard', 'class-2': 'feat:familiar-master-dedication' }), 2)
  assert.equal(await count(3, { class: 'Fighter', 'general-3': 'feat:pet' }), 2)
})

test('HP, AC, saves, Perception and skills come from the character and the level', async () => {
  const s = await witch(5)
  const me = (x) => stat(s, x).lines.filter((l) => !l.struck && !['status', 'circumstance'].includes(l.type)).reduce((t, l) => t + l.value, 0)
  assert.equal(value(s, k('hp')), 25)
  assert.equal(value(s, k('ac')), me('ac'))
  for (const id of ['save:fortitude', 'save:reflex', 'save:will']) assert.equal(value(s, k(id)), me(id))
  // Int +4 at level 5: 5 + 4; other skills the level alone.
  assert.deepEqual(values(s, ['perception', 'skill:acrobatics', 'skill:stealth', 'skill:arcana', 'skill:athletics']), [9, 9, 9, 5, 5])
  assert.equal(value(s, k('speed')), 25)
  assert.equal(pet(s).size, 'Tiny')
  assert.deepEqual(pet(s).senses, ['low-light vision'])
  take(s, ['tough', 'flier', 'darkvision'])
  assert.equal(value(s, k('hp')), 35)
  assert.equal(value(s, k('speed:fly')), 25)
  assert.deepEqual(pet(s).senses, ['low-light vision', 'darkvision'])
  assert.equal(row(s, 'abilities').status, 'ok')
})

test('saves and AC leave the character\'s status and circumstance out, and take the familiar\'s own conditions', async () => {
  const s = await witch(5)
  const before = values(s, ['ac', 'save:fortitude'])
  s.apply({ type: 'conditions', who: 'self', list: [{ id: 'frightened', value: 2 }], label: 'x' })
  assert.deepEqual(values(s, ['ac', 'save:fortitude']), before)
  s.apply({ type: 'conditions', who: 'familiar', list: [{ id: 'frightened', value: 1 }], label: 'x' })
  assert.deepEqual(values(s, ['ac', 'save:fortitude']), before.map((n) => n - 1))
})

test('abilities that carry an option ask for it, and the choice is saved', async () => {
  const s = await witch(5)
  set(s, 'abilities', ['familiarAbility:skilled', 'familiarAbility:resistance', 'familiarAbility:fast-movement'])
  assert.deepEqual(['skill:0', 'resist'].map((c) => row(s, c).status), ['todo', 'todo'])
  set(s, 'skill:0', 'arcana')
  set(s, 'resist', ['fire', 'cold'])
  assert.equal(value(s, k('skill:arcana')), 9)
  assert.equal(value(s, k('speed')), 40)
  assert.deepEqual(own(s).abilities.map((a) => [a.ability.name, a.option]), [['Skilled', 'arcana'], ['Resistance', ['fire', 'cold']], ['Fast Movement', undefined]])
  assert.deepEqual(pet(s).abilities.map(([n]) => n).slice(1), ['Skilled (Arcana)', 'Resistance (Fire, cold)', 'Fast Movement'])
  // Chosen again: what stays keeps its option.
  take(s, ['resistance', 'climber', 'fast-movement'])
  assert.deepEqual(own(s).abilities[0].option, ['fire', 'cold'])
  set(s, 'speed', 'climb')
  assert.deepEqual(values(s, ['speed', 'speed:climb']), [25, 40])
})

// #1052 (F-pets-09): one "Skilled" entry, taken more than once, each time for another skill.
test('the picker has one Skilled entry, which can be taken again', async () => {
  const s = await witch(5)
  const found = row(s, 'abilities').options.filter((o) => o.name.startsWith('Skilled'))
  assert.deepEqual(found.map((o) => [o.id, o.name, o.repeat]), [['familiarAbility:skilled', 'Skilled', true]])
})

test('Skilled twice takes two different skills', async () => {
  const s = await witch(5)
  take(s, ['skilled', 'skilled'])
  assert.deepEqual(row(s, 'abilities').selected, ['Skilled', 'Skilled'])
  assert.equal(row(s, 'abilities').value, 'Skilled ×2')
  assert.deepEqual(['skill:0', 'skill:1'].map((c) => row(s, c).label), ['Skilled: skill 1', 'Skilled: skill 2'])
  set(s, 'skill:0', 'arcana')
  assert.equal(row(s, 'abilities').value, 'Skilled ×2 (Arcana)')
  assert.equal(row(s, 'skill:1').options.find((o) => o.id === 'arcana').why, 'Already chosen')
  set(s, 'skill:1', 'nature')
  assert.deepEqual(values(s, ['skill:arcana', 'skill:nature', 'skill:religion']), [9, 9, 5])
})

test('the card shows the chosen skills on one Skilled line', async () => {
  const s = await witch(5)
  take(s, ['skilled', 'tough', 'skilled'])
  set(s, 'skill:0', 'arcana')
  set(s, 'skill:1', 'nature')
  assert.equal(row(s, 'abilities').value, 'Skilled (Arcana, Nature), Tough')
  assert.deepEqual(pet(s).abilities.map(([n]) => n).slice(1), ['Skilled (Arcana, Nature)', 'Tough'])
  // Taken one time fewer: the first take keeps its skill.
  take(s, ['skilled', 'tough'])
  assert.equal(row(s, 'abilities').value, 'Skilled (Arcana), Tough')
})

test('a skill taken a second time leaves that take unanswered', async () => {
  const s = await witch(5)
  take(s, ['skilled', 'skilled'])
  set(s, 'skill:0', 'arcana')
  set(s, 'skill:1', 'arcana')
  assert.deepEqual(['skill:0', 'skill:1'].map((c) => [row(s, c).status, !!row(s, c).clash]), [['ok', false], ['todo', true]])
})

test('an ability says what it lacks', async () => {
  const s = await witch()
  const option = (id) => row(s, 'abilities').options.find((o) => o.id === `familiarAbility:${id}`)
  assert.equal(option('spell-battery').why, 'Needs rank 4 spell slots')
  assert.equal(option('major-resistance').why, 'Needs level 8')
  assert.deepEqual(option('construct').needs, ['Tough'])
  take(s, ['construct'])
  assert.equal(row(s, 'abilities').status, 'todo')
})

test('a witch without a patron keeps its place; the Witch Dedication\'s familiar has two abilities and no patron ability', async () => {
  const s = await at(1, { class: 'Witch' })
  assert.equal(row(s, 'abilities').count, 3)
  const d = await at(2, { class: 'Fighter', 'class-2': 'feat:witch-dedication' })
  assert.equal(row(d, 'abilities').count, 2)
  assert.deepEqual(pet(d).abilities, [])
})

test('the Pet feat\'s pet has two pet abilities and 3 + level, whatever the casting attribute', async () => {
  const s = await at(5, { class: 'Wizard', ...SCHOLAR, 'general-3': 'feat:pet' })
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.label, p.sub]), [['familiar', 'Pet', '']])
  assert.equal(value(s, k('perception')), 8)
  assert.ok(!row(s, 'abilities').options.some((o) => o.id === 'familiarAbility:speech'))
  assert.equal(row(s, 'specific'), undefined)
  set(s, 'movement', 'movement:aquatic')
  assert.deepEqual(pet(s).speeds.map((x) => x.type), ['swim'])
})

test('a familiar picked ahead has its choices as at its level', async () => {
  const s = await at(2, { class: 'Fighter', 'class-2': 'feat:witch-dedication' })
  s.apply({ type: 'setLevel', level: 1 })
  assert.equal(pet(s).planned, true)
  assert.equal(row(s, 'abilities').count, 2)
  assert.equal(row(s, 'abilities').status, 'planned')
})

test('a familiar and a Pet feat are two creatures', async () => {
  const s = await witch(3, { 'general-3': 'feat:pet' })
  assert.deepEqual(s.view.pets.map((p) => [p.key, p.label]), [['familiar', 'Familiar'], ['familiar-2', 'Pet']])
})

test('specific familiars: given abilities count, and their numbers apply', async () => {
  const s = await witch(6)
  assert.equal(row(s, 'specific').options.find((o) => o.name === 'Imp').why, 'Needs 7 abilities a day')
  set(s, 'specific', 'specific:aeon-wyrd')
  assert.deepEqual(pet(s).speeds.map((x) => x.type), ['fly'])
  assert.equal(row(s, 'abilities').count, 2) // 5, less the patron's and the two it is given
  assert.equal(pet(s).repairOnly, true)
  set(s, 'specific', 'specific:spellslime')
  assert.equal(row(s, 'abilities').count, 1)
  assert.deepEqual(values(s, ['ac', 'hp']), [16, 42])
})

// #969 (F-pets-10): the ability a specific familiar is given comes out of the day's count, so 3 picks become 3 of 2.
// The picks are kept (nothing is dropped behind the player's back) and the row stays short, which is what says one has
// to go; the wording for that is the editor's (editor/pets/pets.js, choiceText).
test('a specific familiar can leave more abilities picked than fit: 3 of 2, still short', async () => {
  const s = await at(1, { class: 'Witch' })
  take(s, ['skilled', 'resistance', 'fast-movement'])
  assert.equal(row(s, 'abilities').count, 3)
  set(s, 'specific', 'specific:poppet')
  const r = row(s, 'abilities')
  assert.equal(r.label, 'Abilities today (3 of 2)')
  assert.equal(r.count, 2)
  assert.deepEqual(r.selected, ['Skilled', 'Resistance', 'Fast Movement'])
  assert.equal(r.status, 'todo')
  assert.equal(r.short, true)
})

test('a specific familiar from outside the boundary that came with a character keeps its numbers', async () => {
  const s = await witch(5)
  const kept = async (name) => {
    s.apply({ type: 'petRecord', key: 'familiar', record: { key: 'familiar', kind: 'familiar', familiar: { specific: { id: `specific:${name}`, name }, abilities: [] } }, label: 'x' })
    return pet(s)
  }
  await kept('Spirit Guide')
  assert.equal(value(s, k('hp')), 35)
  await kept('Talking Head')
  assert.equal(value(s, k('speed')), 15)
  await kept('Gennayn')
  assert.equal(value(s, k('skill:diplomacy')), 9)
})

test('Alchemical Familiar uses Intelligence and is a construct; Corgi Mount is Small', async () => {
  const a = await at(5, { class: 'Alchemist', ...SCHOLAR, 'class-1': 'feat:alchemical-familiar' })
  assert.equal(value(a, k('perception')), 9)
  assert.ok(stat(a, k('perception')).lines.some((l) => l.label === 'Intelligence (Alchemical Familiar)'))
  assert.equal(pet(a).repairOnly, true)
  assert.equal(row(a, 'abilities').count, 2)
  const c = await at(1, { ancestry: 'Sprite', 'ancestry-1': 'feat:corgi-mount' })
  assert.equal(pet(c).size, 'Small')
})

// An imported pick the rules don't have is in the list too, so the picker can name it and it can be unticked.
test('a pick the rules don\'t have stays among the options until it is unticked', async () => {
  const s = await witch(5)
  s.apply({ type: 'petRecord', key: 'familiar', record: { key: 'familiar', kind: 'familiar', familiar: { abilities: [{ ability: { id: 'familiarAbility:greater-resistance', name: 'Greater Resistance' } }] } }, label: 'x' })
  const option = row(s, 'abilities').options.find((o) => o.name === 'Greater Resistance')
  assert.deepEqual([option?.id, option?.why], ['familiarAbility:greater-resistance', 'Not in the rules here'])
  take(s, ['greater-resistance', 'skilled'])
  assert.deepEqual(own(s).abilities.map((a) => a.ability.name), ['Greater Resistance', 'Skilled'])
})
