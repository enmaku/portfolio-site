// #1026: a picker's list moves its selection with the arrows, Home and End, and the focus follows the selection. On a
// q-virtual-scroll the row the selection jumped to is not there yet, and the jump makes Quasar take the focus back for the list
// itself while it re-renders (use-virtual-scroll's focusout guard). So the row is focused once the list has rendered it, and again
// if the list kept the focus instead.
const TRIES = 20

/**
 * Focuses the row `row()` finds, one frame at a time, until it holds the focus. `row` is a getter: the row it finds changes.
 * @param {() => (Element | null | undefined)} row
 * @param {{ doc?: Document, frame?: (cb: () => void) => void, tries?: number }} [o]
 */
export function claimFocus(row, { doc = document, frame = requestAnimationFrame, tries = TRIES } = {}) {
  const attempt = (left) => {
    const el = row()
    if (el) {
      el.focus({ preventScroll: true })
      if (doc.activeElement === el) return
    }
    if (left > 1) frame(() => attempt(left - 1))
  }
  attempt(tries)
}
