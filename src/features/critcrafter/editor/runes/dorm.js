// #704: which property runes are dormant. List order decides: the first N (slots) are active, and DormSockets swaps them. When a
// change leaves more runes dormant than before, DormNotice names the items.
import { reactive, watch } from 'vue'
import { state, restores } from '../store/index.js'
import { gs } from '../gear/gear.js'
import { slotCount } from './runeRules.js'

// notice: uids of the items DormNotice names. queue: those items as tabs in the Runes dialog.
export const dorm = reactive({ notice: null, queue: [] })

// Not on undo or redo, not for an item that just arrived, and not for the item whose Runes dialog is open.
export function startDormWatch() {
  let seen = {}; let tick = restores.n
  const read = () => Object.fromEntries(state.gear.map((g) => [g.uid, { n: slotCount(g, state), len: g.runes?.props?.length || 0 }]))
  seen = read()
  return watch(() => JSON.stringify(read()), (j) => {
    const now = JSON.parse(j); const was = seen; seen = now
    if (tick !== restores.n || !state.history.length) { tick = restores.n; dorm.notice = null; return }
    const dormant = (x) => Math.max(0, x.len - x.n)
    const hit = Object.keys(now).filter((u) => was[u] && dormant(now[u]) > dormant(was[u]))
    if (hit.length && !(hit.length === 1 && gs.runes === hit[0])) dorm.notice = hit
  })
}
