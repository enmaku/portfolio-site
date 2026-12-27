// Numeric effects of items (#764). Rules: GM Core, "Apex Items" and each item's own entry; Player Core, "Investing Magic Items".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'
import { open, choose, give, item, value, stat, HUMAN_FIGHTER } from './testing.js'

const validate = new Ajv({ strict: false, validateFormats: false }).compile(JSON.parse(readFileSync(new URL('../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8')))

async function fighter(items, level = 17) {
  const session = await open()
  choose(session, HUMAN_FIGHTER)
  session.apply({ type: 'setLevel', level })
  return give(session, items)
}
const wear = (s, uid) => s.apply({ type: 'invest', uid, on: true })

test('an invested apex item raises its attribute to +4, or by 1 from there, and the attribute names it', async () => {
  const s = await fighter({ crown: 'equipment:crown-of-intellect' })
  const before = s.view.sheet.attributes.int.modifier
  wear(s, 'crown')
  const after = s.view.sheet.attributes.int
  assert.equal(after.modifier, Math.max(before + 1, 4))
  assert.deepEqual(after.from.at(-1), { label: 'Crown of Intellect', value: after.modifier - before })
})

test('raising Intelligence with an apex item gives the trained skills and languages that go with it, until it is uninvested', async () => {
  const s = await fighter({ crown: 'equipment:crown-of-intellect' }, 20)
  const steps = () => s.view.plan.filter((x) => /^(skills|languages):int-17$/.test(x.id)).map((x) => x.id).sort()
  assert.deepEqual(steps(), [])
  wear(s, 'crown')
  assert.deepEqual(steps(), ['languages:int-17', 'skills:int-17'])
  s.apply({ type: 'invest', uid: 'crown', on: false })
  assert.deepEqual(steps(), [])
})

test('the Genius Diadem is an invested item like the other apex items, and its Intelligence apex applies', async () => {
  const s = await fighter({ diadem: 'equipment:genius-diadem' }, 18)
  assert.equal(item(s, 'diadem').investable, true)
  const before = s.view.sheet.attributes.int.modifier
  wear(s, 'diadem')
  const after = s.view.sheet.attributes.int
  assert.deepEqual([item(s, 'diadem').invested, after.modifier], [true, Math.max(before + 1, 4)])
  assert.deepEqual(after.from.at(-1), { label: 'Genius Diadem', value: after.modifier - before })
})

test('only one apex item works, and not before the character reaches its level', async () => {
  const s = await fighter({ crown: 'equipment:crown-of-intellect', necklace: 'equipment:necklace-of-allure' }, 20)
  const cha = s.view.sheet.attributes.cha.modifier
  wear(s, 'crown')
  wear(s, 'necklace')
  assert.equal(s.view.sheet.attributes.cha.modifier, cha)
})

test('item bonuses do not stack, and the Breakdown names the item by its nickname', async () => {
  const s = await fighter({ a: 'equipment:necklace-of-allure', b: 'equipment:staff-of-control' }, 20)
  s.apply({ type: 'setNickname', uid: 'a', nickname: 'Shiny' })
  wear(s, 'a')
  const line = stat(s, 'skill:diplomacy').lines.find((l) => l.type === 'item')
  assert.deepEqual([line.label, line.value], ['Shiny', 2])
})

test('an item that asks for a choice applies the chosen one', async () => {
  const s = await fighter({ helm: 'equipment:helm-of-zeal', charm: 'equipment:charm-of-resistance', sash: 'equipment:entertainers-cincture' })
  for (const uid of ['helm', 'charm', 'sash']) wear(s, uid)
  const [skill] = s.view.itemChoices('helm')
  assert.ok(skill.options.some((o) => o.value === 'religion' && o.label === 'Religion'))
  const before = value(s, 'skill:religion')
  s.apply({ type: 'chooseForItem', uid: 'helm', flag: skill.flag, value: 'religion' })
  s.apply({ type: 'chooseForItem', uid: 'charm', flag: 'damageType', value: 'fire' })
  const [sash] = s.view.itemChoices('sash')
  const perf = value(s, 'skill:performance')
  s.apply({ type: 'chooseForItem', uid: 'sash', flag: sash.flag, value: 'performance' })
  assert.equal(value(s, 'skill:religion'), before + 2)
  assert.equal(value(s, 'skill:performance'), perf + 2)
  assert.deepEqual(s.view.sheet.defences.resistances.map((r) => [r.type, r.value]), [['fire', 5]])
  assert.equal(s.view.itemChoices('charm')[0].value, 'fire')
})

test('a choice an item never offered is refused', async () => {
  const s = await fighter({ charm: 'equipment:charm-of-resistance' })
  s.apply({ type: 'chooseForItem', uid: 'charm', flag: 'damageType', value: 'mental' })
  assert.equal(s.view.itemChoices('charm')[0].value, null)
})

test('a consumable in hand stays text', async () => {
  const s = await fighter({ bullet: 'equipment:penetrating-ammunition' })
  s.apply({ type: 'equip', uid: 'bullet', on: true })
  assert.ok(!s.view.sheet.unmodelled.some((u) => u.id === 'equipment:penetrating-ammunition'))
})

test('the sanguine pendant gives its bonus to the two bloodline skills the player names', async () => {
  const s = await fighter({ p: 'equipment:sanguine-pendant' })
  wear(s, 'p')
  const [one, two] = s.view.itemChoices('p')
  const before = [value(s, 'skill:arcana'), value(s, 'skill:society')]
  s.apply({ type: 'chooseForItem', uid: 'p', flag: one.flag, value: 'arcana' })
  s.apply({ type: 'chooseForItem', uid: 'p', flag: two.flag, value: 'society' })
  assert.deepEqual([value(s, 'skill:arcana'), value(s, 'skill:society')], [before[0] + 2, before[1] + 2])
})

test('a specific item adds its Strike and its alterations while in use, and not otherwise', async () => {
  const s = await fighter({ shield: 'equipment:lions-shield' })
  const lion = () => s.view.sheet.strikes.find((x) => x.granted === 'equipment:lions-shield')
  assert.equal(lion(), undefined)
  s.apply({ type: 'equip', uid: 'shield', on: true })
  assert.ok(lion())
  assert.equal(stat(s, lion().damage).damage.number, 2)
})

test('choices and what they give survive save and reopen', async () => {
  const s = await fighter({ charm: 'equipment:charm-of-resistance' })
  wear(s, 'charm')
  s.apply({ type: 'chooseForItem', uid: 'charm', flag: 'damageType', value: 'cold' })
  const document = JSON.parse(JSON.stringify(s.write({ id: '00000000-0000-4000-8000-000000000764', now: '2026-12-25T00:00:00.000Z' })))
  assert.ok(validate(document), JSON.stringify(validate.errors))
  const again = await open({ document })
  assert.equal(again.view.itemChoices('charm')[0].value, 'cold')
  assert.deepEqual(again.view.sheet.defences.resistances.map((r) => r.type), ['cold'])
})
