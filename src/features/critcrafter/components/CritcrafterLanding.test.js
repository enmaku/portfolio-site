// F-secondary-07 (#1013): the Recent chip must be announced as a button, not a focusable div.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-dom'

const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => p.type === 6 && p.name === name)
const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])])

const landing = readFileSync(new URL('./CritcrafterLanding.vue', import.meta.url), 'utf8')
const body = landing.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const template = parse(body).children

test('the Recent chip is a control with the button role', () => {
  const recent = walk(template).find((n) => n.type === ELEMENT && attr(n, 'data-testid')?.value?.content === 'cc-recent')
  assert.ok(recent, 'the landing has a Recent row')
  const chip = walk(recent.children).find((n) => n.type === ELEMENT && (n.tag === 'q-chip' || n.tag === 'ChipBtn'))
  assert.ok(chip, 'the Recent row has a chip')
  if (chip.tag === 'ChipBtn') {
    const chipBtn = readFileSync(new URL('../editor/a11y/ChipBtn.vue', import.meta.url), 'utf8')
    assert.match(chipBtn, /<q-chip[^>]*\brole="button"/)
  } else {
    assert.equal(attr(chip, 'role')?.value?.content, 'button', 'the Recent q-chip has role="button"')
  }
})
