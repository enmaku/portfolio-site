// #1035 (F-sheet-03): the Speed for overland travel, worked out from the same rules as Speed plus what only counts while travelling.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, having, stat, HUMAN_FIGHTER } from './testing.js'

const fighter = async () => choose(await open(), HUMAN_FIGHTER)
const counted = (x) => x.lines.filter((l) => !l.struck).map((l) => [l.label, l.value])

test('Hardy Traveler and Scout’s Speed count toward travel speed; Speed is unmoved by what is only for travel', async () => {
  const s = await fighter()
  s.apply({ type: 'setLevel', level: 12 })
  const { view } = having(s, ['feat:hardy-traveler', 'feat:scouts-speed'])
  const { speed, 'speed:travel': travel } = view.sheet.stats
  assert.deepEqual(counted(speed), [['Human', 25], ['Scout\'s Speed', 10]])
  assert.equal(travel.label, 'Travel Speed')
  assert.deepEqual(counted(travel), [['Human', 25], ['Hardy Traveler', 10], ['Scout\'s Speed', 20]])
  assert.equal(travel.value, 55)
})

test('a custom modifier to Speed carries into travel speed', async () => {
  const s = await fighter()
  s.apply({ type: 'setModifier', stat: 'speed', amount: 5 })
  assert.equal(stat(s, 'speed:travel').value, 30)
  s.apply({ type: 'setModifier', stat: 'speed:travel', amount: -10 })
  assert.equal(stat(s, 'speed:travel').value, 20)
  assert.equal(stat(s, 'speed').value, 30)
})

test('Armored Regiment Training leaves the armor’s Speed penalty out of travel speed', async () => {
  const s = await fighter()
  s.apply({ type: 'addItem', uid: 'plate', item: 'equipment:full-plate' })
  s.apply({ type: 'equip', uid: 'plate', on: true })
  const without = s.view.sheet.stats
  assert.ok(without['speed:travel'].value < 25)
  const { view } = having(s, ['feat:armored-regiment-training'])
  assert.equal(view.sheet.stats['speed:travel'].value, 25)
  assert.equal(view.sheet.stats.speed.value, without.speed.value)
})
