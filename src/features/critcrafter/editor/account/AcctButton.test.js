// The avatar's tooltip and menu share one anchor: the tooltip used to stay open over the menu's second line, where the
// address and the sign-in method are (#1003). Parses the template, as a11y/audit.test.js does; the browser suite sees
// the pointer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5

const src = readFileSync(fileURLToPath(new URL('./AcctButton.vue', import.meta.url)), 'utf8')
const script = /<script[\s\S]*?<\/script>/.exec(src)?.[0] ?? ''
const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const inside = (n) => kids(n).flatMap((c) => [c, ...inside(c)])
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.type === 7 && p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.exp?.content }
const directive = (n, name) => n.props.find((p) => p.type === 7 && p.name === name)
const directiveExp = (n, name) => directive(n, name)?.exp?.content
const handlers = (n, event) => n.props.filter((p) => p.type === 7 && p.name === 'on' && p.arg?.content === event && p.exp)

const button = parse(body).children.filter((c) => c.type === ELEMENT).flatMap(inside).find((n) => n.tag === 'q-btn' && kids(n).some((c) => c.tag === 'q-menu'))
const menu = kids(button).find((c) => c.tag === 'q-menu')
const tooltip = kids(button).find((c) => c.tag === 'q-tooltip')
const tooltipText = (tooltip?.children || []).filter((c) => c.type === TEXT || c.type === INTERPOLATION).map((c) => c.content?.content ?? c.content ?? '').join('')

test('the account button is the one with the avatar menu', () => {
  assert.ok(button, 'no <q-btn> holds the account menu')
  assert.ok(menu, 'the account button has no <q-menu>')
})

test('the account button keeps the name the browser suite and screen readers use', () => {
  assert.equal(value(button, 'aria-label'), 'Account')
})

test('the email tooltip does not stay open over the menu', () => {
  assert.ok(tooltip, 'the email tooltip is gone: the button would lose the address on hover')
  assert.match(tooltipText, /acct\.user\.email/, 'the tooltip should still show the address')
  const guard = directiveExp(tooltip, 'if')
  const id = /^!\s*([A-Za-z_$][\w$]*)$/.exec(guard ?? '')?.[1]
  assert.ok(id, `the tooltip is always rendered (v-if is ${guard ?? 'missing'}), so it covers the open menu`)
  assert.match(script, new RegExp(`const ${id} = ref\\(false\\)`), `${id} must be a reactive flag that starts closed`)
  const opens = handlers(menu, 'before-show').map((p) => p.exp.content)
  assert.ok(opens.some((x) => new RegExp(`^${id}\\s*=\\s*true$`).test(x.trim())), `the menu must set ${id} on @before-show, or the tooltip outlives it`)
})
