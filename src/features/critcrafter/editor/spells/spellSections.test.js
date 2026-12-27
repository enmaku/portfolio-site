// #1024 (F-a11y-08): the Prepared drop-down's toggle-aria-label replaces its visible "Prepared" label,
// so axe reports label-content-name-mismatch (WCAG 2.5.3). Its accessible name must contain the visible label.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const SRC = readFileSync(fileURLToPath(new URL('./SpellSections.vue', import.meta.url)), 'utf8')
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const ROOT = parse(SRC)
const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.type === 7 ? a.exp?.content : undefined }
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
const evalExpr = (exp, r) => new Function('r', `return (${exp})`)(r)

const prepared = all(ROOT).find((n) => n.tag === 'q-btn-dropdown' && value(n, 'label') === 'Prepared')

test('the Prepared drop-down is named by its visible label', () => {
  assert.ok(prepared, 'no Prepared q-btn-dropdown')
  const name = value(prepared, 'toggle-aria-label')
  assert.ok(name, `line ${prepared.loc.start.line}: q-btn-dropdown has no toggle-aria-label`)
  const labelAttr = attr(prepared, 'label')
  const visible = labelAttr?.type === 6 ? labelAttr.value.content : evalExpr(value(prepared, 'label'), 1)
  for (const r of [1, 2, 3]) {
    const spoken = evalExpr(name, r)
    assert.ok(spoken.includes(visible), `rank ${r}: accessible name "${spoken}" drops the visible label "${visible}"`)
  }
})
