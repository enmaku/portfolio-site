// #1018: what a q-select's open menu looks like to axe, and what the tidy helper makes of it. A fake element tree, enough for
// the selectors the helper uses; the real markup is Quasar's own, and only a browser shows it (e2e/critcrafter-editor).
import test from 'node:test'
import assert from 'node:assert/strict'
import { tidySelectListbox } from './selectListbox.js'

function matches(el, selector) {
  const tag = selector.match(/^[a-z][\w-]*/)
  if (tag && el.tag !== tag[0]) return false
  const classes = (el.getAttribute('class') || '').split(/\s+/)
  for (const [, name] of selector.matchAll(/\.([\w-]+)/g)) if (!classes.includes(name)) return false
  for (const [, name, wanted] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
    if (el.attrs.has(name) === false) return false
    if (wanted !== undefined && el.getAttribute(name) !== wanted) return false
  }
  return true
}
function el(tag, attrs = {}, children = []) {
  const node = {
    tag, attrs: new Map(Object.entries(attrs)), children,
    getAttribute: (k) => (node.attrs.has(k) ? node.attrs.get(k) : null),
    setAttribute: (k, v) => { node.attrs.set(k, String(v)) },
    removeAttribute: (k) => { node.attrs.delete(k) },
    querySelector: (selector) => {
      for (const child of node.children) {
        if (matches(child, selector)) return child
        const found = child.querySelector(selector)
        if (found) return found
      }
      return null
    },
  }
  return node
}

/**
 * The Library's Sort select, its menu open. Quasar's q-menu names itself the listbox and wraps the options in a focusable div; it
 * is teleported out of the select, which only keeps the combobox pointing at it with aria-controls.
 */
function sortSelect(options = ['Last edited', 'Name', 'Level', 'Class']) {
  const items = options.map(() => el('div', { class: 'q-item q-item--clickable', role: 'option', 'aria-selected': 'false' }))
  const holder = el('div', { class: 'q-virtual-scroll__content', tabindex: '-1' }, items)
  const menu = el('div', { class: 'q-menu q-position-engine scroll', role: 'listbox', id: 'f_sort_lb', 'aria-multiselectable': 'false', tabindex: '-1' }, [
    el('div', { class: 'q-virtual-scroll__padding' }),
    holder,
    el('div', { class: 'q-virtual-scroll__padding' }),
  ])
  const root = el('div', { class: 'q-select q-field' }, [el('div', { class: 'q-field__native' }, [el('input', { role: 'combobox', 'aria-controls': 'f_sort_lb' })])])
  const byId = [menu, holder, ...items]
  root.ownerDocument = { getElementById: (id) => byId.find((x) => x.getAttribute('id') === id) || null }
  return { root, menu, holder, items }
}

test('the listbox moves to the element that holds the options', () => {
  const { root, menu, holder, items } = sortSelect()
  assert.equal(tidySelectListbox(root), holder)
  assert.equal(menu.getAttribute('role'), null, 'the q-menu is not a listbox')
  assert.equal(menu.getAttribute('aria-multiselectable'), null)
  assert.equal(menu.getAttribute('id'), null)
  assert.equal(holder.getAttribute('role'), 'listbox')
  assert.equal(holder.getAttribute('aria-multiselectable'), 'false')
  assert.equal(holder.getAttribute('id'), 'f_sort_lb', 'the id aria-controls points at goes with the listbox')
  assert.deepEqual(items.map((i) => i.getAttribute('role')), ['option', 'option', 'option', 'option'])
})

test('only options are left as the listbox\'s children', () => {
  const { root, holder } = sortSelect()
  tidySelectListbox(root)
  assert.deepEqual(holder.children.filter((c) => c.getAttribute('role') !== 'option'), [])
  assert.equal(root.children.some((c) => c.getAttribute('role') === 'listbox'), false, 'not the menu, nor anything between')
})

test('a second pass after a reopen keeps it as the first one left it', () => {
  const { root, holder } = sortSelect()
  tidySelectListbox(root)
  const before = [...holder.attrs]
  assert.equal(tidySelectListbox(root), null)
  assert.deepEqual([...holder.attrs], before)
})

test('a closed menu, or one with no wrapper, is left alone', () => {
  assert.equal(tidySelectListbox(null), null)
  assert.equal(tidySelectListbox(el('div', { class: 'q-select' })), null)
  const { root, menu } = sortSelect()
  menu.children = []
  assert.equal(tidySelectListbox(root), null)
  assert.equal(menu.getAttribute('role'), 'listbox')
})
