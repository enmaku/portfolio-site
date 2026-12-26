// The character's items: how they are stored, and how they are read.
import { canRegrip, containerOf, handsFor, isBuckler, isInvestable, isStackable, isWearable, kindOf } from './items.js'

export const MAX_HANDS = 2
export const NOT_CARRIED = 'not-carried'

/**
 * Every item with its entry, in the stored order.
 * @returns {{ uid: string, id: string|null, entry: object|null, name: string, nickname: string|null, kind: string, qty: number, in: string|null, material: object|null, carried: boolean,
 *   held: number, worn: boolean, invested: boolean, raised: boolean, grip: number, canRegrip: boolean, buckler: boolean,
 *   stackable: boolean, investable: boolean, wearable: boolean, container: ?{ capacity: number, ignored: number, extradimensional: boolean }, unsupported?: object }[]}
 *   `held`: hands it is in, 0 when it isn't; `grip`: hands it takes when held; `entry` is null for one the bundle doesn't have.
 */
export function gearOf({ inventory: { items }, table }, book) {
  const byUid = new Map(items.map((it) => [it.uid, it]))
  const carried = (it) => { for (let at = it.in, n = 0; at && n <= items.length; at = byUid.get(at)?.in, n++) if (at === NOT_CARRIED) return false; return true }
  return items.map((it) => {
    const entry = it.item.id ? book.get(it.item.id) : null
    return {
      uid: it.uid, id: it.item.id || null, entry, name: entry?.name || it.item.name, nickname: it.nickname || null, kind: kindOf(entry), qty: it.qty, in: it.in, material: it.material || null, carried: carried(it),
      held: it.held || 0, worn: !!it.worn, invested: !!it.invested, raised: table.raised === it.uid,
      grip: it.held || table.grips[it.uid] || handsFor(entry), canRegrip: canRegrip(entry), buckler: isBuckler(entry),
      stackable: isStackable(entry), investable: isInvestable(entry), wearable: isWearable(entry), container: containerOf(entry), ...(it.item.unsupported ? { unsupported: it.item.unsupported } : {}),
    }
  })
}
/** The name shown: a nickname replaces the item's own everywhere. */
export const shownName = (g) => g.nickname || g.name

export const isEquipped = (g) => g.held > 0 || g.worn
export const handsInUse = (gear) => gear.reduce((n, g) => n + (g.kind === 'shield' && g.buckler ? (g.raised ? 1 : 0) : g.held), 0)
export const wornArmor = (gear) => gear.find((g) => g.kind === 'armor' && g.worn) || null
export const equippedShield = (gear) => gear.find((g) => g.kind === 'shield' && isEquipped(g)) || null

/** The character with these items. What hung on one that is gone goes with it: its modifiers, a raised shield, a grip. */
export function withItems(character, items, table = character.table) {
  const uids = new Set(items.map((it) => it.uid))
  const inUse = items.find((it) => it.uid === table.raised && (it.held || it.worn))
  return {
    ...character, inventory: { ...character.inventory, items },
    table: { ...table, raised: inUse ? table.raised : null, grips: Object.fromEntries(Object.entries(table.grips).filter(([uid]) => uids.has(uid))) },
    modifiers: character.modifiers.filter((m) => { const [group, uid] = m.stat.split(':'); return !['strike', 'strike-damage'].includes(group) || uids.has(uid) }),
  }
}

/** A uid no item has: "i1", "i2", … */
export function newUid(items) {
  const taken = new Set(items.map((it) => it.uid))
  let n = 1
  while (taken.has(`i${n}`)) n++
  return `i${n}`
}
