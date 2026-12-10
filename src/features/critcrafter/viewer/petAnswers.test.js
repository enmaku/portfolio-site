import test from 'node:test'
import assert from 'node:assert/strict'
import { createPetAnswerStorage, PET_ANSWERS_KEY_PREFIX } from './petAnswers.js'
import { createTableStorage, TABLE_KEY_PREFIX } from '../table/tableStorage.js'
import { heroStoreKey } from './heroSource.js'

function fakeStorage() {
  const data = new Map()
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  }
}
const blocked = {
  getItem() {
    throw new Error('blocked')
  },
  setItem() {
    throw new Error('blocked')
  },
  removeItem() {
    throw new Error('blocked')
  },
}
const EID = 'eidolon:dragon eidolon'
const KEY = 'pets:eidolon#1'

test('nothing stored means no answers', () => {
  assert.deepEqual(createPetAnswerStorage(fakeStorage()).answers('111'), {})
})

test('save then load: answers survive a new storage over the same browser storage', () => {
  const raw = fakeStorage()
  const a = createPetAnswerStorage(raw)
  a.set('111', KEY, EID, 'eidolon.preset', 'Brazen')
  a.set('111', KEY, EID, 'eidolon.boosts.5', ['str', 'dex', 'con', 'wis'])
  const b = createPetAnswerStorage(raw)
  assert.deepEqual(b.answers('111'), { [KEY]: { id: EID, eidolon: { preset: 'Brazen', boosts: { 5: ['str', 'dex', 'con', 'wis'] } } } })
  assert.deepEqual(JSON.parse(raw.data.get(`${PET_ANSWERS_KEY_PREFIX}111`)).v, 1)
})

test('a question path that could reach Object.prototype is refused', () => {
  const a = createPetAnswerStorage(fakeStorage())
  assert.throws(() => a.set('1', KEY, EID, '__proto__.polluted', 'x'), /unsafe/)
  assert.throws(() => a.set('1', KEY, EID, 'eidolon.constructor.prototype.x', 'x'), /unsafe/)
  assert.equal({}.polluted, undefined)
  assert.deepEqual(a.answers('1'), {})
})

test('answers are kept per character', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('111', KEY, EID, 'eidolon.preset', 'Brazen')
  assert.deepEqual(a.answers('222'), {})
  assert.equal(a.answers('111')[KEY].eidolon.preset, 'Brazen')
})

test('a hero is keyed apart from any Pathbuilder id', () => {
  const raw = fakeStorage()
  const a = createPetAnswerStorage(raw)
  a.set(heroStoreKey('anya'), KEY, EID, 'eidolon.preset', 'Slinking')
  assert.ok(raw.data.has(`${PET_ANSWERS_KEY_PREFIX}sot:anya`))
  assert.deepEqual(a.answers('111'), {})
})

test('changing an answer replaces it; a different fingerprint starts the pet over', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', KEY, EID, 'eidolon.preset', 'Brazen')
  a.set('1', KEY, EID, 'eidolon.preset', 'Slinking')
  assert.equal(a.answers('1')[KEY].eidolon.preset, 'Slinking')
  a.set('1', KEY, 'eidolon:angel eidolon', 'eidolon.transcend', 'dex')
  assert.deepEqual(a.answers('1')[KEY], { id: 'eidolon:angel eidolon', eidolon: { transcend: 'dex' } })
})

test('clear removes one answer and tidies empty parents; the last answer removes the pet', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', KEY, EID, 'eidolon.preset', 'Brazen')
  a.set('1', KEY, EID, 'eidolon.boosts.5', ['str', 'dex', 'con', 'wis'])
  a.clear('1', KEY, 'eidolon.boosts.5')
  assert.deepEqual(a.answers('1')[KEY], { id: EID, eidolon: { preset: 'Brazen' } })
  a.clear('1', KEY, 'eidolon.preset')
  assert.deepEqual(a.answers('1'), {})
})

test('clearPet clears one pet only', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', KEY, EID, 'eidolon.preset', 'Brazen')
  a.set('1', 'pets:fam#1', 'familiar:', 'familiar.skilledSkill', 'Arcana')
  a.clearPet('1', KEY)
  assert.deepEqual(Object.keys(a.answers('1')), ['pets:fam#1'])
})

test('with blocked localStorage the answers live in memory for the session', () => {
  const a = createPetAnswerStorage(blocked)
  a.set('1', KEY, EID, 'eidolon.preset', 'Brazen')
  assert.equal(a.answers('1')[KEY].eidolon.preset, 'Brazen')
  a.clearPet('1', KEY)
  assert.deepEqual(a.answers('1'), {})
})

test('a corrupt or foreign-version record reads as empty', () => {
  const raw = fakeStorage()
  raw.data.set(`${PET_ANSWERS_KEY_PREFIX}1`, '{nope')
  raw.data.set(`${PET_ANSWERS_KEY_PREFIX}2`, JSON.stringify({ v: 99, pets: { [KEY]: { id: EID } } }))
  const a = createPetAnswerStorage(raw)
  assert.deepEqual(a.answers('1'), {})
  assert.deepEqual(a.answers('2'), {})
})

const sheetWith = (pets) => ({ pets })
const eidolon = (over) => ({
  key: KEY,
  answerId: EID,
  questions: [
    { path: 'eidolon.preset', answer: 'Brazen' },
    { path: 'eidolon.boosts.5', answer: null },
  ],
  ...over,
})

test('reconcile prunes answers the sheet reports as unanswered (invalid), keeps valid ones', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', KEY, EID, 'eidolon.preset', 'Brazen')
  a.set('1', KEY, EID, 'eidolon.boosts.5', ['str'])
  a.reconcile('1', sheetWith([eidolon()]))
  assert.deepEqual(a.answers('1')[KEY], { id: EID, eidolon: { preset: 'Brazen' } })
})

test('reconcile drops a whole record whose fingerprint no longer matches, or whose pet has no questions', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', KEY, 'eidolon:angel eidolon', 'eidolon.preset', 'Brazen')
  a.set('1', 'pets:fam#1', 'familiar:', 'familiar.skilledSkill', 'Arcana')
  a.reconcile('1', sheetWith([eidolon(), { key: 'pets:fam#1' }]))
  assert.deepEqual(a.answers('1'), {})
})

test('reconcile leaves answers of pets the sheet does not list', () => {
  const a = createPetAnswerStorage(fakeStorage())
  a.set('1', 'pets:gone#1', 'x', 'a.b', 'c')
  a.reconcile('1', sheetWith([]))
  assert.equal(a.answers('1')['pets:gone#1'].a.b, 'c')
})

test('Reset tracking does not touch the answers', async () => {
  const { setActivePinia, createPinia } = await import('pinia')
  const { tableSheet } = await import('../table/tableFixture.js')
  const { useCritcrafterTableStore } = await import('../../../stores/critcrafterTable.js')
  const raw = fakeStorage()
  const answers = createPetAnswerStorage(raw)
  answers.set('111', KEY, EID, 'eidolon.preset', 'Brazen')
  setActivePinia(createPinia())
  const store = useCritcrafterTableStore()
  store.open('111', tableSheet(), createTableStorage(raw))
  store.applyHp('damage', 5)
  assert.ok(raw.data.has(`${TABLE_KEY_PREFIX}111`))
  store.resetTracking()
  assert.equal(raw.data.has(`${TABLE_KEY_PREFIX}111`), false)
  assert.equal(createPetAnswerStorage(raw).answers('111')[KEY].eidolon.preset, 'Brazen')
})
