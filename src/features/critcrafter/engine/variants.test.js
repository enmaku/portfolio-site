import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, ids, status, value, HUMAN_FIGHTER } from './testing.js'

const on = (s, key, v = true) => s.apply({ type: 'setVariant', key, on: v })
const at = (s, level) => s.apply({ type: 'setLevel', level })
const extra = (s, prefix) => s.view.plan.filter((x) => x.id.startsWith(prefix)).map((x) => x.level)
const fighter = async (level) => {
  const s = choose(await open(), HUMAN_FIGHTER)
  at(s, level)
  return s
}

test('Free Archetype adds a slot at every even level, Ancestry Paragon at 1, 3, 7, 11, 15 and 19, at the end of the level', async () => {
  const s = await fighter(20)
  on(s, 'freeArchetype')
  on(s, 'ancestryParagon')
  assert.deepEqual(extra(s, 'archetype-'), [2, 4, 6, 8, 10, 12, 14, 16, 18, 20])
  assert.deepEqual(extra(s, 'ancestry-paragon-'), [1, 3, 7, 11, 15, 19])
  assert.equal(ids(s, 1).at(-1), 'ancestry-paragon-1')
})

const RESILIENCY = { 'class-4': 'feat:barbarian-resiliency', 'archetype-4': 'feat:champion-resiliency', 'class-6': 'feat:monk-resiliency', 'archetype-6': 'feat:ranger-resiliency' }
const limited = (s, slot) => s.view.slot(slot).problems.some((p) => p.code === 'resiliency-limit')

test('under Free Archetype, more Resiliency feats than half the level is a warning that can be accepted', async () => {
  const s = await fighter(6)
  on(s, 'freeArchetype')
  choose(s, RESILIENCY)
  assert.deepEqual(Object.keys(RESILIENCY).map((id) => limited(s, id)), [false, false, true, true])
  assert.equal(status(s, 'archetype-6'), 'unmet')
  s.apply({ type: 'acknowledge', slot: 'archetype-6' })
  assert.equal(status(s, 'archetype-6'), 'acked')
  s.apply({ type: 'remove', slots: ['class-6'] })
  assert.equal(limited(s, 'archetype-6'), false)
})

test('the picker says why one more Resiliency feat is too many', async () => {
  const s = await fighter(4)
  on(s, 'freeArchetype')
  choose(s, { 'class-4': 'feat:barbarian-resiliency', 'archetype-4': 'feat:champion-resiliency' })
  at(s, 6)
  choose(s, { 'class-6': 'feat:monk-resiliency' })
  const option = s.view.choice('archetype-6').options.find((o) => o.id === 'feat:ranger-resiliency')
  assert.match(option.why, /Resiliency/)
})

test('without Free Archetype there is no Resiliency limit', async () => {
  const s = await fighter(6)
  choose(s, { 'class-4': 'feat:barbarian-resiliency', 'class-6': 'feat:monk-resiliency', 'class-2': 'feat:champion-resiliency' })
  assert.equal(limited(s, 'class-6'), false)
})

test('Proficiency without Level leaves the level out of every proficiency, with untrained at −2 or +0', async () => {
  const s = await fighter(5)
  give(s, { sword: 'equipment:longsword' })
  const before = s.view.sheet.stats
  for (const untrained of [-2, 0]) {
    on(s, 'proficiencyWithoutLevel')
    on(s, 'untrainedPenalty', untrained)
    const changed = Object.entries(s.view.sheet.stats).map(([key, x]) => [key, x.value - before[key].value])
    const expected = Object.values(before).map((x) => {
      if (/^(hp|speed|bulk)|^strike-damage/.test(x.key)) return [x.key, 0]
      return [x.key, x.rank === 0 ? untrained : -5]
    })
    assert.deepEqual(changed, expected)
  }
})

// "Your proficiency bonus to untrained skill checks is equal to your level −2 … your full level at 7th": without the level, −2, −1, +0.
test('Proficiency without Level takes the level out of Untrained Improvisation too', async () => {
  const s = await fighter(3)
  choose(s, { 'general-3': 'feat:untrained-improvisation' })
  on(s, 'proficiencyWithoutLevel')
  const arcana = () => value(s, 'skill:arcana')
  assert.equal(arcana(), -2) // Int +0
  at(s, 5)
  assert.equal(arcana(), -1)
  at(s, 7)
  assert.equal(arcana(), 0)
  on(s, 'untrainedPenalty', 0)
  at(s, 3)
  assert.equal(arcana(), 0)
})
