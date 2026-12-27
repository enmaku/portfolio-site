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
