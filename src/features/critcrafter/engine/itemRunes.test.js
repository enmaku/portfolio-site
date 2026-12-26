// Items that work through runes (#764): handwraps of mighty blows, doubling rings and the Forgefather's seal (GM Core, their entries).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, value, HUMAN_FIGHTER } from './testing.js'

const fighter = async (items, level = 20) => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level })
  return give(s, items)
}
const wear = (s, uid) => s.apply({ type: 'invest', uid, on: true })
const hold = (s, uid) => s.apply({ type: 'equip', uid, on: true })
const etch = (s, uid, slot, v) => s.apply({ type: 'etchRune', uid, slot, value: v, free: true })
const damage = (s, uid) => stat(s, `strike-damage:${uid}`).damage
const potencyLine = (s, uid) => stat(s, `strike:${uid}`).lines.find((l) => /potency/.test(l.label))

test('invested handwraps give their runes to unarmed attacks, and take more like a weapon', async () => {
  const s = await fighter({ wraps: 'equipment:handwraps-of-mighty-blows', shield: 'equipment:lions-shield' })
  choose(s, {})
  s.apply({ type: 'addItem', uid: 'cloak', item: 'equipment:berserkers-cloak' })
  wear(s, 'cloak')
  const claw = () => s.view.sheet.strikes.find((x) => x.uid === 'unarmed:claw').uid
  const bare = stat(s, `strike:${claw()}`).value
  const bite = () => s.view.sheet.strikes.find((x) => x.uid.endsWith('lions-head'))
  hold(s, 'shield')
  const shieldAttack = value(s, bite().attack)
  etch(s, 'wraps', 'striking', 2)
  etch(s, 'wraps', 'property', 'equipment:flaming')
  assert.equal(stat(s, `strike:${claw()}`).value, bare, 'not invested')
  wear(s, 'wraps')
  // The cloak's claws have a +1 potency of their own: the handwraps' +1 doesn't add to it.
  assert.equal(damage(s, claw()).number, 3)
  assert.ok(damage(s, claw()).extra.some((x) => x.type === 'fire'))
  assert.match(potencyLine(s, claw()).label, /Handwraps of Mighty Blows/)
  assert.equal(value(s, bite().attack), shieldAttack, 'a shield boss is not an unarmed attack')
})

test('a rune that asks for a slashing weapon works only on a slashing unarmed attack', async () => {
  const s = await fighter({ wraps: 'equipment:handwraps-of-mighty-blows', cloak: 'equipment:berserkers-cloak' })
  wear(s, 'cloak')
  etch(s, 'wraps', 'potency', 3)
  etch(s, 'wraps', 'property', 'equipment:wounding')
  wear(s, 'wraps')
  const bleeds = (uid) => damage(s, uid).extra.some((x) => x.type === 'bleed')
  assert.deepEqual([bleeds('unarmed:claw'), bleeds('unarmed:jaws')], [true, true])
})

test('doubling rings copy the better fundamental runes onto the other melee weapon in hand', async () => {
  const s = await fighter({ a: 'equipment:longsword', b: 'equipment:shortsword', rings: 'equipment:doubling-rings' })
  etch(s, 'a', 'potency', 2)
  etch(s, 'a', 'striking', 2)
  etch(s, 'a', 'property', 'equipment:flaming')
  etch(s, 'b', 'potency', 1)
  etch(s, 'b', 'property', 'equipment:frost')
  hold(s, 'a')
  hold(s, 'b')
  assert.equal(potencyLine(s, 'b').value, 1)
  wear(s, 'rings')
  assert.deepEqual([potencyLine(s, 'b').value, damage(s, 'b').number], [2, 3])
  assert.match(potencyLine(s, 'b').label, /Doubling Rings/)
  assert.deepEqual(damage(s, 'b').extra.map((x) => x.type), ['cold'])
  s.apply({ type: 'equip', uid: 'a', on: false })
  assert.equal(potencyLine(s, 'b').value, 1)
})

test('greater doubling rings copy the property runes too, in place of the other weapon’s own', async () => {
  const s = await fighter({ a: 'equipment:longsword', b: 'equipment:shortsword', rings: 'equipment:doubling-rings-greater' })
  etch(s, 'a', 'potency', 2)
  etch(s, 'a', 'property', 'equipment:flaming')
  etch(s, 'b', 'potency', 1)
  etch(s, 'b', 'property', 'equipment:frost')
  hold(s, 'a')
  hold(s, 'b')
  wear(s, 'rings')
  assert.deepEqual(damage(s, 'b').extra.map((x) => x.type), ['fire'])
})

test('a Forgefather’s seal: fire resistance, no armor penalties, more AC, and it fills two property slots', async () => {
  const s = await fighter({ armor: 'equipment:chain-mail', plate: 'equipment:full-plate' })
  etch(s, 'armor', 'potency', 2)
  s.apply({ type: 'equip', uid: 'armor', on: true })
  const [ac, speed, stealth] = ['ac', 'speed', 'skill:stealth'].map((k) => value(s, k))
  etch(s, 'armor', 'property', 'equipment:forgefathers-seal')
  wear(s, 'armor')
  assert.equal(value(s, 'ac'), ac + 1)
  assert.equal(value(s, 'speed'), speed) // Strength already cancels chain mail’s Speed penalty
  assert.ok(value(s, 'skill:stealth') > stealth)
  assert.equal(s.view.sheet.defences.resistances.find((r) => r.label === 'Fire').value, 40)
  etch(s, 'armor', 'property', 'equipment:fortification')
  assert.deepEqual(s.view.runesOn('armor').property.map((r) => r.status), ['active', 'dormant'])
  // Heavy armor loses its penalties too, but gains no AC.
  etch(s, 'plate', 'potency', 2)
  s.apply({ type: 'equip', uid: 'plate', on: true })
  const [plateAc, plateSpeed] = [value(s, 'ac'), value(s, 'speed')]
  etch(s, 'plate', 'property', 'equipment:forgefathers-seal')
  wear(s, 'plate')
  assert.equal(value(s, 'ac'), plateAc)
  assert.equal(value(s, 'speed'), plateSpeed + 5)
})

test('invested handwraps reach the fist everyone has', async () => {
  const s = await fighter({ wraps: 'equipment:handwraps-of-mighty-blows' })
  etch(s, 'wraps', 'potency', 2)
  etch(s, 'wraps', 'striking', 2)
  wear(s, 'wraps')
  assert.equal(potencyLine(s, 'unarmed:fist').value, 2)
  assert.match(potencyLine(s, 'unarmed:fist').label, /Handwraps of Mighty Blows/)
  assert.equal(damage(s, 'unarmed:fist').number, 3)
})
