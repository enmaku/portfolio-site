// #1022 (F-a11y-06): Quasar names a q-expansion-item's header "Collapse \"Choices\"" through aria-label, which drops
// the visible "N to choose" caption (axe label-content-name-mismatch). The header's name must include its visible text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const SRC = readFileSync(fileURLToPath(new URL('PetsTab.vue', import.meta.url)), 'utf8')
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const ROOT = parse(SRC)
const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.type === 7 ? a.exp?.content : undefined }
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
const evalExpr = (exp, todo) => new Function('todo', 'p', `return (${exp})`)(todo, { id: 'pet' })

const header = all(ROOT).find((n) => n.tag === 'q-expansion-item' && value(n, 'label') === 'Choices')

test('the Choices header is named by its visible label and pending count', () => {
  assert.ok(header, 'no Choices expansion item')
  const name = value(header, 'toggle-aria-label')
  assert.ok(name, `line ${header.loc.start.line}: q-expansion-item has no toggle-aria-label, so Quasar names it 'Collapse "Choices"'`)
  for (const n of [0, 4]) {
    const todo = () => n
    const caption = evalExpr(value(header, 'caption'), todo)
    const spoken = evalExpr(name, todo)
    assert.match(spoken, /Choices/, `name for ${n}: ${spoken}`)
    // axe joins the header's text nodes with nothing at all, so the label and caption must bring the space between them.
    const words = (t) => t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    assert.ok(words(spoken).includes(words('Choices' + caption)), `name for ${n} does not contain the visible text "Choices${caption}": ${spoken}`)
  }
})
