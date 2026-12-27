// #1018: a q-select names Quasar's q-menu the listbox and puts Quasar's virtual-scroll wrapper (tabindex="-1") between it and its
// options, so axe reports a focusable child a listbox may not have (aria-required-children). The listbox moves onto the element
// that holds the options, as the editor's own pickers do (usePickerKeys), and the id aria-controls points at goes with it. Only
// the resting structure changes: arrows, Enter and the menu itself stay Quasar's.

/**
 * Gives the open menu of a q-select, found from the select's root element, a listbox made of its options.
 * @param {Element} selectRoot the q-select's root element (`$el`)
 * @returns {Element | null} the element now named the listbox, or null when there was nothing to move
 */
export function tidySelectListbox(selectRoot) {
  const id = selectRoot?.querySelector?.('[role="combobox"]')?.getAttribute('aria-controls')
  const menu = id ? selectRoot.ownerDocument?.getElementById(id) : null
  if (menu?.getAttribute('role') !== 'listbox') return null
  const holder = menu.querySelector('.q-virtual-scroll__content')
  if (holder === null) return null
  const multi = menu.getAttribute('aria-multiselectable')
  menu.removeAttribute('role')
  menu.removeAttribute('id')
  menu.removeAttribute('aria-multiselectable')
  holder.setAttribute('id', id)
  holder.setAttribute('role', 'listbox')
  if (multi !== null) holder.setAttribute('aria-multiselectable', multi)
  return holder
}
