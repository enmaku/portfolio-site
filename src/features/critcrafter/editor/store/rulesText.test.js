import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { open, choose, HUMAN_FIGHTER, having } from '../../engine/testing.js'
import { activities, rulesText } from './rulesText.js'

let bundle
before(async () => { bundle = await loadBundleFromDisk() })

test('class activities are listed with their rules text', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  const strike = activities(s.view).find((a) => a.name === 'Reactive Strike')
  assert.equal(strike.cost, 'Reaction')
  assert.equal(strike.from, 'Reactive Strike')
  assert.match(strike.text, /Trigger/)
})

test('the psychic’s activities are listed with their rules text', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Psychic',
    'granted:class:conscious-mind': 'classFeature:the-distant-grasp', 'granted:class:subconscious-mind': 'classFeature:emotional-acceptance' })
  const list = activities(s.view)
  assert.match(list.find((a) => a.name === 'Unleash Psyche')?.text || '', /psyche/i)
  assert.match(list.find((a) => a.name === 'Restore the Mind')?.text || '', /ally/i)
  assert.match(rulesText(s.view, { category: 'spell', name: 'Telekinetic Hand' }).text, /multitude of telekinetic hands/i)
})

test('rules text is found by id or by name, with what alterations add to it', async () => {
  const s = await open()
  assert.match(rulesText(s.view, 'feat:toughness').text, /Hit Points/)
  assert.equal(rulesText(s.view, { category: 'spell', name: 'Fireball' }).name, 'Fireball')
  assert.equal(rulesText(s.view, { category: 'spell', name: 'Not A Spell' }), null)
  const added = bundle.entries.find((e) => e.id === 'classFeature:exalted-reaction')
  const { view } = having(choose(s, HUMAN_FIGHTER), [added.id])
  assert.ok(rulesText(view, added.id).text.length >= 40)
})
