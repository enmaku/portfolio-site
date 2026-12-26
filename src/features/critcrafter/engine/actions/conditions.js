// { type: 'conditions', who?, list, label }: a creature's conditions from here on. Table state. `who`: 'self', or a pet's key.
// Where drained goes down the maximum HP rises and current HP stays; where it goes up, both fall by themselves, HP being kept as damage.
// An eidolon shares the character's HP, so its own drained takes none (#661).
import { drainedLoss } from '../conditions/index.js'
import { poolOf, withPool } from '../table.js'

export default function conditions(character, { who = 'self', list, label }, view) {
  const now = view.conditions(who)
  // What a curse brings is worked out, never stored, and Cursebound goes no higher than the character's curse does.
  const most = view.curseboundMax || 4
  const kept = list.filter((c) => !c.auto).map(({ brings, ...c }) => (c.id === 'cursebound' ? { ...c, value: Math.min(c.value, most) } : c))
  let table = { ...character.table, conditions: { ...character.table.conditions, [who]: kept } }
  // Encumbered from Bulk isn't stored. Taking it away by hand is.
  if (who === 'self') {
    const has = (l) => l.some((c) => c.id === 'encumbered')
    table.unburdened = !has(list) && (table.unburdened || now.some((c) => c.auto))
  }
  const back = who === 'eidolon' ? 0 : drainedLoss(now, character.level) - drainedLoss(list, character.level)
  if (back > 0) {
    const key = who === 'self' ? undefined : who
    const pool = poolOf(table, key)
    table = withPool(table, key, { ...pool, damage: pool.damage + back })
  }
  const same = JSON.stringify(table) === JSON.stringify(character.table)
  return same ? { character, label } : { character: { ...character, table }, label }
}
