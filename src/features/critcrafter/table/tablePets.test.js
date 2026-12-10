import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { tableSheet } from './tableFixture.js'
import { createTableStorage, TABLE_KEY_PREFIX } from './tableStorage.js'
import { useCritcrafterTableStore } from '../../../stores/critcrafterTable.js'
import { initialState, resolveState, toStored, applyPetHp, rest, petTrack, resetState } from './tableState.js'

const stat = (value) => ({ value, breakdown: [{ label: 'Base', amount: value, type: 'base' }] })
const pet = (key, kind, extra = {}) => ({ key, kind, title: key, repairOnly: false, sharedHp: false, hp: stat(20), ...extra })

// Character: level 3, Con +2 -> an 8 h rest is 6 HP.
function petSheet() {
  const s = tableSheet()
  s.header.level = 3
  s.pets = [
    pet('pets:rex#1', 'animalCompanion'),
    pet('pets:wisp#1', 'familiar', { hp: stat(15) }),
    pet('pets:bolt#1', 'construct', { repairOnly: true, hp: stat(30) }),
    pet('pets:eido#1', 'eidolon', { sharedHp: true, hp: null }),
    pet('pets:crew#1', 'follower', { hp: null }),
  ]
  return s
}

test('only pets with their own HP are tracked, starting at full', () => {
  const sh = petSheet()
  const s = initialState(sh)
  assert.deepEqual(s.pets, {
    'pets:rex#1': { hp: 20, tempHp: 0 },
    'pets:wisp#1': { hp: 15, tempHp: 0 },
    'pets:bolt#1': { hp: 30, tempHp: 0 },
  })
  assert.equal(petTrack(sh, s, 'pets:eido#1'), null)
  assert.equal(petTrack(sh, s, 'pets:crew#1'), null)
  assert.deepEqual(petTrack(sh, s, 'pets:rex#1'), { hp: 20, max: 20, tempHp: 0, repair: false })
  assert.equal(petTrack(sh, s, 'pets:bolt#1').repair, true)
})

test('a sheet without pets has no pet state', () => {
  assert.deepEqual(initialState(tableSheet()).pets, {})
})

test('damage hits temp HP first, floors at 0; heal caps at max; temp does not stack', () => {
  const sh = petSheet()
  const k = 'pets:rex#1'
  let s = initialState(sh)
  s = applyPetHp(sh, s, k, 'temp', 5).state
  s = applyPetHp(sh, s, k, 'temp', 3).state
  assert.equal(s.pets[k].tempHp, 5)
  s = applyPetHp(sh, s, k, 'damage', 8).state
  assert.deepEqual(s.pets[k], { hp: 17, tempHp: 0 })
  s = applyPetHp(sh, s, k, 'damage', 99).state
  assert.equal(s.pets[k].hp, 0)
  s = applyPetHp(sh, s, k, 'heal', 99).state
  assert.equal(s.pets[k].hp, 20)
  // other pets untouched, character HP untouched
  assert.equal(s.pets['pets:wisp#1'].hp, 15)
  assert.equal(s.hp, 40)
})

test('HP on an untracked pet or key, or a bad amount, does nothing', () => {
  const sh = petSheet()
  const s = initialState(sh)
  for (const key of ['pets:eido#1', 'pets:crew#1', 'pets:nope#1']) {
    assert.deepEqual(applyPetHp(sh, s, key, 'damage', 5).state, s)
  }
  assert.deepEqual(applyPetHp(sh, s, 'pets:rex#1', 'damage', -3).state, s)
})

test('toStored keeps deltas per pet key; pristine pets store nothing', () => {
  const sh = petSheet()
  assert.deepEqual(toStored(sh, initialState(sh)), {})
  const s = applyPetHp(sh, initialState(sh), 'pets:bolt#1', 'damage', 7).state
  assert.deepEqual(toStored(sh, s), { pets: { 'pets:bolt#1': { hp: 23 } } })
  const t = applyPetHp(sh, initialState(sh), 'pets:rex#1', 'temp', 4).state
  assert.deepEqual(toStored(sh, t), { pets: { 'pets:rex#1': { tempHp: 4 } } })
})

test('resolveState clamps pet HP, drops stale and untracked keys', () => {
  const sh = petSheet()
  const s = resolveState(sh, {
    pets: {
      'pets:rex#1': { hp: 99, tempHp: 3 },
      'pets:wisp#1': { hp: -4 },
      'pets:eido#1': { hp: 1 },
      'pets:gone#1': { hp: 1 },
    },
  })
  assert.deepEqual(s.pets['pets:rex#1'], { hp: 20, tempHp: 3 })
  assert.deepEqual(s.pets['pets:wisp#1'], { hp: 0, tempHp: 0 })
  assert.deepEqual(Object.keys(s.pets).sort(), ['pets:bolt#1', 'pets:rex#1', 'pets:wisp#1'])
  assert.deepEqual(toStored(sh, s), { pets: { 'pets:rex#1': { tempHp: 3 }, 'pets:wisp#1': { hp: 0 } } })
})

test('renaming resets only that pet; a larger max after maturing keeps HP', () => {
  const sh = petSheet()
  let s = initialState(sh)
  s = applyPetHp(sh, s, 'pets:rex#1', 'damage', 5).state
  s = applyPetHp(sh, s, 'pets:wisp#1', 'damage', 5).state
  const stored = toStored(sh, s)
  const renamed = petSheet()
  renamed.pets[0] = pet('pets:rexy#1', 'animalCompanion')
  const r = resolveState(renamed, stored)
  assert.equal(r.pets['pets:rexy#1'].hp, 20)
  assert.equal(r.pets['pets:wisp#1'].hp, 10)
  const matured = petSheet()
  matured.pets[0] = pet('pets:rex#1', 'animalCompanion', { hp: stat(34) })
  assert.equal(resolveState(matured, stored).pets['pets:rex#1'].hp, 15)
})

test('rests: 8 h heals Con (min 1) x level, 24 h doubles, familiars 1 x level, extended is full', () => {
  const sh = petSheet()
  const hurt = () => {
    let s = initialState(sh)
    for (const k of ['pets:rex#1', 'pets:wisp#1', 'pets:bolt#1']) s = applyPetHp(sh, s, k, 'damage', 14).state
    return s
  }
  let s = rest(sh, hurt(), '8h')
  assert.equal(s.pets['pets:rex#1'].hp, 12) // 6 + 6
  assert.equal(s.pets['pets:wisp#1'].hp, 4) // 1 + 3
  assert.equal(s.pets['pets:bolt#1'].hp, 16) // repair-only: untouched
  s = rest(sh, hurt(), '24h')
  assert.equal(s.pets['pets:rex#1'].hp, 18)
  assert.equal(s.pets['pets:wisp#1'].hp, 7)
  assert.equal(s.pets['pets:bolt#1'].hp, 16)
  s = rest(sh, hurt(), 'extended')
  assert.deepEqual(
    ['pets:rex#1', 'pets:wisp#1', 'pets:bolt#1'].map((k) => s.pets[k].hp),
    [20, 15, 30],
  )
})

test('rests: Con below 1 still heals 1 x level; heal caps at max', () => {
  const sh = petSheet()
  sh.stats.abilities.find((a) => a.id === 'con').mod = -1
  let s = applyPetHp(sh, initialState(sh), 'pets:rex#1', 'damage', 19).state
  s = rest(sh, s, '8h')
  assert.equal(s.pets['pets:rex#1'].hp, 4) // 1 + 3
  s = rest(sh, applyPetHp(sh, initialState(sh), 'pets:rex#1', 'damage', 1).state, '8h')
  assert.equal(s.pets['pets:rex#1'].hp, 20)
})

test('8 h or longer clears pet temp HP (repair-only too); Refocus touches no pet', () => {
  const sh = petSheet()
  let s = initialState(sh)
  s = applyPetHp(sh, s, 'pets:bolt#1', 'temp', 6).state
  s = applyPetHp(sh, s, 'pets:rex#1', 'damage', 5).state
  s = applyPetHp(sh, s, 'pets:rex#1', 'temp', 6).state
  const r = rest(sh, s, 'refocus')
  assert.deepEqual(r.pets, s.pets)
  for (const kind of ['8h', '24h', 'extended']) {
    const t = rest(sh, s, kind)
    assert.equal(t.pets['pets:bolt#1'].tempHp, 0)
    assert.equal(t.pets['pets:rex#1'].tempHp, 0)
  }
})

test('resetState clears everything including pets', () => {
  const sh = petSheet()
  const s = applyPetHp(sh, initialState(sh), 'pets:rex#1', 'damage', 5).state
  assert.deepEqual(resetState(sh), initialState(sh))
  assert.notDeepEqual(s, resetState(sh))
})

// --- store ---

function fakeStorage() {
  const data = new Map()
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  }
}
beforeEach(() => setActivePinia(createPinia()))

test('store: pet HP persists per character, survives reload, Reset clears it', () => {
  const raw = fakeStorage()
  const store = useCritcrafterTableStore()
  store.open('7', petSheet(), createTableStorage(raw))
  store.applyPetHp('pets:rex#1', 'damage', 6)
  assert.equal(store.petTrack('pets:rex#1').hp, 14)
  assert.deepEqual(JSON.parse(raw.data.get(`${TABLE_KEY_PREFIX}7`)), { pets: { 'pets:rex#1': { hp: 14 } } })

  setActivePinia(createPinia())
  const again = useCritcrafterTableStore()
  again.open('7', petSheet(), createTableStorage(raw))
  assert.equal(again.petTrack('pets:rex#1').hp, 14)
  again.rest('8h')
  assert.equal(again.petTrack('pets:rex#1').hp, 20)

  again.applyPetHp('pets:rex#1', 'damage', 6)
  again.resetTracking()
  assert.equal(again.petTrack('pets:rex#1').hp, 20)
  assert.equal(raw.data.has(`${TABLE_KEY_PREFIX}7`), false)
})
