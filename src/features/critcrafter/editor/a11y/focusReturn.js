// Focus never falls back to the top of the page (#713). Quasar gives it back when a dialog or menu closes by itself, but not when
// the dialog is taken out by v-if (the step dialog, the pickers), when its opener was a menu entry, or when the focused row was
// deleted. In those cases it goes to the last focused element that is still on screen, or to the row next to the deleted one.
import { focusNear, rowIndex } from './roving.js'

const KEEP = 30
const usable = (el) => el.isConnected && !el.disabled && el.getClientRects().length > 0
const lostIn = (doc) => !doc.activeElement || doc.activeElement === doc.body
const topModal = (doc) => [...doc.querySelectorAll('.q-dialog--modal')].filter((d) => ![...d.classList].some((c) => c.includes('leave'))).pop()
const TABBABLE = 'a[href], button, input, select, textarea, [tabindex]'

// #989: Tab stays in the open dialog. Quasar lets it step off either end, and its way of bringing it back waits while anything
// (a tooltip, say) is in transition, so Tab and Enter would then work the page behind.
function keepTab(doc, e) {
  const dialog = topModal(doc)
  const at = doc.activeElement
  // A menu opened from the dialog is drawn outside it and handles its own keys.
  if (!dialog || at?.closest?.('.q-menu')) return
  const inner = dialog.querySelector('.q-dialog__inner') || dialog
  const stops = [...inner.querySelectorAll(TABBABLE)].filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length)
  const [from, to] = e.shiftKey ? [stops[0], stops.at(-1)] : [stops.at(-1), stops[0]]
  if (dialog.contains(at) && at !== from && !(e.shiftKey && at === inner)) return
  e.preventDefault()
  ;(to || inner).focus()
}

/** Started by the editor root. Returns the function that stops it. */
export function startFocusReturn(doc = document) {
  let trail = [] // { el, lists: [{ list, i }] }, oldest first
  let timer = 0
  const down = new Set() // keys held right now
  const note = (e) => {
    const lists = []
    for (let l = e.target.closest?.('[data-roving]'); l; l = l.parentElement?.closest('[data-roving]')) lists.push({ list: l, i: rowIndex(l, e.target) })
    trail = [...trail.filter((x) => x.el !== e.target), { el: e.target, lists }].slice(-KEEP)
  }
  // Wait for the key that closed the dialog to come up: on a q-item, that keyup would open it again.
  const press = (e) => { down.add(e.code); if (e.key === 'Tab') keepTab(doc, e) }
  const release = (e) => down.delete(e.code)
  const forget = () => down.clear()
  const later = (ms) => { timer = setTimeout(giveBack, ms) }
  function giveBack() {
    timer = 0
    if (!lostIn(doc)) return
    if (down.size) { later(30); return }
    // Under an open dialog nothing behind it may take the focus.
    const modal = [...doc.querySelectorAll('.q-dialog--modal')].pop()
    const inReach = (el) => !modal || modal.contains(el)
    for (const { el, lists } of [...trail].reverse()) {
      if (usable(el) && inReach(el)) { el.focus({ preventScroll: true }); return }
      for (const { list, i } of lists) if (usable(list) && inReach(list) && focusNear(list, i)) return
    }
    // Nothing left of the old screen, as after opening a character: the tab strip names the new one.
    const fallback = modal ? modal.querySelector('.q-dialog__inner') : doc.querySelector('.lp-tabs [aria-current="page"]')
    fallback?.focus()
  }
  // #808: a dialog that opens leaves the focus on <body> when its button was clicked or pressed with Enter, so Tab then walks the
  // page behind it. A modal that is on screen and holds nothing of the focus takes its first control (or its first field).
  let waiting = 0
  function enter() {
    waiting = 0
    const leaving = (el) => [...el.classList].some((c) => c.includes('leave'))
    const dialog = [...doc.querySelectorAll('.q-dialog')].filter((d) => d.getClientRects().length && !leaving(d)).pop()
    // An open dialog keeps the focus: the page behind it stays out of reach until it closes.
    if (!dialog || dialog.contains(doc.activeElement)) return
    const inner = dialog.querySelector('.q-dialog__inner') || dialog
    // A field that asked for the focus, else the dialog itself: Enter there is the dialog's own key (the HP keypad's applies a
    // number), where a focused button would take it instead. Tab then walks the dialog's controls.
    const first = ['[data-autofocus]', 'input'].map((q) => inner.querySelector(q)).find(Boolean)
    if (first) { first.focus({ preventScroll: true }); return }
    if (!inner.hasAttribute('tabindex')) inner.setAttribute('tabindex', '-1')
    inner.focus({ preventScroll: true })
  }
  const opened = new MutationObserver(() => { if (!waiting) waiting = setTimeout(enter, 30) })
  // Only when the element that had the focus is gone. A click on empty space also leaves the focus on <body>, on purpose.
  const seen = new MutationObserver(() => { if (!timer && trail.length && lostIn(doc) && !trail.at(-1).el.isConnected) later(30) })
  const on = [['focusin', note], ['keydown', press], ['keyup', release]]
  for (const [k, f] of on) doc.addEventListener(k, f, true)
  window.addEventListener('blur', forget)
  seen.observe(doc.body, { childList: true, subtree: true })
  opened.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  return () => { for (const [k, f] of on) doc.removeEventListener(k, f, true); window.removeEventListener('blur', forget); seen.disconnect(); opened.disconnect(); clearTimeout(timer); clearTimeout(waiting) }
}
