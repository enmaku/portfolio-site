// The rows of `state.gear`: the engine's items in the shape the gear screens read, with the toy parts the engine doesn't hold yet kept on them
// (runes #735, attached spells, a shield's current HP). `on` is "in use": held, worn as armor, or an equipped shield. `in` is 'stash' for Not carried.
import { itemInfo } from '../gear/catalog.js'

const STASH = 'stash'
const NOT_CARRIED = 'not-carried'

/** What a row has besides the engine's item. */
export function toyPart(id) {
  const shield = itemInfo(id)?.shield
  return { runes: { pot: 0, str: 0, props: [] }, ...(shield ? { hp: shield.hp } : {}) }
}

/** The rows after a change: a row keeps its object, so a screen holding one stays in step. */
export function gearRows(gear, rows) {
  const known = new Map(rows.map((r) => [r.uid, r]))
  return gear.map((g) => {
    const row = known.get(g.uid) || { uid: g.uid, ...toyPart(g.id) }
    const info = itemInfo(g.id) || {}
    const equipment = ['weapon', 'armor', 'shield', 'held'].includes(g.kind)
    Object.assign(row, {
      id: g.id, name: row.stone ? row.name : g.name, kind: info.kind || g.kind, qty: g.qty, in: g.in === NOT_CARRIED ? STASH : g.in,
      on: equipment && (g.held > 0 || g.worn), worn: !equipment && g.worn, invested: g.invested, raised: g.raised, grip: g.grip, versatile: g.canRegrip, buckler: g.buckler,
      material: g.material, stackable: g.stackable, investable: g.investable, wearable: g.wearable,
    })
    if (info.armor || info.shield) row.ac = (info.armor || info.shield).ac
    if (g.nickname) row.nick = g.nickname
    else delete row.nick
    return row
  })
}

/** The item a row stands for, as the character stores it. `item`: what is stored now, whose other fields stay. */
export function storedItem(row, item = {}) {
  const equipped = (row.kind === 'armor' || (row.kind === 'shield' && row.buckler)) && row.on
  const held = row.on && !equipped ? (row.kind === 'shield' ? 1 : row.grip || 1) : 0
  const rest = { ...item }
  for (const k of ['held', 'worn', 'invested', 'nickname']) delete rest[k]
  return {
    ...rest, uid: row.uid, item: row.id ? { id: row.id, name: itemInfo(row.id)?.name || row.name } : { name: row.name, unsupported: { kind: 'item' } },
    qty: row.qty, in: row.in === STASH ? NOT_CARRIED : row.in ?? null,
    ...(held ? { held } : {}), ...(equipped || row.worn ? { worn: true } : {}), ...(row.invested ? { invested: true } : {}), ...(row.nick ? { nickname: row.nick } : {}),
  }
}
