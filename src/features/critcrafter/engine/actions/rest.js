// { type: 'rest', kind, max?, pets? }: a rest, applied at once, and always one entry of the history. Table state.
// `kind`: 'refocus', '8h', '24h' or 'extended'. A night gives back the Constitution modifier (at least 1) × level HP, a day and night twice that
// (Player Core, "Rest and Daily Preparations"); an extended rest gives back all of them. All but Refocus end temp HP.
// `maxAfter` (for a pet too): a maximum the rest itself changes, by ending a condition; current HP doesn't gain the difference.
// `pets`: [{ who, max, con }] for those with their own HP, which rest by the same rule with their own Constitution.
// The result's `changes` says what happened to the character's HP and `pets` to each pet's: ['+6 HP', '4 temp HP cleared'].
import { poolOf, withPool } from '../table.js'
import { omit } from '../omit.js'

export const REST_LABEL = { refocus: 'Refocus', '8h': '8 h rest', '24h': '24 h rest', extended: 'Extended rest' }
const NIGHTS = { '8h': 1, '24h': 2, extended: Infinity }

export default function rest(character, { kind, max, maxAfter, pets = [] }, view) {
  if (!REST_LABEL[kind]) throw new Error(`rest: no kind "${kind}"`)
  let table = character.table
  const heal = (who, top, con, after = top, bonus = 0) => {
    if (kind === 'refocus') return []
    const pool = poolOf(table, who)
    const lost = Math.min(pool.damage, top)
    const back = Math.min(lost, NIGHTS[kind] * (Math.max(1, con) * character.level + bonus))
    const damage = kind === 'extended' ? 0 : Math.max(0, lost - back + after - top)
    if (damage !== pool.damage || pool.temp) table = withPool(table, who, { damage, temp: 0 })
    return [...(back ? [`+${back} HP`] : []), ...(pool.temp ? [`${pool.temp} temp HP cleared`] : [])]
  }
  const changes = heal(undefined, max ?? view.sheet.stats.hp.value, view.sheet.attributes.con.modifier, maxAfter, view.sheet.restBonus)
  const healed = Object.fromEntries(pets.map((p) => [p.who, heal(p.who, p.max, p.con, p.maxAfter)]))
  // A night, or longer, gives every spell slot back.
  if (kind !== 'refocus') table = { ...table, casting: Object.fromEntries(Object.entries(table.casting || {}).map(([key, source]) => [key, omit(source, 'slots')])) }
  return { character: { ...character, table, marks: (character.marks || 0) + 1 }, label: REST_LABEL[kind], changes, pets: healed }
}
