// The keys every picker shares: "/" goes to its search box, arrows move the selection, Enter accepts (see shortcuts.js).
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { pickerKeyOf } from './shortcuts.js'
import { focusNear } from './roving.js'

const elOf = (r) => r?.value?.$el || r?.value || null

/**
 * @param {object} o
 * @param {import('vue').Ref} o.search the search q-input
 * @param {import('vue').Ref} [o.list] the listbox (element or component)
 * @param {(d: number) => void} [o.move] moves the selection by d rows. Leave it out for a list that uses v-roving
 * @param {(more: boolean) => void} [o.accept] Enter; `more` for Shift+Enter
 */
export function usePickerKeys({ search, list, move, accept }) {
  function placeOf(t) {
    if (elOf(search)?.contains(t)) return 'search'
    if (elOf(list)?.contains(t)) return 'list'
    if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return 'text'
    return t.closest?.('button, a[href], [tabindex="0"]') ? 'control' : 'list'
  }
  function onKey(e) {
    if (e.defaultPrevented) return
    const at = placeOf(e.target)
    const key = pickerKeyOf(e, at)
    if (!key) return
    if (key === 'search') { e.preventDefault(); search.value?.focus(); return }
    if (key.startsWith('accept')) { if (accept) { e.preventDefault(); accept(key === 'acceptMore') } return }
    if (!move) { if (at === 'search' && key === 'down' && elOf(list) && focusNear(elOf(list), 0)) e.preventDefault(); return }
    e.preventDefault()
    move({ up: -1, down: 1, first: -Infinity, last: Infinity }[key])
    // The focus follows the selection when it was in the list; from the search box it stays there.
    if (at === 'list') nextTick(() => requestAnimationFrame(() => elOf(list)?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true })))
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}
