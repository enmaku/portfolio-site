// The rows of `state.gear`: the engine's items in the shape the gear screens read, with the toy parts the engine doesn't hold yet kept on them
// (attached spells). A row's `runes` are { pot, str, reinf, props: [name] }; a runestone's rune is `stone: { k, slot, value }`. `on` is "in use": held, worn as armor, or an equipped shield. `in` is 'stash' for Not carried.
import { isHandwraps } from '../../engine/gear/runes.js'
import { itemInfo } from '../gear/catalog.js'
import { RUNES, engineSlot } from '../runes/runeData.js'
import { FUNDAMENTAL, RUNESTONE, runeName } from '../../engine/index.js'

const STASH = 'stash'
const NOT_CARRIED = 'not-carried'

/** What a row has besides the engine's item. */
export function toyPart() {
  return { runes: { pot: 0, str: 0, props: [] } }
}

/** The rune a runestone holds, as the screens name it. */
function stoneOf(ref) {
  for (const [k, slots] of Object.entries(FUNDAMENTAL)) {
    for (const [field, ids] of Object.entries(slots)) {
      const value = ids.indexOf(ref.id)
      if (value > 0) return { k, slot: { potency: 'pot', striking: 'str', resilient: 'str', reinforcing: 'reinf' }[field], value }
    }
  }
  return { k: RUNES.armor.props.some((x) => x.id === ref.id) ? 'armor' : 'weapon', slot: 'props', value: runeName(ref) }
}

function refOf(rune, name) {
  const def = RUNES[rune].props.find((x) => x.name === name.replace(/ \((\w+)\)$/, ''))
  const damageType = name.match(/ \((\w+)\)$/)?.[1]
  return def ? { id: def.id, name: def.entry.name, ...(damageType ? { selections: { damageType } } : {}) } : { name, unsupported: { kind: 'rune' } }
}

/** What a row's runes are stored as, or null for none. `was`: what is stored now, whose refs are kept. */
function storedRunes(row, was = {}) {
  if (row.stone) {
    const { k, slot, value } = row.stone
    const ref = slot === 'props' ? was.property?.find((r) => runeName(r) === value) || refOf(k, value) : { id: FUNDAMENTAL[k][engineSlot(k, slot)][value], name: RUNES[k][slot][value].entry.name }
    return { property: [ref] }
  }
  const info = itemInfo(row.id)
  const wraps = isHandwraps(info?.entry)
  const k = info?.weapon || wraps ? 'weapon' : info?.armor ? 'armor' : info?.shield ? 'shield' : null
  if (!k) return Object.keys(was).length ? was : null
  // A specific item's own runes are part of it: only what was added is stored.
  const own = ((info.specific || wraps) && info.entry.system.runes) || {}
  const out = {}
  for (const slot of ['pot', 'str', 'reinf']) {
    const field = engineSlot(k, slot)
    const value = row.runes?.[slot] || 0
    if (value && (value > (own[field] || 0) || was[field])) out[field] = value
  }
  const left = [...(was.property || [])]
  const property = (row.runes?.props || []).map((name) => {
    const at = left.findIndex((r) => runeName(r) === name)
    return at < 0 ? refOf(k, name) : left.splice(at, 1)[0]
  })
  if (property.length) out.property = property
  return Object.keys(out).length ? out : null
}

/** The rows after a change: a row keeps its object, so a screen holding one stays in step. */
export function gearRows(view, rows) {
  const known = new Map(rows.map((r) => [r.uid, r]))
  return view.gear.map((g) => {
    const row = known.get(g.uid) || { uid: g.uid, ...toyPart() }
    const info = itemInfo(g.entry?.id || g.id) || {}
    const equipment = ['weapon', 'armor', 'shield', 'held'].includes(g.kind)
    Object.assign(row, {
      id: g.id, name: g.name, kind: info.kind || g.kind, qty: g.qty, in: g.in === NOT_CARRIED ? STASH : g.in,
      on: equipment && (g.held > 0 || g.worn), worn: !equipment && g.worn, invested: g.invested, raised: g.raised, shieldDamage: g.shieldDamage, grip: g.grip, versatile: g.canRegrip, buckler: g.buckler,
      material: g.material, stackable: g.stackable, investable: g.investable, wearable: g.wearable,
    })
    // An item the rules don't have (#908): the row carries the Unsupported mark and the name the import gave, so the Gear tab marks it and
    // its dialog shows no numbers the bundle can't supply. What the import said of it stays in the stored item.
    if (g.unsupported) row.unsupported = g.name
    else delete row.unsupported
    // A container the rules don't have (#799): its capacity is unknown, so the screens show no maximum.
    if (g.container && !info.container) row.container = { wornIgnores: g.container.ignored, extradimensional: g.container.extradimensional }
    else delete row.container
    // An entry the bundle no longer has (#990): the row stays, marked, with no numbers the editor doesn't have.
    if (g.id && !g.entry) row.unresolved = true
    else delete row.unresolved
    // A dual-form weapon's details are those of the configuration it is in.
    if (g.forms) row.formId = g.entry.id
    else delete row.formId
    if (info.armor || info.shield) row.ac = (info.armor || info.shield).ac
    const runes = view.runesOn(g.uid)
    row.runes = { pot: runes?.potency || 0, str: runes?.striking || runes?.resilient || 0, reinf: runes?.reinforcing || 0, props: (runes?.property || []).filter((r) => r.index !== null).map((r) => r.name) }
    const held = g.id === RUNESTONE && g.runes?.property?.[0]
    if (held) {
      row.stone = stoneOf(held)
      row.name = `${g.name} (${runeName(held)})`
    } else delete row.stone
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
  for (const k of ['held', 'worn', 'invested', 'nickname', 'runes']) delete rest[k]
  const runes = storedRunes(row, item.runes)
  return {
    ...rest, uid: row.uid,
    // An item the rules don't have keeps what the import said of it (a container, #799), under its name as the row shows it.
    item: row.id ? { id: row.id, name: itemInfo(row.id)?.name || row.name } : { name: row.name, unsupported: item.item?.unsupported || { kind: 'item' } },
    qty: row.qty, in: row.in === STASH ? NOT_CARRIED : row.in ?? null,
    ...(held ? { held } : {}), ...(equipped || row.worn ? { worn: true } : {}), ...(row.invested ? { invested: true } : {}), ...(row.nick ? { nickname: row.nick } : {}), ...(runes ? { runes } : {}),
  }
}
