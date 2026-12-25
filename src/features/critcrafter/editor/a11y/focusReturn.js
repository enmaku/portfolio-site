// Focus never falls back to the top of the page (#713). Quasar gives it back when a dialog or menu closes by itself, but not when
// the dialog is taken out by v-if (the step dialog, the pickers), when its opener was a menu entry, or when the focused row was
// deleted. In those cases it goes to the last focused element that is still on screen, or to the row next to the deleted one.
import { focusNear, rowIndex } from './roving.js'

const KEEP = 30
const usable = (el) => el.isConnected && !el.disabled && el.getClientRects().length > 0
const lostIn = (doc) => !doc.activeElement || doc.activeElement === doc.body

/** Started by the editor root. Returns the function that stops it. */
export function startFocusReturn(doc = document) {
  let trail = [] // { el, lists: [{ list, i }] }, oldest first
  let timer = 0
  const note = (e) => {
    const lists = []
    for (let l = e.target.closest?.('[data-roving]'); l; l = l.parentElement?.closest('[data-roving]')) lists.push({ list: l, i: rowIndex(l, e.target) })
    trail = [...trail.filter((x) => x.el !== e.target), { el: e.target, lists }].slice(-KEEP)
  }
  function giveBack() {
    timer = 0
    if (!lostIn(doc)) return
    // Under an open dialog nothing behind it may take the focus.
    const modal = [...doc.querySelectorAll('.q-dialog--modal')].pop()
    const inReach = (el) => !modal || modal.contains(el)
    for (const { el, lists } of [...trail].reverse()) {
      if (usable(el) && inReach(el)) { el.focus({ preventScroll: true }); return }
      for (const { list, i } of lists) if (usable(list) && inReach(list) && focusNear(list, i)) return
    }
    modal?.querySelector('.q-dialog__inner')?.focus()
  }
  // Only when the element that had the focus is gone. A click on empty space also leaves the focus on <body>, on purpose.
  const seen = new MutationObserver(() => { if (!timer && trail.length && lostIn(doc) && !trail.at(-1).el.isConnected) timer = setTimeout(giveBack, 30) })
  doc.addEventListener('focusin', note)
  seen.observe(doc.body, { childList: true, subtree: true })
  return () => { doc.removeEventListener('focusin', note); seen.disconnect(); clearTimeout(timer) }
}
