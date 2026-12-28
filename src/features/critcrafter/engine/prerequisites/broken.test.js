// What a change breaks: chains of picks, dropped grants, a changed class; and the repairs offered.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, status, HUMAN_FIGHTER } from '../testing.js'

const MEDIC = {
  ...HUMAN_FIGHTER, 'skills:class': ['society', 'stealth', 'religion'], 'skill-2': 'Assurance', 'skill-increase-3': 'medicine', 'skill-4': 'Battle Medicine', 'class-6': 'Medic Dedication', 'class-8': "Doctor's Visitation",
}
const at = (s, ...slots) => slots.map((id) => status(s, id))

test('a chain of dependent picks: the first is flagged, the others lean on it', async () => {
  const s = choose(await open(), MEDIC)
  assert.deepEqual(at(s, 'skill-4', 'class-6', 'class-8'), ['ok', 'ok', 'ok'])
  // Battle Medicine is only trained in Medicine from the increase at 3 on; Medic Dedication needs both.
  const r = s.apply({ type: 'choose', slot: 'skill-increase-3', value: 'arcana' })
  assert.deepEqual(r.flagged.sort(), ['class-6', 'class-8', 'skill-4'])
  assert.deepEqual(at(s, 'skill-4', 'class-6', 'class-8'), ['unmet', 'unmet', 'shaky'])
  assert.equal(s.view.slot('class-8').leansOn, 'class-6')
  s.apply({ type: 'acknowledge', slot: 'skill-4' })
  assert.equal(status(s, 'class-6'), 'unmet', 'it is short of Medicine itself')
  s.apply({ type: 'acknowledge', slot: 'class-6' })
  assert.deepEqual(at(s, 'class-6', 'class-8'), ['acked', 'ok'], 'accepting the pick settles what leans on it')
  s.undo(); s.undo(); s.undo()
  assert.deepEqual(at(s, 'skill-4', 'class-6', 'class-8'), ['ok', 'ok', 'ok'])
})

test('a dropped grant: a filled slot stays and is flagged, an empty one goes', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Natural Ambition' })
  const empty = s.apply({ type: 'choose', slot: 'ancestry-1', value: 'feat:haughty-obstinacy' })
  assert.deepEqual([empty.flagged, empty.removed], [[], ['granted:ancestry-1']])
  s.undo()
  choose(s, { 'granted:ancestry-1': 'Sudden Charge' })
  const filled = s.apply({ type: 'choose', slot: 'ancestry-1', value: 'feat:haughty-obstinacy' })
  assert.deepEqual([filled.flagged, filled.removed], [['granted:ancestry-1'], []])
  assert.equal(s.view.slot('granted:ancestry-1').problems[0].text, 'Slot no longer granted')
  assert.deepEqual(s.repairs('granted:ancestry-1').map((r) => [r.label, r.danger]), [['Remove this choice', true]])
})

test('a class change flags the class\'s feats and what needed its features, and keeps the rest', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-1': 'Sudden Charge', 'class-2': 'Intimidating Strike', 'general-3': 'Toughness' })
  const r = s.apply({ type: 'choose', slot: 'class', value: 'class:ranger' })
  assert.ok(r.flagged.includes('class-1') && r.flagged.includes('class-2'))
  assert.equal(s.view.slot('class-2').text, 'Intimidating Strike')
  assert.equal(status(s, 'general-3'), 'ok')
  s.undo()
  assert.deepEqual(at(s, 'class-1', 'class-2'), ['ok', 'ok'])
})

test('a skill rank is repaired by an increase in reach, or by the trained skills', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skills:class': ['society', 'stealth', 'religion'], 'skill-increase-3': 'stealth', 'skill-4': 'Battle Medicine' })
  assert.equal(status(s, 'skill-4'), 'unmet')
  const repairs = s.repairs('skill-4')
  assert.deepEqual(repairs.map((r) => [r.text, r.label]), [
    ['trained in Medicine', 'Open Trained skills (L1) to train Medicine'], ['trained in Medicine', 'Change Skill increase (L3) from Stealth to Medicine'],
  ])
  assert.equal(repairs[0].open, 'skills:class')
  for (const a of repairs[1].actions) s.apply(a)
  assert.equal(status(s, 'skill-4'), 'ok')
})

test('a prerequisite taken too late is repaired by swapping the two', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-2': 'Rolling Landing', 'skill-4': 'Cat Fall' })
  assert.deepEqual(at(s, 'skill-2', 'skill-4'), ['unmet', 'ok'])
  const [swap] = s.repairs('skill-2')
  assert.equal(swap.label, 'Swap with Skill feat (L4)')
  for (const a of swap.actions) s.apply(a)
  assert.deepEqual([s.view.slot('skill-2').text, s.view.slot('skill-4').text], ['Cat Fall', 'Rolling Landing'])
  assert.deepEqual(at(s, 'skill-2', 'skill-4'), ['ok', 'ok'])
})

test('an attribute is repaired in the boosts', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Wizard Dedication' })
  assert.deepEqual(s.repairs('class-2').map((r) => [r.label, r.open]), [['Edit level 1 boosts', 'boosts-1']])
})

test('a pick lists the later picks that need it', async () => {
  const s = choose(await open(), { ...MEDIC })
  assert.deepEqual(s.view.neededBy('skill-4', 'feat:battle-medicine').map((x) => [x.id, x.text]), [['class-6', 'Medic Dedication']])
  assert.deepEqual(s.view.neededBy('skill-4', 'feat:cat-fall'), [])
})
