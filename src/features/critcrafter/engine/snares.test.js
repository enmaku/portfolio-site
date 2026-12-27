// The DC a Snarecrafter announces on setting a snare (#1036).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, having, HUMAN_FIGHTER, withoutSkill } from './testing.js'

/** A level 12 human Thaumaturge with Cha +3, expert in class DC (10 + 3 + 12 + 4 = 29), holding `items`. */
async function thaumaturge(items, { dedicated = true } = {}) {
  const s = await open()
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { ...withoutSkill(HUMAN_FIGHTER), class: 'Thaumaturge', 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['str'], class: ['cha'], free: ['str', 'dex', 'con', 'cha'] } })
  give(s, items)
  return having(s, dedicated ? ['feat:snarecrafter-dedication'] : [], { level: 2 }).view
}

test('a Snarecrafter sets a weak snare at their class DC, and a stronger one at its own', async () => {
  const view = await thaumaturge({ spike: 'equipment:spike-snare', evisceration: 'equipment:instant-evisceration-snare' })
  const classDc = view.sheet.stats['class-dc'].value
  assert.equal(classDc, 29)
  assert.equal(view.snareDc('spike'), 29) // prints DC 17
  assert.equal(view.snareDc('evisceration'), 42) // prints DC 42
})

test('no DC without Snarecrafter Dedication, on a snare with no save, or on anything else', async () => {
  const items = { spike: 'equipment:spike-snare', alarm: 'equipment:alarm-snare', sword: 'equipment:longsword' }
  assert.equal((await thaumaturge(items, { dedicated: false })).snareDc('spike'), null)
  const view = await thaumaturge(items)
  assert.equal(view.snareDc('alarm'), null)
  assert.equal(view.snareDc('sword'), null)
})
