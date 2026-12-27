// The character's items: how they are stored, and how they are read.
import { hasRunes } from './runes.js'
import { configured } from './innovation.js'
import { canRegrip, containerOf, handsFor, isBuckler, isInvestable, isStackable, isWearable, kindOf } from './items.js'

export const MAX_HANDS = 2
export const NOT_CARRIED = 'not-carried'

/**
 * Every item with its entry, as it is in play, in the stored order.
 * @returns {{ uid: string, id: string|null, entry: object|null, name: string, nickname: string|null, kind: string, qty: number, in: string|null, material: object|null, runes: object|null, carried: boolean,
 *   held: number, worn: boolean, invested: boolean, raised: boolean, shieldDamage: number, grip: number, canRegrip: boolean, buckler: boolean,
 *   stackable: boolean, investable: boolean, wearable: boolean, container: ?{ capacity: number, ignored: number, extradimensional: boolean }, unsupported?: object }[]}
 *   `held`: hands it is in, 0 when it isn't; `grip`: hands it takes when held; `entry` is null for one the bundle doesn't have.
 */
export function gearOf({ inventory, table, slots, level }, book) {
  // A weapon with runes can be invested to share them with an eidolon, though weapons can't otherwise (Impossible Magic p. 63).
  const eidolon = Object.values(slots || {}).some((s) => s.value?.id === 'class:summoner' || s.value?.id === 'feat:summoner-dedication')
  const items = inventory.items.map((it) => inPlay(it, table))
  const byUid = new Map(items.map((it) => [it.uid, it]))
  const carried = (it) => { for (let at = it.in, n = 0; at && n <= items.length; at = byUid.get(at)?.in, n++) if (at === NOT_CARRIED) return false; return true }
  // An item the rules don't have keeps the export's own reading of how it is worn (#913). Armor and a shield are worn here, the editor
  // having no AC, Hardness or hand to model them with.
  const wornUnsupported = (it) => ['armor', 'shield'].includes(it.item.unsupported?.use)
  const shape = (entry, it) => ({
    entry, name: entry?.name || it.item.name, kind: kindOf(entry), grip: it.held || table.grips[it.uid] || handsFor(entry), canRegrip: canRegrip(entry), buckler: isBuckler(entry),
    stackable: isStackable(entry), investable: isInvestable(entry) || ((kindOf(entry) === 'armor' || (eidolon && kindOf(entry) === 'weapon')) && hasRunes(it.runes)), wearable: isWearable(entry) || wornUnsupported(it),
    // A container the rules don't have is kept with the export's own reading (#799): it still holds what was in it.
    container: containerOf(entry) || it.item.unsupported?.container || null,
  })
  const read = items.map((it) => {
    const entry = it.item.id ? book.get(it.item.id) : null
    return {
      uid: it.uid, id: it.item.id || null, ...shape(entry, it), nickname: it.nickname || null, qty: it.qty, in: it.in, material: it.material || null, selections: it.selections || {}, runes: it.runes || null, carried: carried(it),
      held: it.held || 0, worn: !!it.worn, invested: !!it.invested, raised: table.raised === it.uid, shieldDamage: table.shields[it.uid] || 0,
      ...(it.item.unsupported ? { unsupported: it.item.unsupported } : {}),
    }
  })
  return configured(read, { slots, level }, book, (entry, g) => shape(entry, byUid.get(g.uid)))
}
/** The name shown: a nickname replaces the item's own everywhere. */
export const shownName = (g) => g.nickname || g.name

export const isEquipped = (g) => g.held > 0 || g.worn
export const handsInUse = (gear) => gear.reduce((n, g) => n + (g.kind === 'shield' && g.buckler ? (g.raised ? 1 : 0) : g.held), 0)
export const wornArmor = (gear) => gear.find((g) => g.kind === 'armor' && g.worn) || null
export const equippedShield = (gear) => gear.find((g) => g.kind === 'shield' && isEquipped(g)) || null

const PLAY_FIELDS = { held: 0, worn: false, in: null }
/** The value a field has, a left-out one included. */
const fieldOf = (item, key) => item[key] || PLAY_FIELDS[key]
/** A stored item as it is in play. */
export const inPlay = (item, table) => (table.use[item.uid] ? { ...item, ...table.use[item.uid] } : item)

/** The character with these items. What hung on one that is gone goes with it: its modifiers, and its table state. */
export function withItems(character, items, table = character.table) {
  const uids = new Set(items.map((it) => it.uid))
  const only = (map) => Object.fromEntries(Object.entries(map).filter(([uid]) => uids.has(uid)))
  const inUse = items.map((it) => inPlay(it, table)).find((it) => it.uid === table.raised && (it.held || it.worn))
  // A source of an item that is gone: `item:<uid>`.
  const kept = (key) => !key.startsWith('item:') || uids.has(key.slice(5))
  const casting = table.casting && Object.fromEntries(Object.entries(table.casting).filter(([key]) => kept(key)))
  return {
    ...character, inventory: { ...character.inventory, items },
    table: { ...table, raised: inUse ? table.raised : null, grips: only(table.grips), use: only(table.use), shields: only(table.shields), ...(casting && { casting }) },
    modifiers: character.modifiers.filter((m) => { const [group, uid] = m.stat.split(':'); return group === 'charges' ? kept(m.stat.slice(8)) : !['strike', 'strike-damage'].includes(group) || uids.has(uid) }),
  }
}

/** How these fields of a stored item differ from it, or null. */
export function playOf(item, fields) {
  const changed = Object.keys(PLAY_FIELDS).filter((k) => k in fields && fieldOf(fields, k) !== fieldOf(item, k))
  return changed.length ? Object.fromEntries(changed.map((k) => [k, fieldOf(fields, k)])) : null
}

/**
 * The character with these items, as an edit made on them as they are in play: what play changed and the edit didn't stays out of the
 * saved items. An item the edit moved is as the edit says.
 */
export function asStored(character, items) {
  const was = new Map(character.inventory.items.map((it) => [it.uid, it]))
  const use = { ...character.table.use }
  const stored = items.map((it) => {
    const old = was.get(it.uid)
    const play = old && use[it.uid]
    if (!play) return it
    if (fieldOf(it, 'in') !== fieldOf(inPlay(old, character.table), 'in')) { delete use[it.uid]; return it }
    const next = { ...it }
    const left = {}
    for (const [k, v] of Object.entries(play)) {
      if (fieldOf(it, k) !== v) continue
      left[k] = v
      if (old[k] === undefined) delete next[k]
      else next[k] = old[k]
    }
    if (Object.keys(left).length) use[it.uid] = left
    else delete use[it.uid]
    return next
  })
  return withItems(character, stored, { ...character.table, use })
}

/** A uid no item has: "i1", "i2", … */
export function newUid(items) {
  const taken = new Set(items.map((it) => it.uid))
  let n = 1
  while (taken.has(`i${n}`)) n++
  return `i${n}`
}
