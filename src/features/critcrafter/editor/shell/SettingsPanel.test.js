// The locked rule's reason has to be readable without a pointer (#988): a disabled switch is out of the tab order and a tooltip
// needs a hover. The caption it points at lives on the row of the rule that locks it, so the locked row keeps its height (#673).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const SRC = readFileSync(fileURLToPath(new URL('./SettingsPanel.vue', import.meta.url)), 'utf8')
const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5

const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.exp?.content }
const has = (n, name) => !!attr(n, name)
// `v-if` is a directive (`if`), not an attribute.
const when = (n) => n.props.find((p) => p.type === 7 && p.name === 'if')?.exp?.content || ''
// A q-item-label's caption is the `caption` prop, not a class.
const caption = (n) => n.tag === 'q-item-label' && has(n, 'caption')
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const all = (n) => kids(n).flatMap((c) => [c, ...all(c)])
const inside = (n, tag) => { for (const c of kids(n)) { if (c.tag === tag || inside(c, tag)) return true } return false }
const text = (n) => (n.children || []).map((c) => (c.type === TEXT ? c.content : c.type === INTERPOLATION ? '' : '')).join('')

const body = SRC.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const nodes = parse(body).children.filter((c) => c.type === ELEMENT).flatMap(all)

test('the reason Weightless coins is locked is visible text on the No bulk tracking row, not just a tooltip', () => {
  const captions = nodes.filter(caption)
  const reason = captions.filter((n) => /Weightless coins/.test(text(n)) && /\boff\b/i.test(text(n)))
  assert.equal(reason.length, 1, 'one caption names the lock')
  const [named] = reason
  assert.ok(!inside(named, 'q-tooltip'), 'the reason is not inside a tooltip')
  // It belongs to the No bulk tracking row's condition: the lock is what No bulk tracking being on causes.
  assert.match(when(named), /'noBulk'/)
  assert.match(when(named), /on\(r\)/)
})

test('the switches describe themselves with that caption, so a screen reader hears the reason on the control', () => {
  const reason = nodes.find((n) => caption(n) && /Weightless coins/.test(text(n)) && /\boff\b/i.test(text(n)))
  const id = value(reason, 'id')
  assert.ok(id, 'the caption has an id')
  // The rule switches are one q-toggle rendered from r.
  const switches = nodes.filter((n) => n.tag === 'q-toggle')
  assert.equal(switches.length, 1, 'one switch per rule row, rendered from r')
  assert.equal(value(switches[0], 'aria-describedby'), 'describedBy(r)')
  // The helper names the same caption, for the locked switch and for the row that locks it.
  const helper = SRC.match(/const describedBy = .*$/m)?.[0] || ''
  assert.ok(helper.includes(`'${id}'`), `describedBy() points at ${id}`)
  assert.match(helper, /locked\(r\)/)
  assert.match(helper, /'noBulk'/)
})

test('a Viewer link with no variant rule on says so, not a sentence above an empty list (#996)', () => {
  // The heading and "The rules this character uses." used to be followed by nothing at all.
  const line = nodes.find((n) => /^No variant rules\.$/.test(text(n).trim()))
  assert.ok(line, 'the section has a line for no rules')
  assert.ok(!inside(line, 'q-tooltip'), 'it is visible text, not a tooltip')
  assert.match(when(line), /\bro\b/, 'a Viewer link is the case that shows it')
  assert.match(when(line), /!visible\.length/, 'it shows when the list would have no row')
  // The sentence describing the rules is the other branch, so a reader never sees the two together.
  const described = body.split('\n').find((l) => l.includes("'The rules this character uses.'"))
  assert.ok(described, 'the describing sentence is still there')
  assert.match(described, /v-else/, 'it is the else branch of the no-rules line')
  // And the list itself renders nothing when there is nothing to list.
  const list = nodes.filter((n) => n.tag === 'q-list')
  assert.equal(list.length, 1, 'one list of rules')
  assert.match(when(list[0]), /visible\.length/)
})

test('the Untrained buttons are named after themselves, not the row label around them (#982)', () => {
  const toggles = nodes.filter((n) => n.tag === 'q-btn-toggle')
  assert.equal(toggles.length, 1, 'one Untrained toggle')
  // The row is a <label>, so the browser names its first labelable control (the −2 button) with the whole row's text.
  const row = nodes.find((n) => n.tag === 'q-item' && /label/.test(value(n, 'tag') || ''))
  assert.ok(row && inside(row, 'q-btn-toggle'), 'the toggle sits inside the label-wrapped row')
  const options = new Function(`return ${value(toggles[0], 'options')}`)()
  assert.deepEqual(options.map((o) => o.label), ['−2 (GM Core)', '+0 (as Pathbuilder)'])
  for (const o of options) assert.equal(o.attrs?.['aria-label'], o.label, `${o.label} names its own button`)
})
