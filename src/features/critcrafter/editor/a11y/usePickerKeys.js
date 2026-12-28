// The keys every picker shares: "/" goes to its search box, arrows move the selection, Enter accepts (see shortcuts.js).
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { pickerKeyOf } from './shortcuts.js'
import { focusNear } from './roving.js'
import { claimFocus } from './pickerFocus.js'

const elOf = (r) => r?.value?.$el || r?.value || null

/**
 * @param {object} o
 * @param {import('vue').Ref} o.search the search q-input
 * @param {import('vue').Ref} [o.list] the listbox (element or component)
 * @param {(d: number) => void} [o.move] moves the selection by d rows. Leave it out for a list that uses v-roving
 * @param {(more: boolean) => void} [o.accept] Enter; `more` for Shift+Enter
 * @param {{ id: string, label: () => string }} [o.listbox] for a q-virtual-scroll: names its inner element, the one that holds the options
 */
export function usePickerKeys({ search, list, move, accept, listbox }) {
  if (listbox) watch(list, () => {
    const el = elOf(list)?.querySelector('.q-virtual-scroll__content')
    if (el) for (const [k, v] of Object.entries({ role: 'listbox', id: listbox.id, 'aria-label': listbox.label() })) el.setAttribute(k, v)
  }, { flush: 'post' })
  const searchBox = () => elOf(search)?.querySelector('input')
  function placeOf(t) {
    if (elOf(search)?.contains(t)) return 'search'
    if (elOf(list)?.contains(t)) return 'list'
    if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return 'text'
    return t.closest?.('button, a[href], [tabindex="0"]') ? 'control' : 'list'
  }
  function onKey(e) {
    // Several pickers can be mounted at once: only the open one, holding the focus, answers.
    const here = searchBox()?.closest('.q-dialog, .q-menu')
    if (e.defaultPrevented || !here || !(here.contains(e.target) || e.target === document.body)) return
    const at = placeOf(e.target)
    const key = pickerKeyOf(e, at)
    if (!key) return
    if (key === 'search') { e.preventDefault(); searchBox()?.focus(); return }
    if (key.startsWith('accept')) { if (accept) { e.preventDefault(); accept(key === 'acceptMore') } return }
    if (!move) { // v-roving has the keys inside the list; Down gets there from the search box, or from the dialog as it opens.
      if (key === 'down' && elOf(list) && !elOf(list).contains(e.target) && focusNear(elOf(list), 0)) e.preventDefault()
      return
    }
    e.preventDefault()
    move({ up: -1, down: 1, first: -Infinity, last: Infinity }[key])
    // The focus follows the selection when it was in the list; from the search box it stays there. On a virtual-scroll list the
    // row arrives a frame or two later (and the list takes the focus back while it re-renders), so it is asked for until it stays.
    if (at === 'list') nextTick(() => claimFocus(() => elOf(list)?.querySelector('[aria-selected="true"]')))
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}
