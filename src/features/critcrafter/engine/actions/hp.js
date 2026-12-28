// { type: 'hp', mode, amount, who?, max?, label? }: table state. `mode` 'damage' (temp HP first), 'heal', 'temp' (the highest wins, they don't add up:
// Player Core, "Temporary Hit Points") or 'set' (current HP becomes `amount`). `who`: a pet's key; `max`: its maximum, or the character's where
// something the engine doesn't work out yet changes it. With a `label` it is an entry of the history even when HP doesn't change.
import { poolOf, withPool } from '../table.js'
import { incomingDamage } from '../pets/damage.js'

export default function hp(character, { mode, amount, who, max, label, via, kinds }, view) {
  const top = max ?? view.sheet.stats.hp.value
  // `via`: damage a swarm or horde takes for the character, after its weakness and resistance to these `kinds`.
  const rules = via && mode === 'damage' ? view.pets.find((p) => p.key === via)?.damageRules : null
  const n = incomingDamage(rules, amount, kinds).amount
  const pool = poolOf(character.table, who)
  let { damage, temp } = pool
  const lost = Math.min(damage, top)
  if (mode === 'temp') temp = Math.max(temp, n)
  else if (mode === 'damage') {
    const soaked = Math.min(temp, n)
    temp -= soaked
    if (n > soaked) damage = Math.min(top, lost + n - soaked)
  } else if (mode === 'heal') { if (n && lost) damage = Math.max(0, lost - n) }
  else if (mode === 'set') damage = top - Math.min(top, n)
  else throw new Error(`hp: no mode "${mode}"`)
  const same = damage === pool.damage && temp === pool.temp
  const next = same ? character : { ...character, table: withPool(character.table, who, { damage, temp }) }
  const words = { damage: 'Damage', heal: 'Heal', temp: 'Temp HP', set: 'HP' }
  if (label) return { character: { ...next, marks: (next.marks || 0) + 1 }, label }
  return { character: next, label: `${words[mode]} ${n}` }
}
