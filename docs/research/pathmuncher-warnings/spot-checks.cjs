'use strict'
// Research script for #683: spot checks on single exports through the real handler and the synthetic corpus
// (numbers only; names resolve against exports' own names). Run from the repo root:
//   node docs/research/pathmuncher-warnings/spot-checks.cjs
const fs = require('node:fs')
const path = require('node:path')
const fn = path.resolve(__dirname, '../../../functions/critcrafter')
const { fakeReq, fakeRes, fakeLog } = require(path.join(fn, 'test/http'))
const { memoryStore } = require(path.join(fn, 'test/memoryStore'))
const { syntheticCorpus } = require(path.join(fn, 'test/syntheticCorpus'))
const { createSheetHandler } = require(path.join(fn, 'index'))
const dir = path.resolve(__dirname, '../../critcrafter/fixtures/pathmuncher/exports')
const load = (n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))

async function sheetOf(body) {
  const handler = createSheetHandler({ store: memoryStore(syntheticCorpus([body.build])), log: fakeLog(), now: () => new Date(0) })
  const res = fakeRes()
  await handler(fakeReq({ body }), res)
  return res.json
}
const fmt = (s) => s && `${s.value} [${s.breakdown.map((l) => `${l.label} ${l.amount}`).join(', ')}]`

;(async () => {
  // 1. ABP necromancer: saves, Perception, Arcana, Undead Lore.
  const necro = await sheetOf(load('jack-necromancer9.json'))
  console.log('== jack-necromancer9')
  for (const sv of necro.stats.saves) console.log(sv.name, fmt(sv.bonus))
  console.log('Perception', fmt(necro.header.perception || necro.stats.perception))
  for (const sk of necro.skills.filter((s) => /arcana|lore/i.test(s.name))) console.log(sk.name, fmt(sk.bonus))
  console.log(necro.warnings.filter((w) => /^mods/.test(w.code)))

  // 2. Magus with Psychic Dedication: focus attack and DC, casters kept.
  const magus = await sheetOf(load('315329-magus9.json'))
  console.log('== 315329-magus9')
  console.log('focus attack', fmt(magus.spells.focus.attack), 'dc', magus.spells.focus.dc.value)
  console.log('focus spells', magus.spells.focus.cantrips?.map((e) => e.name || e), magus.spells.focus.spells?.map((e) => e.name || e))
  console.log('casters', magus.spells.casters.map((c) => `${c.name} ${c.tradition} atk ${c.attack?.value} dc ${c.dc?.value}`))
  console.log(magus.warnings.filter((w) => /focus|caster/.test(w.code)))

  // 3. Mythic sorcerer.
  const myth = await sheetOf(load('mythic-sorcerer12.json'))
  console.log('== mythic-sorcerer12')
  console.log('focus attack', fmt(myth.spells.focus.attack))
  console.log('casters', myth.spells.casters.map((c) => `${c.name} ${c.tradition} atk ${c.attack?.value} slots ${JSON.stringify(c.slots)}`))
  console.log(myth.warnings.filter((w) => /focus|caster/.test(w.code)))

  // 4. Elemental eidolon with a preset answer: does it get numbers?
  const summ = load('generated/summoner-09.json')
  const bare = await sheetOf(summ)
  const card = bare.pets.find((p) => p.kind === 'eidolon')
  const q = card.questions.find((x) => x.id === 'preset')
  const answered = await sheetOf({ ...summ, petAnswers: { [card.key]: { id: card.answerId, eidolon: { preset: q.options[0].value } } } })
  const c2 = answered.pets.find((p) => p.kind === 'eidolon')
  console.log('== summoner-09 preset options', q.options.map((o) => o.value), '-> answered:', c2.subtitle, 'AC', c2.presets?.[0]?.ac?.value, 'Fort', c2.saves?.fortitude?.value,
    answered.warnings.map((w) => w.code).filter((x) => /eidolon|pet/.test(x)))
})()
