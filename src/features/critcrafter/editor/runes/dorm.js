// #704: which property runes are dormant. List order decides: the first N (slots) are active, and DormSockets swaps them. When a
// change leaves more runes dormant than before, DormNotice names the items; #905: and keeps the earlier items while the notice is open.
import { reactive, watch } from 'vue'
import { state, restores } from '../store/index.js'
import { gs } from '../gear/gear.js'
import { slotCount, propStatus } from './runeRules.js'

// notice: uids of the items DormNotice names. queue: those items as tabs in the Runes dialog.
export const dorm = reactive({ notice: null, queue: [] })

/** The items a notice names, those still in the gear. */
export const dormItems = (uids) => state.gear.filter((g) => uids.includes(g.uid))

/** The notice's wording: one item by name, several by count with each item's line. */
export function dormWords(items) {
  const line = (g) => `${g.nick || g.name}: ${propStatus(g).filter((x) => x.status === 'dormant').map((x) => x.name).join(', ')}`
  return {
    message: items.length === 1 ? `Runes went dormant on your ${items[0].nick || items[0].name.toLowerCase()}` : `Runes went dormant on ${items.length} items`,
    caption: items.length === 1 ? line(items[0]).replace(/^.*?: /, '') : items.map(line).join(' · '),
  }
}

/** Show runes: the Runes dialog opens on the first item, with a tab for each. */
export function showDormRunes(uids) { dorm.queue = [...uids]; gs.runes = uids[0] }

// Not on undo or redo, not for an item that just arrived, and not for the item whose Runes dialog is open.
export function startDormWatch() {
  let seen = {}; let tick = restores.n
  const read = () => Object.fromEntries(state.gear.map((g) => [g.uid, { n: slotCount(g), len: g.runes?.props?.length || 0 }]))
  seen = read()
  return watch(() => JSON.stringify(read()), (j) => {
    const now = JSON.parse(j); const was = seen; seen = now
    if (tick !== restores.n || !state.history.length) { tick = restores.n; dorm.notice = null; return }
    const dormant = (x) => Math.max(0, x.len - x.n)
    const hit = Object.keys(now).filter((u) => was[u] && dormant(now[u]) > dormant(was[u]))
    if (hit.length && !(hit.length === 1 && gs.runes === hit[0])) dorm.notice = [...new Set([...(dorm.notice || []), ...hit])]
  })
}
