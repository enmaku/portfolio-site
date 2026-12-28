// Numeric effects of items (#764). Rules: GM Core, "Apex Items" and each item's own entry; Player Core, "Investing Magic Items".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'
import { open, choose, give, item, value, stat, HUMAN_FIGHTER } from './testing.js'
import { setCondition } from './conditions/index.js'

const validate = new Ajv({ strict: false, validateFormats: false }).compile(JSON.parse(readFileSync(new URL('../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8')))

async function fighter(items, level = 17) {
  const session = await open()
  choose(session, HUMAN_FIGHTER)
  session.apply({ type: 'setLevel', level })
  return give(session, items)
}
const wear = (s, uid) => s.apply({ type: 'invest', uid, on: true })
const equip = (s, uid, on = true) => s.apply({ type: 'equip', uid, on })

// A Champion of Sarenrae, holy, or of Asmodeus, unholy: the sanctification is a trait of the character.
async function champion({ deity = 'Sarenrae', sanctification = 'holy', cause = 'Justice', devotion = 'Lay on Hands', level = 20 } = {}) {
  const s = choose(await open(), {
    ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Champion',
    'granted:class:deity-champion': deity, 'class:deity-champion#sanctification': sanctification, 'granted:class:cause': cause,
    'class:devotion-spells#devotionSpell': devotion,
    'boosts-1': { ancestry: ['str', 'con'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'wis', 'cha'] },
  })
  s.apply({ type: 'setLevel', level })
  return s
}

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

test('of two invested apex items the first in the inventory applies, both say so, and the other keeps its other effects', async () => {
  const s = await fighter({ belt: 'equipment:belt-of-long-life', bracers: 'equipment:bracers-of-strength' }, 20)
  const str = s.view.sheet.attributes.str.modifier
  // Invested in the other order: the inventory's order decides, not the investing.
  wear(s, 'bracers')
  assert.equal(s.view.apexOf('bracers'), null)
  wear(s, 'belt')
  assert.deepEqual(s.view.apexOf('belt'), { attribute: 'Constitution', applying: true, applier: 'Belt of Long Life' })
  assert.deepEqual(s.view.apexOf('bracers'), { attribute: 'Strength', applying: false, applier: 'Belt of Long Life' })
  assert.deepEqual([item(s, 'belt').invested, item(s, 'bracers').invested], [true, true])
  assert.equal(s.view.sheet.attributes.str.modifier, str)
  assert.deepEqual(stat(s, 'skill:athletics').lines.filter((l) => l.type === 'item').map((l) => l.label), ['Bracers of Strength'])
  s.apply({ type: 'invest', uid: 'belt', on: false })
  assert.deepEqual([s.view.apexOf('belt'), s.view.apexOf('bracers')], [null, null])
  assert.ok(s.view.sheet.attributes.str.modifier > str)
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
  assert.equal(lion().name, "Lion's head", 'named as Foundry\'s localisation names it (#900)')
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

test('Unholy Plate, Holy Chain and Chalice of Justice drain a wearer sanctified against them, and only in use (F-gear-12)', async () => {
  // Unholy Plate: "If you're holy, you're Drained 2 and can't recover from this condition while wearing unholy plate."
  const holy = await champion()
  const most = value(holy, 'hp')
  give(holy, { plate: 'equipment:unholy-plate', chain: 'equipment:holy-chain', chalice: 'equipment:chalice-of-justice', cloth: 'equipment:explorers-clothing' })
  assert.deepEqual([holy.view.conditions(), most], [[], most])
  equip(holy, 'plate')
  assert.deepEqual(holy.view.conditions(), [{ id: 'drained', value: 2, auto: 'Unholy Plate' }])
  assert.equal(value(holy, 'hp'), most - 2 * 20)
  // "You can't recover from this condition while wearing" it: lowering it by hand leaves what the plate brings.
  holy.apply({ type: 'conditions', list: setCondition(holy.view.conditions(), 'drained', 1), label: 'x' })
  assert.deepEqual(holy.view.conditions(), [{ id: 'drained', value: 2, auto: 'Unholy Plate' }])
  equip(holy, 'cloth')
  assert.deepEqual([holy.view.conditions(), value(holy, 'hp')], [[], most])
  // The holy chain and the chalice drain an unholy wearer, not a holy one.
  equip(holy, 'chain')
  equip(holy, 'chalice')
  assert.deepEqual(holy.view.conditions(), [])
  // Nor is one who took no sanctification drained.
  const plain = await champion({ sanctification: 'none' })
  give(plain, { plate: 'equipment:unholy-plate' })
  equip(plain, 'plate')
  assert.deepEqual(plain.view.conditions(), [])

  const unholy = await champion({ deity: 'Asmodeus', sanctification: 'unholy', cause: 'Iniquity', devotion: 'Touch of the Void' })
  const before = value(unholy, 'hp')
  give(unholy, { chain: 'equipment:holy-chain', chalice: 'equipment:chalice-of-justice', cloth: 'equipment:explorers-clothing' })
  equip(unholy, 'chain')
  assert.deepEqual(unholy.view.conditions(), [{ id: 'drained', value: 2, auto: 'Holy Chain' }])
  assert.equal(value(unholy, 'hp'), before - 2 * 20)
  // Two items that drain are still one condition.
  equip(unholy, 'chalice')
  equip(unholy, 'cloth')
  assert.deepEqual([unholy.view.conditions(), value(unholy, 'hp')], [[{ id: 'drained', value: 2, auto: 'Chalice of Justice' }], before - 2 * 20])
  equip(unholy, 'chalice', false)
  assert.deepEqual([unholy.view.conditions(), value(unholy, 'hp')], [[], before])
})
