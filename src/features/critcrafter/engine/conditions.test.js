// Conditions: Player Core's, as table state. Expected numbers are worked by hand for a level 3 human fighter
// (Str +4, Dex +2, Con +2, Wis +1; 44 HP).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, value, HUMAN_FIGHTER } from './testing.js'
import { CONDITIONS, BY_CONDITION, conditionLabel, setCondition, removeCondition, resolveConditions, hpOffer, conditioned, isDamageAmount } from './index.js'
import { loadBundleFromDisk } from '../editor/rules/bundleFromDisk.js'

async function fighter() {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 3 })
  return s
}
/** Apply conditions by id and value to a creature: on(s, ['frightened', 2], ['off-guard']). */
function on(s, ...conds) { return put(s, 'self', ...conds) }
function put(s, who, ...conds) {
  const list = conds.reduce((l, [id, v, detail]) => setCondition(l, id, v, detail), s.view.conditions(who))
  return s.apply({ type: 'conditions', who, list, label: 'x' })
}
const off = (s, id) => s.apply({ type: 'conditions', list: removeCondition(s.view.conditions(), { id }), label: 'x' })
const hp = (s) => { const { current, max } = s.view.hp(); return [current, max] }

test('every Player Core condition is there, and its data agrees with the rules bundle', async () => {
  const { entries } = await loadBundleFromDisk()
  const bundled = Object.values(entries).filter((e) => e.id.startsWith('condition:'))
  // Broken is for objects only.
  const expected = bundled.map((e) => e.id.slice(10)).filter((id) => id !== 'broken').sort()
  assert.deepEqual(CONDITIONS.map((c) => c.entry.slice(10)).sort(), expected)
  for (const e of bundled.filter((x) => BY_CONDITION[x.id.slice(10)])) {
    const c = BY_CONDITION[e.id.slice(10)]
    assert.equal(!!c.valued, e.system.value.isValued, `${c.id}: valued`)
    assert.deepEqual([...(c.overrides || [])].sort(), [...(e.system.overrides || [])].sort(), `${c.id}: overrides`)
    for (const rule of e.system.rules.filter((r) => r.key === 'GrantItem' && r.uuid !== 'condition:prone')) assert.ok((c.implies || []).some((i) => i.split(':')[0] === rule.uuid.slice(10)), `${c.id}: brings ${rule.uuid}`)
    for (const rule of e.system.rules.filter((r) => r.key === 'FlatModifier' && !r.predicate)) {
      for (const selector of [rule.selector].flat()) {
        const { lines } = conditioned([], [selector], [{ id: c.id, value: 2 }], 3)
        const want = typeof rule.value === 'number' ? rule.value : selector === 'hp' ? -6 : -2
        assert.ok(lines.some((l) => l.cond === c.id && l.value === want && l.type === (selector === 'hp' ? 'untyped' : rule.type || 'untyped')), `${c.id} on ${selector}`)
      }
    }
  }
})

test('a condition changes the numbers it names, as table state that one undo takes back', async () => {
  const s = await fighter()
  const before = ['ac', 'save:reflex', 'save:fortitude', 'save:will', 'perception', 'class-dc', 'hp'].map((k) => value(s, k))
  assert.equal(on(s, ['frightened', 2]).changed, true)
  assert.deepEqual(['ac', 'save:reflex', 'save:fortitude', 'save:will', 'perception', 'class-dc', 'hp'].map((k) => value(s, k)), [...before.slice(0, 6).map((v) => v - 2), 44])
  assert.equal(stat(s, 'ac').condDelta, -2)
  assert.deepEqual(stat(s, 'ac').lines.at(-1), { label: 'Frightened 2', value: -2, type: 'status', cond: 'frightened', roots: ['frightened', 'frightened'] })
  assert.deepEqual(s.table.conditions.self, [{ id: 'frightened', value: 2 }])
  assert.doesNotMatch(JSON.stringify(s.write({ id: '11111111-1111-4111-8111-111111111111', now: '2027-01-01T00:00:00Z' })), /frightened/i)
  s.undo()
  assert.deepEqual([value(s, 'ac'), s.view.conditions()], [before[0], []])
})

test('of one type only the worst penalty counts, the other is struck; circumstance and status add', async () => {
  const s = await fighter()
  const ac = value(s, 'ac')
  on(s, ['clumsy', 1], ['frightened', 2], ['off-guard'])
  assert.equal(value(s, 'ac'), ac - 4)
  const clumsy = stat(s, 'ac').lines.find((l) => l.cond === 'clumsy')
  assert.deepEqual([clumsy.struck, clumsy.note], [true, "doesn't stack with Frightened 2"])
})

test('what one condition brings along counts, and says where it is from', async () => {
  const s = await fighter()
  const [ac, speed] = [value(s, 'ac'), value(s, 'speed')]
  on(s, ['encumbered'])
  assert.deepEqual([value(s, 'ac'), value(s, 'speed')], [ac - 1, speed - 10])
  assert.ok(stat(s, 'ac').lines.some((l) => l.label === 'Clumsy 1 (from Encumbered)'))
  assert.deepEqual(resolveConditions([{ id: 'unconscious' }]).map((c) => c.id), ['unconscious', 'blinded', 'off-guard'])
  assert.equal(resolveConditions([{ id: 'blinded' }, { id: 'dazzled' }])[1].suppressedBy, 'Blinded')
})

test('enfeebled lowers Strength attacks and damage, and drained max HP by level times value', async () => {
  const s = await fighter()
  give(s, { sword: 'equipment:longsword' })
  const [attack, damage, fort] = [value(s, 'strike:sword'), value(s, 'strike-damage:sword'), value(s, 'save:fortitude')]
  on(s, ['enfeebled', 2], ['drained', 2])
  assert.deepEqual([value(s, 'strike:sword'), value(s, 'strike-damage:sword'), value(s, 'save:fortitude'), value(s, 'hp')], [attack - 2, damage - 2, fort - 2, 38])
  assert.deepEqual(hp(s), [38, 38])
})

test('drained lowered or gone gives back max HP but not current HP', async () => {
  const s = await fighter()
  s.apply({ type: 'hp', mode: 'damage', amount: 10 })
  on(s, ['drained', 2])
  assert.deepEqual(hp(s), [28, 38])
  on(s, ['drained', 1])
  assert.deepEqual(hp(s), [28, 41])
  off(s, 'drained')
  assert.deepEqual(hp(s), [28, 44])
})

test('a night ends fatigued and lowers drained and doomed; wounded ends at full HP; nothing else changes', async () => {
  const s = await fighter()
  on(s, ['drained', 2], ['doomed', 1], ['fatigued'], ['wounded', 1], ['frightened', 1])
  const done = s.apply({ type: 'rest', kind: '8h' })
  assert.deepEqual(s.view.conditions(), [{ id: 'drained', value: 1 }, { id: 'frightened', value: 1 }])
  assert.deepEqual(done.conditions.self, { changes: ['Drained 2 → 1', 'Doomed 1 ended', 'Fatigued ended', 'Wounded 1 ended (full HP and rested)'], kept: ['Frightened 1'] })
  assert.deepEqual(hp(s), [38, 41])
})

test('Bulk over the limit encumbers until it is under again; the character can be rid of it by hand', async () => {
  const s = await fighter()
  const speed = value(s, 'speed')
  const load = () => { for (let i = 0; i < 6; i++) give(s, { [`a${i}`]: 'equipment:full-plate' }) }
  load()
  assert.equal(s.view.bulk.encumbered, true)
  assert.deepEqual(s.view.conditions(), [{ id: 'encumbered', auto: 'Bulk' }])
  assert.equal(value(s, 'speed'), speed - 10)
  off(s, 'encumbered')
  assert.deepEqual([s.view.conditions(), value(s, 'speed')], [[], speed])
  for (let i = 0; i < 6; i++) s.apply({ type: 'removeItem', uid: `a${i}` })
  load()
  assert.equal(value(s, 'speed'), speed - 10)
})

test('situational lines are listed and not summed', async () => {
  const s = await fighter()
  const [ac, perception, initiative] = [value(s, 'ac'), value(s, 'perception'), value(s, 'initiative')]
  on(s, ['deafened'])
  assert.deepEqual([value(s, 'perception'), value(s, 'initiative')], [perception, initiative - 2])
  assert.ok(stat(s, 'perception').situational.some((l) => l.cond === 'deafened' && l.value === -2))
  off(s, 'deafened')
  on(s, ['prone'])
  assert.equal(value(s, 'ac'), ac - 2)
  assert.ok(stat(s, 'ac').situational.some((l) => l.cond === 'prone' && l.value === 4))
})

test('pets keep their own conditions; an eidolon drained loses no HP', async () => {
  const s = await fighter()
  s.apply({ type: 'hp', mode: 'damage', amount: 5 })
  put(s, 'eidolon', ['drained', 1])
  put(s, 'companion', ['frightened', 1])
  assert.deepEqual([hp(s), value(s, 'save:fortitude') > 0, s.view.conditions('companion').length], [[39, 44], true, 1])
  assert.deepEqual(conditioned([{ label: 'Base', value: 10 }], ['ac', 'all'], s.view.conditions('companion'), 3).delta, -1)
})

test('a condition keeps its place when its value changes; persistent damage is one per type', () => {
  let list = setCondition(setCondition([], 'frightened', 2), 'persistent', 1, '1d6 fire')
  list = setCondition(setCondition(list, 'frightened', 1), 'persistent', 1, '2d6 fire')
  assert.deepEqual(list, [{ id: 'frightened', value: 1 }, { id: 'persistent', detail: '2d6 fire' }])
  assert.deepEqual(setCondition(list, 'frightened', 0).map((c) => c.id), ['persistent'])
  assert.deepEqual(setCondition([{ id: 'friendly' }], 'hostile').map((c) => c.id), ['hostile'])
})

test('reaching 0 HP offers dying, and healing from 0 offers to wake', () => {
  const down = hpOffer([{ id: 'wounded', value: 1 }], 5, 0)
  assert.deepEqual(down.options.map((o) => o.label), ['Hit: dying 2', 'Critical hit: dying 3', 'Nonlethal: unconscious'])
  assert.deepEqual(down.options[0].apply([]), [{ id: 'dying', value: 2 }])
  const up = hpOffer([{ id: 'dying', value: 2 }], 0, 3)
  assert.deepEqual(up.options[0].apply([{ id: 'dying', value: 2 }]), [{ id: 'wounded', value: 1 }])
  assert.deepEqual(hpOffer([{ id: 'unconscious' }], 0, 3).options[0].apply([{ id: 'unconscious' }]), [])
  assert.equal(hpOffer([], 5, 1), null)
})

test('persistent damage takes dice or a plain number as its amount, and keeps its pill label', () => {
  for (const ok of ['2d6', '1', '12', '2d6+4', ' 3d8 ']) assert.equal(isDamageAmount(ok), true, ok)
  for (const bad of ['', ' ', 'abc', 'd6', '2d', '2d6 fire', '0', '-1']) assert.equal(isDamageAmount(bad), false, bad)
  const list = setCondition([], 'persistent', 1, '2d6 fire')
  assert.equal(conditionLabel(list[0]), 'Persistent damage (2d6 fire)')
})
