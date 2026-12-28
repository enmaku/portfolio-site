import test from 'node:test'
import assert from 'node:assert/strict'
import { shortcutOf, pickerKeyOf } from './shortcuts.js'

const press = (key, o = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o })

test('Ctrl or Cmd with S, Z and Shift+Z save, undo and redo', () => {
  for (const mod of ['ctrlKey', 'metaKey']) {
    assert.equal(shortcutOf(press('s', { [mod]: true })), 'save')
    assert.equal(shortcutOf(press('z', { [mod]: true })), 'undo')
    assert.equal(shortcutOf(press('Z', { [mod]: true, shiftKey: true })), 'redo')
  }
})

test('nothing else is a shortcut: no bare letters, no other combinations', () => {
  for (const k of ['s', 'z', 'Z', '/', 'd', 'h', 't', '1']) assert.equal(shortcutOf(press(k)), null, k)
  assert.equal(shortcutOf(press('y', { ctrlKey: true })), null)
  assert.equal(shortcutOf(press('S', { ctrlKey: true, shiftKey: true })), null)
  assert.equal(shortcutOf(press('s', { ctrlKey: true, altKey: true })), null)
})

test('in a picker, / goes to the search box unless text is being typed', () => {
  assert.equal(pickerKeyOf(press('/'), 'list'), 'search')
  assert.equal(pickerKeyOf(press('/'), 'control'), 'search')
  assert.equal(pickerKeyOf(press('/'), 'search'), null)
  assert.equal(pickerKeyOf(press('/'), 'text'), null)
})

test('in a picker, arrows and Enter work from the search box and the list, and leave other controls alone', () => {
  for (const at of ['search', 'list']) {
    assert.equal(pickerKeyOf(press('ArrowDown'), at), 'down')
    assert.equal(pickerKeyOf(press('ArrowUp'), at), 'up')
    assert.equal(pickerKeyOf(press('Enter'), at), 'accept')
    assert.equal(pickerKeyOf(press('Enter', { shiftKey: true }), at), 'acceptMore')
  }
  for (const k of ['ArrowDown', 'ArrowUp', 'Enter']) for (const at of ['control', 'text']) assert.equal(pickerKeyOf(press(k), at), null, `${k} on ${at}`)
  assert.equal(pickerKeyOf(press('Home'), 'list'), 'first')
  assert.equal(pickerKeyOf(press('End'), 'list'), 'last')
  assert.equal(pickerKeyOf(press('Home'), 'search'), null)
  assert.equal(pickerKeyOf(press('ArrowDown', { ctrlKey: true }), 'list'), null)
})
