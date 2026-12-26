// Automatic Bonus Progression (GM Core p. 83): expected values are written out from the book's table, not computed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { abpAt, damageText } from './index.js'
import { open, choose, give, stat, value, status, ids, item, having, HUMAN_FIGHTER } from './testing.js'

const abp = (s, on = true) => s.apply({ type: 'setVariant', key: 'abp', on })
const at = (s, level) => s.apply({ type: 'setLevel', level })
async function fighter(level, items = {}, { on = true } = {}) {
  const s = give(choose(await open(), HUMAN_FIGHTER), items)
  if (on) abp(s)
  at(s, level)
  return s
}
const etch = (s, uid, slot, v) => s.apply({ type: 'etchRune', uid, slot, value: v, free: true })
const lines = (s, key) => stat(s, key).lines.filter((l) => !l.struck).map((l) => [l.label, l.value])
const potency = (s, key) => stat(s, key).lines.filter((l) => !l.struck && l.type === 'potency').map((l) => [l.label, l.value])
const strike = (s, uid) => s.view.sheet.strikes.find((x) => x.uid === uid)

test('the table, level by level', () => {
  //        level:  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20
  const table = {
    attack:       '0  1  1  1  1  1  1  1  1  2  2  2  2  2  2  3  3  3  3  3',
    dice:         '1  1  1  2  2  2  2  2  2  2  2  3  3  3  3  3  3  3  4  4',
    defense:      '0  0  0  0  1  1  1  1  1  1  2  2  2  2  2  2  2  3  3  3',
    perception:   '0  0  0  0  0  0  1  1  1  1  1  1  2  2  2  2  2  2  3  3',
    save:         '0  0  0  0  0  0  0  1  1  1  1  1  1  2  2  2  2  2  2  3',
  }
  for (const [key, row] of Object.entries(table)) assert.deepEqual(Array.from({ length: 20 }, (_, i) => abpAt(i + 1)[key]), row.split(/\s+/).map(Number), key)
  assert.deepEqual([16, 17, 20].map((l) => abpAt(l).apex), [false, true, true])
})

test('attack potency and devastating attacks on a weapon Strike, its runes set aside and back when the rule goes off', async () => {
  const s = await fighter(12, { sword: 'equipment:longsword' }, { on: false })
  etch(s, 'sword', 'potency', 1)
  etch(s, 'sword', 'striking', 1)
  const runed = [value(s, 'strike:sword'), strike(s, 'sword').text]
  abp(s)
  assert.deepEqual(potency(s, 'strike:sword'), [['Attack potency (automatic bonus progression)', 2]])
  assert.equal(value(s, 'strike:sword'), runed[0] + 1)
  assert.equal(strike(s, 'sword').text, '3d8+6 slashing')
  assert.equal(stat(s, 'strike-damage:sword').diceFrom, 'Devastating attacks (automatic bonus progression)')
  assert.equal(item(s, 'sword').runes.potency, 1)
  abp(s, false)
  assert.deepEqual([value(s, 'strike:sword'), strike(s, 'sword').text], runed)
})

test('defense, save and Perception potency, with and without armor', async () => {
  const s = await fighter(20)
  assert.deepEqual(potency(s, 'ac'), [['Defense potency (automatic bonus progression)', 3]])
  assert.deepEqual(potency(s, 'save:will'), [['Saving throw potency (automatic bonus progression)', 3]])
  assert.deepEqual(potency(s, 'perception'), [['Perception potency (automatic bonus progression)', 3]])
  assert.deepEqual(potency(s, 'initiative'), [['Perception potency (automatic bonus progression)', 3]])
  give(s, { plate: 'equipment:full-plate' })
  s.apply({ type: 'equip', uid: 'plate', on: true })
  etch(s, 'plate', 'potency', 1)
  etch(s, 'plate', 'resilient', 1)
  assert.deepEqual(potency(s, 'ac'), [['Defense potency (automatic bonus progression)', 3]])
  assert.equal(stat(s, 'save:will').lines.some((l) => /rune/.test(l.label)), false)
})

const skill = (s, slot, id) => choose(s, { [slot]: id })
const skillPotency = (s, id) => potency(s, `skill:${id}`).map(([, v]) => v)

test('skill potency: the choices the table opens, each raising what the earlier ones gave', async () => {
  const s = await fighter(20)
  assert.deepEqual(s.view.plan.filter((x) => x.id.startsWith('abp-skill-')).map((x) => x.id), ['abp-skill-3', 'abp-skill-6', 'abp-skill-9-up', 'abp-skill-13-up', 'abp-skill-13', 'abp-skill-15-up', 'abp-skill-15', 'abp-skill-17-up', 'abp-skill-17', 'abp-skill-20-up', 'abp-skill-20-up2', 'abp-skill-20'])
  skill(s, 'abp-skill-3', 'athletics')
  skill(s, 'abp-skill-6', 'stealth')
  skill(s, 'abp-skill-9-up', 'athletics')
  assert.deepEqual(s.view.choice('abp-skill-13-up').options.filter((o) => !o.why).map((o) => o.id), ['stealth'])
  skill(s, 'abp-skill-13-up', 'stealth')
  skill(s, 'abp-skill-13', 'occultism')
  skill(s, 'abp-skill-17-up', 'athletics')
  assert.deepEqual(['athletics', 'stealth', 'occultism', 'arcana'].map((k) => skillPotency(s, k)), [[3], [2], [1], []])
  at(s, 8)
  assert.deepEqual(['athletics', 'stealth', 'occultism'].map((k) => skillPotency(s, k)), [[1], [1], []])
})

test('a raise that no longer finds its bonus is unmet; the slots are gone with the rule off and filled again with it on', async () => {
  const s = await fighter(9)
  skill(s, 'abp-skill-3', 'athletics')
  skill(s, 'abp-skill-9-up', 'athletics')
  skill(s, 'abp-skill-3', 'stealth')
  assert.equal(status(s, 'abp-skill-9-up'), 'unmet')
  abp(s, false)
  assert.equal(ids(s, 3).includes('abp-skill-3'), false)
  assert.deepEqual(skillPotency(s, 'stealth'), [])
  abp(s)
  assert.deepEqual(skillPotency(s, 'stealth'), [1])
})

test('attribute apex at 17: +1, or up to +4', async () => {
  const s = await fighter(17)
  const mod = (k) => s.view.sheet.attributes[k].modifier
  const [str, cha] = [mod('str'), mod('cha')]
  choose(s, { 'abp-apex': 'str' })
  assert.equal(mod('str'), Math.max(str + 1, 4))
  choose(s, { 'abp-apex': 'cha' })
  assert.deepEqual([mod('str'), mod('cha')], [str, 4])
  assert.ok(cha < 3)
  at(s, 16)
  assert.equal(mod('cha'), cha)
})

test('every character has a fist, and under the rule it gets attack potency and devastating attacks', async () => {
  const s = await fighter(1, {}, { on: false })
  const fist = () => strike(s, 'unarmed:fist')
  assert.deepEqual([value(s, 'strike:unarmed:fist'), fist().text, fist().traits], [9, '1d4+4 bludgeoning', ['agile', 'finesse', 'nonlethal', 'unarmed']])
  abp(s)
  at(s, 19)
  assert.match(fist().text, /^4d4\+/)
  assert.deepEqual(potency(s, 'strike:unarmed:fist'), [['Attack potency (automatic bonus progression)', 3]])
})

test('armor specialization reads defense potency', async () => {
  const s = await fighter(18, { plate: 'equipment:full-plate' })
  s.apply({ type: 'equip', uid: 'plate', on: true })
  const slashing = () => s.view.sheet.defences.resistances.find((r) => r.type === 'slashing')?.value
  assert.equal(slashing(), 2 + 3)
  abp(s, false)
  assert.equal(slashing(), 2)
})

test('a feature that turns a rune into an item bonus gives a potency bonus instead', async () => {
  const s = await fighter(20, { plate: 'equipment:full-plate' })
  s.apply({ type: 'equip', uid: 'plate', on: true })
  const { view } = having(s, ['feat:disarming-intercept'], { level: 20 })
  const [line] = view.sheet.stats['skill:athletics'].situational.filter((l) => l.entry === 'feat:disarming-intercept')
  assert.deepEqual([line.value, line.type], [3, 'potency'])
})

test('Runic Optimization and Quietus Strikes read the devastating attacks and attack potency, on a bare fist too', async () => {
  const s = await fighter(19)
  const { view } = having(s, ['classFeature:runic-optimization', 'feat:quietus-strikes'], { level: 19 })
  const damage = view.sheet.stats['strike-damage:unarmed:fist']
  assert.equal(damage.lines.find((l) => l.label === 'Runic Optimization').value, 4)
  assert.deepEqual(damage.situational.filter((l) => /Quietus/.test(l.label)).map((l) => l.value), [2, 2])
})

test('property runes keep the value of the item without the fundamentals set aside', async () => {
  const s = await fighter(10, { sword: 'equipment:longsword' }, { on: false })
  etch(s, 'sword', 'potency', 1)
  const runed = s.view.valueOf('sword').cp
  abp(s)
  assert.deepEqual([runed, s.view.valueOf('sword').cp], [3500, 100])
  assert.equal(s.view.runesOn('sword').slots, 2)
})
