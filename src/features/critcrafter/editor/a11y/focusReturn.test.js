// #989: Tab stays inside the open dialog. Quasar's own trap leaves it at the ends, and waits while anything is in transition.
import assert from 'node:assert/strict'
import test from 'node:test'
import { startFocusReturn } from './focusReturn.js'

/** A page with a control behind a dialog of three controls, and just enough DOM to run the focus keeper. */
function page(t) {
  const globals = { window: globalThis.window, MutationObserver: globalThis.MutationObserver }
  globalThis.window = { addEventListener() {}, removeEventListener() {} }
  globalThis.MutationObserver = class { observe() {} disconnect() {} }
  const on = {}
  const doc = { body: {}, addEventListener: (k, f) => { on[k] = f }, removeEventListener() {} }
  const el = (name, extra = {}) => ({ name, tabIndex: 0, getClientRects: () => [{}], closest: () => null, focus() { doc.activeElement = this }, ...extra })
  const controls = [el('close'), el('switch'), el('link')]
  const hidden = [el('unfocusable', { tabIndex: -1 }), el('disabled', { disabled: true }), el('unshown', { getClientRects: () => [] })]
  const inner = el('inner', { tabIndex: -1, querySelectorAll: () => [...hidden, ...controls, ...hidden] })
  const dialog = { classList: ['q-dialog'], querySelector: () => inner, contains: (x) => x === inner || controls.includes(x) }
  let open = [dialog]
  doc.querySelectorAll = () => open
  const stop = startFocusReturn(doc)
  t.after(() => { stop(); Object.assign(globalThis, globals) })
  /** Presses Tab from `from`; returns where the focus was put, or 'browser' when the key was left alone. */
  const tab = (from, shiftKey = false) => {
    doc.activeElement = from
    let prevented = false
    on.keydown({ key: 'Tab', code: 'Tab', shiftKey, preventDefault: () => { prevented = true } })
    return prevented ? doc.activeElement.name : 'browser'
  }
  return { doc, el, inner, tab, shut: () => { open = [] }, close: controls[0], sw: controls[1], link: controls[2] }
}

test('Tab with the focus behind the dialog goes into it', (t) => {
  const p = page(t)
  assert.equal(p.tab(p.doc.body), 'close')
  assert.equal(p.tab(p.el('level up')), 'close')
  assert.equal(p.tab(p.doc.body, true), 'link')
})

test('Tab wraps at both ends of the dialog and is otherwise left to the browser', (t) => {
  const p = page(t)
  assert.equal(p.tab(p.link), 'close')
  assert.equal(p.tab(p.close, true), 'link')
  assert.equal(p.tab(p.inner, true), 'link')
  assert.equal(p.tab(p.inner), 'browser')
  assert.equal(p.tab(p.close), 'browser')
  assert.equal(p.tab(p.sw), 'browser')
  assert.equal(p.tab(p.sw, true), 'browser')
})

test('a menu opened from the dialog keeps its own Tab, and a page with no dialog is left alone', (t) => {
  const p = page(t)
  assert.equal(p.tab(p.el('menu item', { closest: (q) => (q === '.q-menu' ? {} : null) })), 'browser')
  p.shut()
  assert.equal(p.tab(p.doc.body), 'browser')
})
