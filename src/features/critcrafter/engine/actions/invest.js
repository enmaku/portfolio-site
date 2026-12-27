// { type: 'invest', uid, on }: invest an item with the invested trait, or stop. Investing wears what is worn and takes it out of its container.
// An item that gives temporary HP gives them on being invested, and the result's `tempHp` ({ amount, name }) says so. Uninvesting and
// investing again the same day fills them up again (#906, accepted).
import { handle } from '../gear/loadout.js'
import { itemTempHp } from '../gear/tempHp.js'
import { poolOf, withPool } from '../table.js'

export default function invest(character, { uid, on }, view) {
  const found = handle(character, view, uid)
  if (!found?.item.investable || on === found.item.invested) return { character }
  const { load, item, name } = found
  load.keep(uid, on ? { invested: true, in: null, ...(item.wearable ? { worn: true } : {}) } : { invested: false })
  const done = load.done(`${on ? 'Invested' : 'Uninvested'} ${name}`)
  const given = on ? itemTempHp([load.find(uid)]) : null
  const pool = poolOf(done.character.table)
  if (!given || given.amount <= pool.temp) return done
  const table = withPool(done.character.table, undefined, { ...pool, temp: given.amount })
  return { ...done, character: { ...done.character, table }, tempHp: given }
}
