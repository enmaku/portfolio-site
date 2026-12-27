// Reads the character viewer's tappable rows and topper and fails where one control sits inside another
// (F-secondary-05, #1011). A row that opens a detail is one control: a real <button> holding its name, with the
// row's own controls (hold, raise, the usage box, the HP max breakdown) beside it rather than inside it. A
// control inside a control is invalid ARIA, and the outer name swallows the inner control's text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5
/** The gear row component, the topper it is pinned under, and the screen that fills the row's slots. */
const FILES = ['components/CritcrafterEntryRow.vue', 'components/CritcrafterTopper.vue', 'screens/GearScreen.vue']
/** Roles a screen reader treats as a control. */
const CONTROL_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'tab'])
const CONTROL_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'q-btn', 'q-item', 'q-tab'])
/** Components in these templates that render a control of their own. */
const CONTROL_COMPONENTS = new Set(['StatNumber', 'CritcrafterUsageBoxes'])

const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.exp?.content }
const onclick = (n) => n.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'click' && p.exp)
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const inside = (n) => kids(n).flatMap((c) => [c, ...inside(c)])
// A `<slot>` counts as a control: the screen that uses the row fills it with the row's own buttons.
const control = (n) => CONTROL_TAGS.has(n.tag) || CONTROL_COMPONENTS.has(n.tag) || CONTROL_ROLES.has(value(n, 'role')) || n.tag === 'slot'
/** Visible words inside a control: its accessible name when it has no label. Tooltips and icons don't count. */
const words = (n) => (n.children || []).some((c) => (c.type === TEXT ? !!c.content.trim() : c.type === INTERPOLATION ? true : c.type === ELEMENT && !['q-tooltip', 'q-menu', 'q-icon'].includes(c.tag) && words(c)))

function problems(n, outer = null) {
  const out = []
  const say = (what) => out.push(`${n.loc.start.line}: <${n.tag}> ${what}`)
  const below = inside(n)
  if (control(n) && outer) say(`is a control inside <${outer.tag}> at line ${outer.loc.start.line}: give the outer block no role and keep this one beside it`)
  if (onclick(n) && !control(n) && !below.some(control)) say('is clicked but holds no control: its keyboard way in is a real <button>')
  if (n.tag === 'button' && !attr(n, 'aria-label') && !words(n)) say('has no name: aria-label')
  return [...out, ...kids(n).flatMap((c) => problems(c, control(n) ? n : outer))]
}

test('there are templates to check', () => assert.ok(FILES.length > 0))
for (const file of FILES) {
  test(`${file}: no control inside a control, and every clicked block has one`, () => {
    const src = readFileSync(ROOT + file, 'utf8')
    const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
    const found = parse(body).children.filter((c) => c.type === ELEMENT).flatMap((c) => problems(c))
    assert.deepEqual(found, [], `\n${found.map((x) => `${file}:${x}`).join('\n')}\n`)
  })
}

// F-secondary-06 (#1012): activating a row's own control with Enter or Space must not also open the row's
// detail sheet. The card opens detail on click, so every control in the row's slots stops the click and the
// Enter/Space keyup (a native button fires click on Enter keydown and Space keyup; Quasar rows answer keyup).
const ROW_CONTROLS = { StatNumber: 'detail/StatNumber.vue', CritcrafterUsageBoxes: 'components/CritcrafterUsageBoxes.vue' }
const handlers = (n, event) => n.props.filter((p) => p.type === 7 && p.name === 'on' && p.arg?.content === event)
const modifiers = (p) => (p.modifiers || []).map((m) => m.content)
const stops = (n, event, key) =>
  handlers(n, event).some((p) => {
    const m = modifiers(p)
    const keyed = m.some((x) => x === 'enter' || x === 'space')
    return m.includes('stop') && (!key || !keyed || m.includes(key))
  })
const elements = (file) => {
  const body = readFileSync(ROOT + file, 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
  return parse(body).children.filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...inside(c)])
}
const stopsRowOpen = (n, where) => {
  assert.ok(stops(n, 'click'), `${where}: stop the click so it does not open the row`)
  assert.ok(stops(n, 'keyup', 'enter'), `${where}: stop Enter keyup so it does not open the row`)
  assert.ok(stops(n, 'keyup', 'space'), `${where}: stop Space keyup so it does not open the row`)
}

test('gear row controls stop click and Enter/Space keyup before the row', () => {
  const row = elements('components/CritcrafterEntryRow.vue').find((n) => value(n, 'data-testid') === 'cc-entry-row')
  assert.ok(row, 'the entry row has its card')
  for (const event of ['keydown', 'keyup']) {
    assert.equal(handlers(row, event).length, 0, `the row card has no ${event} handler; the name button is its keyboard way in`)
  }
  const rows = elements('screens/GearScreen.vue').filter((n) => n.tag === 'CritcrafterEntryRow')
  assert.ok(rows.length > 0, 'the gear screen uses the entry row')
  for (const n of rows.flatMap((r) => inside(r)).filter((c) => c.tag === 'button' || ROW_CONTROLS[c.tag])) {
    if (ROW_CONTROLS[n.tag]) {
      const buttons = elements(ROW_CONTROLS[n.tag]).filter((c) => c.tag === 'button')
      assert.ok(buttons.length > 0, `${n.tag} renders a button`)
      for (const b of buttons) stopsRowOpen(b, ROW_CONTROLS[n.tag])
    } else stopsRowOpen(n, `GearScreen.vue:${n.loc.start.line}`)
  }
})
