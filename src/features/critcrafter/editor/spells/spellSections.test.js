// #1023 (F-a11y-07): prepared spell rows were role="button" q-items with the "Read <spell>" button nested inside
// (axe nested-interactive); the row's name swallowed the inner button. The prepare toggle and Read are separate controls.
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
const sections = (row) => (row.children || []).filter((c) => c.type === ELEMENT && c.tag === 'q-item-section')
const has = (n, tag) => all(n).some((x) => x.tag === tag)
const evalExpr = (exp, vars) => new Function(...Object.keys(vars), `return (${exp})`)(...Object.values(vars))

const prepared = all(ROOT).find((n) => n.tag === 'q-btn-dropdown' && value(n, 'label') === 'Prepared')

test('the Prepared drop-down is named by its visible label', () => {
  assert.ok(prepared, 'no Prepared q-btn-dropdown')
  const name = value(prepared, 'toggle-aria-label')
  assert.ok(name, `line ${prepared.loc.start.line}: q-btn-dropdown has no toggle-aria-label`)
  const labelAttr = attr(prepared, 'label')
  const visible = labelAttr?.type === 6 ? labelAttr.value.content : evalExpr(value(prepared, 'label'), { r: 1 })
  for (const r of [1, 2, 3]) {
    const spoken = evalExpr(name, { r })
    assert.ok(spoken.includes(visible), `rank ${r}: accessible name "${spoken}" drops the visible label "${visible}"`)
  }
})

// The prepared rows: the spellbook's names and the extra prepared ones. All are click-to-prepare in play mode.
const rows = all(ROOT).filter((n) => n.tag === 'q-item' && value(n, 'clickable') === '!edit')

test('prepared spell rows are groups with the prepare and Read controls as separate buttons', () => {
  assert.equal(rows.length, 3, 'expected the spellbook row and the two extra-prepared rows')
  for (const row of rows) {
    const line = row.loc.start.line
    assert.ok(row.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'click'), `line ${line}: the row no longer toggles preparation on click`)
    const role = evalExpr(value(row, 'role'), { edit: false })
    assert.equal(role, 'group', `line ${line}: the row is role="${role}", so the Read button inside it is nested interactive content`)
    assert.equal(value(row, 'tabindex'), '-1', `line ${line}: the clickable row needs tabindex="-1" so the HitButton is its one Tab stop`)
    const hit = all(row).find((n) => n.tag === 'HitButton')
    const read = all(row).find((n) => n.tag === 'ReadButton')
    assert.ok(hit, `line ${line}: no HitButton for the row's prepare control`)
    assert.ok(read, `line ${line}: no ReadButton`)
    const hitSection = sections(row).find((s) => has(s, 'HitButton'))
    const readSection = sections(row).find((s) => has(s, 'ReadButton'))
    assert.ok(hitSection && readSection && hitSection !== readSection, `line ${line}: the prepare and Read controls must sit in separate q-item-sections`)
  }
})

test('the prepare toggle keeps its pressed state on its own button, not on the row', () => {
  for (const row of rows) {
    const line = row.loc.start.line
    assert.equal(attr(row, 'aria-pressed'), undefined, `line ${line}: the row is no longer the toggle, so aria-pressed belongs on the HitButton`)
    const hit = all(row).find((n) => n.tag === 'HitButton')
    assert.ok(hit && attr(hit, 'aria-pressed'), `line ${line}: the HitButton has no aria-pressed`)
    const pressed = evalExpr(value(hit, 'aria-pressed'), { edit: false, isPrepared: () => true, c: {}, n: 'Harm' })
    assert.equal(pressed, true, `line ${line}: aria-pressed evaluated to ${pressed} for a prepared spell`)
  }
})
