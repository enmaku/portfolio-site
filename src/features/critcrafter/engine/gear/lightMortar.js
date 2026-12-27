// The Inventor's light mortar innovation (Battlecry! pg. 64): a mounted siege weapon the character operates, not an item in the
// inventory. Foundry ships no entry for the siege weapon and its modifications only as prose, so both are hand-authored in
// `table:light-mortar`. Launches are a basic Reflex save against the class DC rather than an attack roll.
import { answerOf } from '../character.js'
import { stepDie } from '../numbers/alter.js'
import { proficiency } from '../numbers/proficiency.js'

export const LIGHT_MORTAR = 'classFeature:light-mortar-innovation'
/** The stat keys and item id of the light mortar: `strike:light-mortar`, `strike-damage:light-mortar`. */
export const MORTAR_UID = 'light-mortar'

/**
 * The modification steps of the light mortar: the flag its answer is kept under, its step's label and the highest grade it
 * offers. Breakthrough lists the initial modifications too, and Revolutionary the initial and breakthrough ones ("As usual,
 * you can choose an initial or breakthrough light mortar modification instead if you prefer").
 */
export const MODIFICATION_SLOTS = [
  ['initialModification', 'Light mortar: initial modification', 1],
  ['breakthroughModification', 'Light mortar: breakthrough modification', 2],
  ['revolutionaryModification', 'Light mortar: revolutionary modification', 3],
]

const statOf = (map, level) => Object.entries(map || {}).filter(([at]) => Number(at) <= level).at(-1)?.[1] ?? 0
const bonus = (rank, level, variants) => proficiency(rank, level, variants).reduce((n, l) => n + (l.struck ? 0 : l.value), 0)

/** The light mortar modifications in force at a level: [{ slot, id, name, grade, traits, faces, text }]. */
export function mortarModifications(build, inst, level) {
  const rows = build.book.get('table:light-mortar')?.rows || []
  return build.slots
    .filter((s) => s.inst === inst && s.lightMortar && s.level <= level)
    .map((s) => ({ slot: s.flag, row: rows.find((r) => r.id === answerOf(build.character, s.id)) }))
    .filter(({ row }) => row)
    .map(({ slot, row }) => ({ ...row, slot }))
}

/**
 * The light mortar at a level, or null for a character without one: its Launch and the siege weapon's own statistics
 * (AC equal to the inventor's class DC, Hardness, Reflex and Fortitude rank and bonus, Hit Points and Broken Threshold).
 */
export function lightMortarOf(build, actor) {
  const table = build.book.get('table:light-mortar')
  const w = table?.weapon
  const inst = build.entries.find((e) => e.entry.id === LIGHT_MORTAR && e.level <= actor.level)
  if (!w || !inst) return null
  const mods = mortarModifications(build, inst, actor.level)
  const steps = mods.reduce((n, m) => n + (m.faces || 0), 0)
  const base = Number(w.damage.die.slice(1))
  const faces = steps ? stepDie(base, steps) : base
  const traits = [...new Set([...w.traits, ...mods.flatMap((m) => m.traits || [])])]
  const int = actor.attributes.int.modifier
  const { variants } = build.character
  const classRank = actor.data.system.proficiencies.classDCs.inventor?.rank ?? 0
  const ac = 10 + int + bonus(classRank, actor.level, variants)
  const saveRank = statOf(w.saves, actor.level)
  const hp = w.hp.base + (w.hp.perLevel + int) * actor.level
  const damage = { number: w.damage.dice + w.damageLevels.filter((l) => l <= actor.level).length, faces, type: w.damage.type }
  return {
    id: LIGHT_MORTAR, uid: MORTAR_UID, name: 'Light Mortar', level: actor.level, mods, traits, damage, range: w.range, burst: w.burst,
    object: {
      level: w.level, bulk: w.bulk, speed: w.speed, crew: w.crew, ac, hardness: statOf(w.hardness, actor.level),
      saves: { rank: saveRank, fortitude: saveRank ? int + bonus(saveRank, actor.level, variants) : 0, reflex: saveRank ? int + bonus(saveRank, actor.level, variants) : 0 },
      hp, bt: Math.floor(hp / 2),
    },
  }
}
