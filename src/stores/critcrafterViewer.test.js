import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { createPinia, setActivePinia } from 'pinia'
import { useCritcrafterViewerStore } from './critcrafterViewer.js'

beforeEach(() => setActivePinia(createPinia()))

test('defaults: stats tab, no pet, stats segment, fallback open state', () => {
  const v = useCritcrafterViewerStore()
  v.open('1')
  assert.equal(v.tab, 'stats')
  assert.equal(v.petKey, null)
  assert.equal(v.petSegment, 'stats')
  assert.equal(v.isOpen('gear:weapons', true), true)
  assert.equal(v.isOpen('gear:weapons'), false)
})

test('state is kept per character', () => {
  const v = useCritcrafterViewerStore()
  v.open('1')
  v.setTab('spells')
  v.setPetKey('pets:eidolon#1')
  v.setPetSegment('attacks')
  v.setOpen('gear:weapons', false)
  v.open('2')
  assert.equal(v.tab, 'stats')
  assert.equal(v.isOpen('gear:weapons', true), true)
  v.open('1')
  assert.equal(v.tab, 'spells')
  assert.equal(v.petKey, 'pets:eidolon#1')
  assert.equal(v.petSegment, 'attacks')
  assert.equal(v.isOpen('gear:weapons', true), false)
})

test('expand() binds the current state and records a toggle', () => {
  const v = useCritcrafterViewerStore()
  v.open('1')
  const b = v.expand('spells:rituals', true)
  assert.equal(b.modelValue, true)
  b['onUpdate:modelValue'](false)
  assert.equal(v.expand('spells:rituals', true).modelValue, false)
})

test('nothing is stored before a character is open', () => {
  const v = useCritcrafterViewerStore()
  v.setTab('gear')
  assert.deepEqual(v.byId, {})
})
