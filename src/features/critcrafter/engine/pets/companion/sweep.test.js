// Every animal of the pet base table through every advancement, held to the sheet function's companion builder.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { numbers } from './numbers.js'
import { INCREDIBLE, SPECIALIZATIONS } from './data.js'
import { finishStats } from '../finish.js'
import { damageText } from '../../text/damage.js'
import { blankCharacter } from '../../character.js'

const require = createRequire(import.meta.url)
const table = require('../../../../../../functions/critcrafter/data/pets/animal-companions.json')
const { buildAnimalCompanionCards } = require('../../../../../../functions/critcrafter/pets/animalCompanion')

const BARDING = { 'Light Barding': { name: 'Light Barding', system: { acBonus: 1, dexCap: 5 } }, 'Heavy Barding': { name: 'Heavy Barding', system: { acBonus: 3, dexCap: 3 } } }
const character = blankCharacter()

function engine(row, level, { mature = false, incredible = null, specs = [], barding = null }) {
  const out = numbers({ row, level, mature: mature || !!incredible, incredible: incredible && INCREDIBLE[incredible], specs, changes: [], barding: BARDING[barding], variants: {} })
  const stats = finishStats(out.stats, { key: 'companion', character, level })
  const at = (id) => stats[`pet:companion:${id}`].value
  return {
    hp: at('hp'), ac: at('ac'), perception: at('perception'), saves: ['fortitude', 'reflex', 'will'].map((x) => at(`save:${x}`)),
    skills: Object.fromEntries(out.stats.filter((d) => d.id.startsWith('skill:')).map((d) => [d.label, at(d.id)])),
    attacks: out.attacks.map((a) => { const { rider, ...d } = a.dice; return [a.name, at(a.attack), `${damageText({ ...d, extra: [], bonus: at(a.damage) })}${rider ? ` plus ${rider}` : ''}${d.extra.map((x) => ` plus ${x.bonus} ${x.type}`).join('')}`] }),
    speeds: Object.fromEntries(out.speeds.map((s) => [s.type, at(s.stat)])), size: out.size, mods: Object.values(out.mods),
  }
}
function sheetFunction(row, level, { mature = false, incredible = null, specs = [], barding = null }) {
  const entry = { animal: row.name, mature, incredible: !!incredible, incredibleType: incredible && INCREDIBLE[incredible].name, specializations: specs.map((s) => SPECIALIZATIONS[s].name), armor: barding || 'Unarmored' }
  const [c] = buildAnimalCompanionCards({ level, pets: [entry] }).cards
  const v = (s) => s.value
  return {
    hp: v(c.hp), ac: v(c.ac), perception: v(c.perception), saves: [c.saves.fortitude, c.saves.reflex, c.saves.will].map(v),
    skills: Object.fromEntries(c.skills.map((s) => [s.name, v(s.bonus)])),
    attacks: c.attacks.map((a) => [a.name, v(a.bonus), a.damage]),
    speeds: Object.fromEntries(c.speeds.map((s) => [s.type, s.feet])), size: c.size, mods: c.abilityMods.map((a) => a.mod),
  }
}

const VARIANTS = [
  [1, {}], [6, { mature: true }], [6, { mature: true, barding: 'Light Barding' }], [1, { barding: 'Heavy Barding' }],
  ...Object.keys(INCREDIBLE).map((incredible) => [12, { incredible }]),
  ...Object.keys(SPECIALIZATIONS).map((s) => [16, { incredible: 'savage', specs: [s] }]),
  [20, { incredible: 'nimble', specs: ['bully', 'daredevil', 'racer'] }],
]

test('every animal matches the sheet function through every advancement', () => {
  let n = 0
  for (const row of table.rows) {
    for (const [level, how] of VARIANTS) {
      assert.deepEqual(engine(row, level, how), sheetFunction(row, level, how), `${row.name} ${level} ${JSON.stringify(how)}`)
      n++
    }
  }
  assert.equal(n, table.rows.length * VARIANTS.length)
})
