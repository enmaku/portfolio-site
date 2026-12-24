// PROTOTYPE, THROWAWAY (#704: how does the user choose which property runes go dormant?). Four takes on the existing editor
// route, ?dorm=A|B|C|now: A sockets and a shelf (drag, or pick up and place), B one checklist (also in a popover on the card),
// C the editor asks when slots run short, now = what #673 left (a menu on each dormant rune). In all four the user decides;
// without a choice, the runes at the end of the list are the dormant ones. Model unchanged: list order, first N active.
import { reactive, watch } from 'vue'
import { state, commit, shown, restores } from '../editor-prototype/store.js'
import { gs } from '../gear-prototype/gear.js'
import { slotCount } from '../runes-prototype/runeRules.js'

// ask: C's dialog, { uids, fresh }. fresh: raised by a change just made, so the answer joins that change's undo entry.
// notice: the items DormNotice names. queue: those items as tabs in the Runes dialog. files: the prototype-only file panel.
export const dorm = reactive({ take: 'A', ask: null, notice: null, queue: [], files: false })

/** Put these runes (indexes into the list) in the slots; the rest go dormant. */
export function setActive(it, idxs, { silent = false } = {}) {
  const on = [...idxs].sort((a, b) => a - b); const list = it.runes.props
  if (on.every((i, j) => i === j)) return
  if (!silent) commit(`${on.map((i) => list[i]).join(', ')} active on ${shown(it)}`)
  it.runes.props = [...on.map((i) => list[i]), ...list.filter((_, i) => !on.includes(i))]
}
export const askFor = (it) => { dorm.ask = { uids: [it.uid], fresh: false } }

// C: any change that leaves an item with more property runes than slots raises the question, for every item it touched. Not on
// undo or redo, not for an item that just arrived, and not at 0 slots (all are dormant: nothing to choose).
export function startAsking() {
  let seen = {}; let tick = restores.n
  const read = () => Object.fromEntries(state.gear.map((g) => [g.uid, { n: slotCount(g, state), len: g.runes?.props?.length || 0 }]))
  seen = read()
  return watch(() => JSON.stringify(read()), (j) => {
    const now = JSON.parse(j); const was = seen; seen = now
    if (tick !== restores.n || !state.history.length) { tick = restores.n; dorm.notice = null; return }
    if (dorm.take !== 'C') {
      const dormant = (x) => Math.max(0, x.len - x.n)
      const hit = Object.keys(now).filter((u) => was[u] && dormant(now[u]) > dormant(was[u]))
      if (hit.length && !(hit.length === 1 && gs.runes === hit[0])) dorm.notice = hit
      return
    }
    const uids = Object.keys(now).filter((u) => was[u] && now[u].n > 0 && now[u].len > now[u].n && (now[u].n !== was[u].n || now[u].len > was[u].len))
    if (uids.length) dorm.ask = { uids, fresh: true }
  })
}
