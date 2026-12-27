// Breakdowns: every stat is the sum of its lines, and only the best bonus of a type counts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open, choose, stat, value, HUMAN_FIGHTER } from './testing.js'

const TYPES = ['base', 'ability', 'proficiency', 'level', 'item', 'status', 'circumstance', 'untyped']

test('every stat is the sum of the lines that count, each with a label and a type', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'granted:heritage': 'feat:toughness' })
  for (const level of [1, 10, 20]) {
    s.apply({ type: 'setLevel', level })
    for (const x of Object.values(s.view.sheet.stats)) {
      assert.equal(x.lines.filter((l) => !l.struck).reduce((t, l) => t + l.value, 0), x.value, x.key)
      for (const l of x.lines) assert.ok(l.label && TYPES.includes(l.type), `${x.key}: ${JSON.stringify(l)}`)
    }
  }
})

test('Fortitude lists its lines in order', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  assert.deepEqual(stat(s, 'save:fortitude').lines, [
    { label: 'Con', value: 2, type: 'ability' }, { label: 'Expert (Fighter)', value: 4, type: 'proficiency' }, { label: 'Level', value: 1, type: 'level' },
  ])
})

test('Toughness and Fleet are lines of their own', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'granted:heritage': 'feat:toughness' })
  assert.equal(value(s, 'hp'), 21)
  assert.deepEqual(stat(s, 'hp').lines.at(-1), { label: 'Toughness', value: 1, type: 'untyped', entry: 'feat:toughness' })
  choose(s, { 'granted:heritage': 'feat:fleet' })
  assert.equal(value(s, 'hp'), 20)
  assert.equal(value(s, 'speed'), 30)
})

test('of two circumstance bonuses the lower is struck through', async () => {
  // Battle-Trained Human (+1) and Incredible Initiative (+2) both give a circumstance bonus to initiative.
  const s = choose(await open(), { ...HUMAN_FIGHTER, heritage: 'heritage:battle-trained-human-bb' })
  s.apply({ type: 'setLevel', level: 3 })
  choose(s, { 'general-3': 'feat:incredible-initiative' })
  const x = stat(s, 'initiative')
  assert.equal(x.value, 1 + 4 + 3 + 2)
  assert.deepEqual(x.lines.filter((l) => l.type === 'circumstance').map((l) => [l.label, l.value, !!l.struck, l.note]), [
    ['Battle-Trained Human (BB)', 1, true, "doesn't stack with Incredible Initiative"], ['Incredible Initiative', 2, false, undefined],
  ])
})

test('Untrained Improvisation replaces the untrained proficiency only', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'granted:heritage': 'feat:untrained-improvisation' })
  s.apply({ type: 'setLevel', level: 4 })
  assert.equal(value(s, 'skill:stealth'), 2 + 2) // Dex, and level minus 2 below level 5
  assert.equal(value(s, 'skill:athletics'), 4 + 2 + 4) // trained as before
  assert.ok(stat(s, 'skill:athletics').lines.find((l) => l.label === 'Untrained Improvisation').struck)
})

test('the same feat granted twice shows one Untrained Improvisation line, and the totals stand', async () => {
  // Clever Improviser (Human feat 9) grants Untrained Improvisation, which the character also took as a general feat at 3.
  const pathbuilder = JSON.parse(readFileSync(new URL('../../../../docs/critcrafter/fixtures/pathmuncher/exports/generated/kineticist-10.json', import.meta.url), 'utf8'))
  const s = await open({ pathbuilder })
  const arcana = stat(s, 'skill:arcana')
  assert.deepEqual(arcana.lines.filter((l) => l.label === 'Untrained Improvisation').map((l) => [l.value, !!l.struck]), [[20, false]])
  assert.equal(arcana.value, 23)
  const acrobatics = stat(s, 'skill:acrobatics')
  assert.deepEqual(acrobatics.lines.filter((l) => l.label === 'Untrained Improvisation').map((l) => [l.value, !!l.struck]), [[20, true]])
  assert.equal(acrobatics.value, 27)
})

test('a bonus that depends on the moment is listed apart, not added', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, ancestry: 'Elf', heritage: 'Seer Elf' })
  const x = stat(s, 'skill:arcana')
  assert.ok(x.situational.some((l) => l.label === 'Seer Elf' && l.value === 1))
  assert.ok(!x.lines.some((l) => l.label === 'Seer Elf'))
})

test('the custom modifier is its own line, last', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setModifier', stat: 'ac', amount: 1 })
  assert.equal(value(s, 'ac'), 16)
  assert.deepEqual(stat(s, 'ac').lines.at(-1), { label: 'Custom modifier', value: 1, type: 'untyped', custom: true })
  s.apply({ type: 'setModifier', stat: 'ac', amount: 0 })
  assert.equal(value(s, 'ac'), 15)
})

test('a custom modifier is a whole number', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setModifier', stat: 'ac', amount: 1.5 })
  assert.equal(value(s, 'ac'), 16)
  s.apply({ type: 'setModifier', stat: 'ac', amount: 0.5 })
  assert.equal(value(s, 'ac'), 15)
  assert.deepEqual(s.view.character.modifiers, [])
})
