// The construct through every advancement and modification, held to the sheet function's builder. Where they differ by rule
// (skills, which the sheet function leaves out, Gears among them: Guns & Gears pg. 17) the engine's own tests have the numbers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { numbers } from './numbers.js'
import { MODIFICATIONS } from './data.js'
import { finishStats } from '../finish.js'
import { damageText } from '../../text/damage.js'
import { blankCharacter } from '../../character.js'

const require = createRequire(import.meta.url)
const table = require('../../../../../../functions/critcrafter/data/pets/construct.json')
const { buildConstructCards } = require('../../../../../../functions/critcrafter/pets/construct')

const character = blankCharacter()
const TIER_FEATS = ['Advanced Construct Companion', 'Incredible Construct Companion', 'Paragon Companion']

function engine(level, tier, mod, boost) {
  const out = numbers({
    row: table.rows[0], level, tier, mods: new Set(mod ? [mod] : []), launcher: MODIFICATIONS[mod]?.launcher || null,
    riders: boost ? [boost] : [], revolutionary: false, miracle: [], variants: {},
  })
  const stats = finishStats(out.stats, { key: 'construct', character, level })
  const at = (id) => stats[`pet:construct:${id}`].value
  return {
    hp: at('hp'), ac: at('ac'), perception: at('perception'), saves: ['fortitude', 'reflex', 'will'].map((x) => at(`save:${x}`)),
    attacks: out.attacks.map((a) => [a.name, a.traits, at(a.attack), `${damageText({ ...a.dice, rider: undefined, bonus: at(a.damage) })}${a.dice.rider ? ` plus ${a.dice.rider}` : ''}`]),
    speeds: Object.fromEntries(out.speeds.map((s) => [s.type, at(s.stat)])), size: out.size, senses: out.senses, mods: Object.values(out.mods),
  }
}
function sheetFunction(level, tier, mod, boost) {
  const build = {
    level, specials: ['Construct Innovation', ...(boost ? ['Jolt (Electricity)'] : [])], inventorMods: mod ? [{ selection: MODIFICATIONS[mod].name.replace(' (bludgeoning)', '') }] : [],
    feats: TIER_FEATS.slice(0, tier).map((name) => [name, null, 'Class Feat', 1]),
  }
  const [c] = buildConstructCards(build).cards
  const v = (s) => s.value
  return {
    hp: v(c.hp), ac: v(c.ac), perception: v(c.perception), saves: [c.saves.fortitude, c.saves.reflex, c.saves.will].map(v),
    attacks: c.attacks.map((a) => [a.name, a.traits, v(a.bonus), a.damage]),
    speeds: Object.fromEntries(c.speeds.map((s) => [s.type, s.feet])), size: c.size, senses: c.senses, mods: c.abilityMods.map((a) => a.mod),
  }
}

test('every advancement and modification matches the sheet function', () => {
  const mods = [null, ...Object.keys(MODIFICATIONS).filter((m) => m !== 'projectile-launcher-piercing')]
  for (const [tier, level] of [[0, 1], [0, 5], [1, 5], [2, 15], [3, 14], [3, 20]]) {
    for (const mod of mods) {
      for (const boost of [null, '1d6 electricity']) {
        assert.deepEqual(engine(level, tier, mod, boost), sheetFunction(level, tier, mod, boost), `${tier} ${level} ${mod} ${boost}`)
      }
    }
  }
})
