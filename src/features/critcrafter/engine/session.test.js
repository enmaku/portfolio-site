// The session: choices in any order, undo, redo, going back, several actions as one entry.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, ids, status, HUMAN_FIGHTER } from './testing.js'

const numbers = (s) => Object.fromEntries(Object.entries(s.view.sheet.stats).map(([k, x]) => [k, x.value]))

test('a blank character has its first choices open and no history', async () => {
  const s = await open()
  assert.equal(s.view.level, 1)
  assert.deepEqual(s.history, [])
  assert.deepEqual(ids(s), ['details', 'ancestry', 'heritage', 'background', 'class', 'boosts-1', 'skills:class', 'languages:start', 'ancestry-1'])
  assert.ok(s.view.plan.filter((x) => x.level === 1).every((x) => x.status === 'todo'))
  assert.equal(value(s, 'hp'), 0)
  assert.equal(value(s, 'class-dc'), undefined)
})

test('ancestry, background, class and boosts can be chosen in any order', async () => {
  const forward = choose(await open(), HUMAN_FIGHTER)
  const { ancestry, heritage, background, class: cls } = HUMAN_FIGHTER
  const backward = choose(await open(), { 'boosts-1': HUMAN_FIGHTER['boosts-1'], class: cls, 'class#fighterSkill': 'Acrobatics', background, heritage, ancestry })
  assert.deepEqual(numbers(backward), numbers(forward))
  assert.deepEqual(backward.view.plan.map((x) => [x.id, x.status]), forward.view.plan.map((x) => [x.id, x.status]))
})

test('undo and redo walk the history one action at a time', async () => {
  const s = choose(await open(), { ancestry: 'Human', class: 'Fighter' })
  assert.deepEqual(s.history, ['Ancestry: Human', 'Class: Fighter'])
  assert.equal(value(s, 'hp'), 18)
  s.undo()
  assert.equal(value(s, 'hp'), 8)
  assert.deepEqual(s.future, ['Class: Fighter'])
  s.redo()
  assert.equal(value(s, 'hp'), 18)
  assert.equal(s.redo(), false)
  s.undo()
  choose(s, { background: 'Farmhand' })
  assert.deepEqual(s.future, [], 'a new action drops what could be redone')
})

test('going back to a history entry undoes it and everything after', async () => {
  const s = choose(await open(), { ancestry: 'Human', background: 'Farmhand', class: 'Fighter' })
  s.revertTo(1)
  assert.deepEqual(s.history, ['Ancestry: Human'])
  assert.deepEqual(s.future, ['Background: Farmhand', 'Class: Fighter'])
  assert.equal(status(s, 'class'), 'todo')
  s.redo(); s.redo()
  assert.equal(status(s, 'class'), 'ok')
})

test('an action that changes nothing leaves the history alone', async () => {
  const s = choose(await open(), { ancestry: 'Human' })
  s.undo()
  assert.equal(s.apply({ type: 'setLevel', level: 1 }).changed, false)
  assert.deepEqual(s.future, ['Ancestry: Human'])
})

test('a walk is one history entry, and cancelling drops only its current step', async () => {
  const s = await open()
  const walk = s.walk()
  choose(s, { ancestry: 'Human' })
  walk.step()
  choose(s, { class: 'Fighter' })
  walk.step()
  choose(s, { background: 'Farmhand' })
  walk.cancel()
  assert.equal(walk.finish().label, '2 choices')
  assert.deepEqual(s.history, ['2 choices'])
  assert.equal(status(s, 'background'), 'todo')
  s.undo()
  assert.equal(status(s, 'ancestry'), 'todo')
})

test('what a walk is told to keep survives cancelling the step it was done in', async () => {
  const s = await open()
  const walk = s.walk()
  choose(s, { ancestry: 'Human' })
  walk.step()
  choose(s, { class: 'Fighter' })
  walk.keep({ type: 'setLevel', level: 3 })
  walk.cancel()
  assert.equal(walk.finish().label, '2 choices')
  assert.equal(s.view.level, 3)
  assert.equal(status(s, 'ancestry'), 'ok')
  assert.equal(status(s, 'class'), 'todo')
  s.undo()
  assert.equal(s.view.level, 1)
  assert.equal(status(s, 'ancestry'), 'todo')
})

test('a character can be opened with its choices made and no history', async () => {
  const s = await open({ actions: [{ type: 'choose', slot: 'ancestry', value: 'ancestry:human' }, { type: 'setLevel', level: 5 }] })
  assert.equal(s.view.level, 5)
  assert.equal(value(s, 'speed'), 25)
  assert.deepEqual(s.history, [])
})

test('a draft shows what actions would do and keeps nothing', async () => {
  const s = choose(await open(), { ancestry: 'Human' })
  const d = s.draft({ type: 'choose', slot: 'class', value: 'class:fighter' })
  assert.equal(d.sheet.stats.hp.value, 18)
  assert.equal(value(s, 'hp'), 8)
  assert.equal(s.history.length, 1)
})

test('while a walk is open, undo, redo and going back are refused and change nothing', async () => {
  const s = choose(await open(), { ancestry: 'Human', background: 'Farmhand' })
  s.undo()
  const walk = s.walk()
  choose(s, { class: 'Fighter' })
  const refused = () => {
    assert.equal(s.undo(), false)
    assert.equal(s.redo(), false)
    assert.equal(s.revertTo(0), false)
    assert.equal(status(s, 'class'), 'ok')
    assert.deepEqual([s.history, s.future], [['Ancestry: Human'], ['Background: Farmhand']])
  }
  refused()
  walk.cancel()
  assert.equal(status(s, 'class'), 'todo')
  assert.equal(walk.finish().changed, false)
  assert.deepEqual([s.history, s.future], [['Ancestry: Human'], ['Background: Farmhand']], 'a walk that did nothing leaves the redo stack')
  assert.equal(s.redo(), true)
  assert.equal(s.revertTo(0), true)
  assert.deepEqual(s.history, [])
})

test('an action during a walk joins its history entry', async () => {
  const s = choose(await open(), { ancestry: 'Human' })
  const walk = s.walk()
  choose(s, { class: 'Fighter' })
  walk.step()
  s.apply({ type: 'setLevel', level: 3 })
  walk.finish()
  assert.deepEqual(s.history, ['Ancestry: Human', '2 choices'])
  s.undo()
  assert.equal(s.view.level, 1)
  assert.equal(status(s, 'class'), 'todo')
})

test('a finished walk does nothing more, whatever came after it', async () => {
  const s = await open()
  const walk = s.walk()
  choose(s, { ancestry: 'Human' })
  walk.finish()
  choose(s, { class: 'Fighter' })
  walk.cancel()
  walk.step()
  assert.equal(walk.finish().changed, false)
  assert.equal(status(s, 'class'), 'ok')
  assert.deepEqual(s.history, ['Ancestry: Human', 'Class: Fighter'])
})
