// v-roving: a list that takes one Tab stop (#713). Up, Down, Home and End move between its rows; Right and Left move through the
// controls inside a row (trash can, "..." menu, invest gem).
//
//   <q-list v-roving role="group" aria-label="Skills">
//
// A row is any clickable q-item or an element marked `data-row`. When a row holds a HitButton, that button is what gets the
// focus; a row that does nothing itself hands it to its first control; otherwise the row takes it. Rows can come and go: the list
// looks after itself. In a menu, put it on the q-list.

/** Index of the row a key moves to, or null when the key does nothing. `i` is -1 while the focus is on no row. */
export function nextRow(key, i, n) {
  if (!n) return null
  if (key === 'ArrowDown') return Math.min(i + 1, n - 1)
  if (key === 'ArrowUp') return i < 0 ? n - 1 : Math.max(i - 1, 0)
  if (key === 'Home') return 0
  if (key === 'End') return n - 1
  return null
}
/** Index of the control inside the row a key moves to; -1 is the row itself, null is "does nothing". */
export function nextControl(key, i, n) {
  if (key === 'ArrowRight' && n) return Math.min(i + 1, n - 1)
  if (key === 'ArrowLeft' && i >= 0) return i - 1
  return null
}

const ROW = '.q-item--clickable, [data-row]'
const CONTROL = 'button, a[href], [role="button"], .q-chip--clickable'
const TEXT = 'input, textarea, select, [contenteditable="true"]'
const visible = (el) => el.getClientRects().length > 0
const rowOf = (el) => el.closest(ROW)
function stopOf(row) {
  const hit = row.querySelector('.ep-hit')
  if (hit && rowOf(hit) === row) return hit
  if (row.matches('.q-item--clickable') || row.matches(CONTROL)) return row
  return [...row.querySelectorAll(CONTROL)].find((c) => rowOf(c) === row) || row
}
const rowsIn = (list) => [...list.querySelectorAll(ROW)].filter((r) => r.closest('[data-roving]') === list)
const controlsIn = (row) => { const stop = stopOf(row); return [...row.querySelectorAll(CONTROL)].filter((c) => c !== stop && rowOf(c) === row) }
const setTab = (el, v) => { if (el.getAttribute('tabindex') !== v) el.setAttribute('tabindex', v) }

const lists = new WeakMap() // list element -> { current, off }

/** Leaves exactly one Tab stop: the last focused row, else the selected one, else the first. */
function sync(list) {
  const at = lists.get(list); if (!at) return
  const rows = rowsIn(list)
  const shown = rows.filter(visible)
  if (!shown.includes(at.current)) at.current = shown.find((r) => r.matches('.q-item--active, [aria-selected="true"]')) || shown[0] || null
  for (const row of rows) {
    const stop = stopOf(row)
    setTab(stop, row === at.current ? '0' : '-1')
    if (stop !== row && row.hasAttribute('tabindex')) setTab(row, '-1')
    // An expansion's header calls itself a button. With a HitButton and other controls inside it can't be one.
    if (stop !== row && (row.getAttribute('role') === 'button' || (row.getAttribute('role') === 'group' && row.matches('.q-expansion-item__container > .q-item')))) { row.setAttribute('role', 'group'); for (const a of ['aria-expanded', 'aria-controls', 'aria-label']) row.removeAttribute(a) }
    for (const c of controlsIn(row)) setTab(c, '-1')
  }
}

function focusRow(list, row) {
  lists.get(list).current = row
  sync(list)
  const stop = stopOf(row)
  stop.focus()
  row.scrollIntoView({ block: 'nearest' })
}

/** For focusReturn: the row at (or nearest to) an index, when the focused one is gone. */
export const rowIndex = (list, el) => rowsIn(list).filter(visible).indexOf(rowOf(el))
export function focusNear(list, i) {
  const rows = rowsIn(list).filter(visible)
  if (!rows.length) return false
  focusRow(list, rows[Math.max(0, Math.min(i, rows.length - 1))])
  return true
}

function onKey(list, e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.target.closest(TEXT)) return
  const inner = e.target.closest('[data-roving]')
  if (inner && inner !== list) return
  const rows = rowsIn(list).filter(visible)
  const row = inner ? rowOf(e.target) : null
  const i = rows.indexOf(row)
  const r = nextRow(e.key, i, rows.length)
  if (r !== null) { e.preventDefault(); e.stopPropagation(); focusRow(list, rows[r]); return }
  if (i < 0) return
  const stop = stopOf(row)
  const controls = controlsIn(row).filter((c) => visible(c) && !c.disabled)
  const c = nextControl(e.key, controls.indexOf(e.target.closest(CONTROL)), controls.length)
  if (c !== null) { e.preventDefault(); e.stopPropagation(); (c < 0 ? stop : controls[c]).focus() } else if (e.key === 'ArrowRight' && row.getAttribute('aria-haspopup')) { e.preventDefault(); row.click() }
}

export const vRoving = {
  mounted(list) {
    list.setAttribute('data-roving', '')
    // Quasar focuses the menu itself when it opens, so in a menu the arrow keys have to work from there too.
    const host = list.closest('.q-menu') || list
    const key = (e) => onKey(list, e)
    const focus = (e) => { const row = rowOf(e.target); if (row && row.closest('[data-roving]') === list && lists.get(list).current !== row) { lists.get(list).current = row; sync(list) } }
    let frame = 0
    const seen = new MutationObserver(() => { frame ||= requestAnimationFrame(() => { frame = 0; sync(list) }) })
    host.addEventListener('keydown', key)
    list.addEventListener('focusin', focus)
    // style and class: an expansion inside the list opened or closed, or another row became the active one.
    seen.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    lists.set(list, { current: null, off() { host.removeEventListener('keydown', key); list.removeEventListener('focusin', focus); seen.disconnect(); cancelAnimationFrame(frame) } })
    sync(list)
  },
  beforeUnmount(list) { lists.get(list)?.off(); lists.delete(list) },
}
