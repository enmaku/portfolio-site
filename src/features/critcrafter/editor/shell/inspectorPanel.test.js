// The Breakdown's lines are read as a sentence, so a line's type and its "doesn't stack" note wrap with its label (#883).
// Parsed from the template, like the a11y audit: what matters is the markup's nesting, not a value.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const ELEMENT = 1
const INTERPOLATION = 5

const src = readFileSync(fileURLToPath(new URL('InspectorPanel.vue', import.meta.url)), 'utf8')
const template = parse(src.slice(src.indexOf('<template>') + 10, src.lastIndexOf('</template>'))).children
const descendants = (n) => (n.children || []).flatMap((c) => [c, ...descendants(c)])
const elements = template.flatMap((n) => (n.type === ELEMENT ? [n, ...descendants(n).filter((c) => c.type === ELEMENT)] : []))
const loops = (n, over) => n.props.some((p) => p.type === 7 && p.name === 'for' && String(p.exp?.content).includes(over))
const interpolation = (c, word) => c.type === INTERPOLATION && String(c.content.content).trim() === word
/** Whether `n` renders the words `{{ word }}`, at any depth. */
const says = (n, word) => descendants(n).some((c) => interpolation(c, word))

test("a Breakdown line's type and doesn't-stack note share the label's text flow", () => {
  const line = elements.find((n) => loops(n, 'row.lines'))
  assert.ok(line, 'no line in the Breakdown is drawn')
  const label = elements.find((n) => (n.children || []).some((c) => interpolation(c, 'l.label')))
  assert.ok(label, 'a line has no label of its own')
  assert.equal(label.tag, 'span', 'a label is words, not a box: <span>')
  // The type and the note are words after the label, so they belong to the label's own text flow. Their own flex child
  // would wrap beside it as a second ragged column.
  assert.ok(says(label, 'l.type'), 'the type a condition puts on the label is part of its sentence')
  assert.ok(says(label, 'l.note'), "the doesn't-stack note is part of its sentence, not a column beside it")
})
