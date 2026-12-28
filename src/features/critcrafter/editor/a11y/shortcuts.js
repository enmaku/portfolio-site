// Every keyboard shortcut of the editor (#713), apart from the HP keypad's own keys (shell/HpDialog.vue). Add no others: single
// letters clash with screen readers and voice control.

/** Page-wide: 'save' | 'undo' | 'redo' | null. */
export function shortcutOf(e) {
  if (e.altKey || !(e.ctrlKey || e.metaKey)) return null
  const k = e.key.toLowerCase()
  if (k === 's') return e.shiftKey ? null : 'save'
  if (k === 'z') return e.shiftKey ? 'redo' : 'undo'
  return null
}

const MOVES = { ArrowDown: 'down', ArrowUp: 'up' }
/**
 * In a picker. `at` is where the focus is: 'search' (the picker's search box), 'list', 'text' (another text field) or 'control'
 * (a button, tab or toggle, which keeps its own Enter and arrow keys).
 */
export function pickerKeyOf(e, at) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  if (e.key === '/') return at === 'search' || at === 'text' ? null : 'search'
  if (at !== 'search' && at !== 'list') return null
  if (e.key === 'Enter') return e.shiftKey ? 'acceptMore' : 'accept'
  if (at === 'list' && e.key === 'Home') return 'first'
  if (at === 'list' && e.key === 'End') return 'last'
  return MOVES[e.key] || null
}
