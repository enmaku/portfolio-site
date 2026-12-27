// #888: a level-20 purse (112,000 gp) is ordinary wealth, so a coin box must show six digits whole. `ch` is the width of a
// digit in the field's own font, so the box is sized in digits plus its left padding, and stays small for small amounts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const css = read('../editor.css').replace(/\/\*[\s\S]*?\*\//g, '')
const ELEMENT = 1

const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
const summary = read('./GearSummary.vue').replace(/<script[\s\S]*?<\/script>/, '')
const boxes = all(parse(summary)).filter((n) => n.tag === 'q-input' && attr(n, 'input-class')?.value?.content === 'ep-coin-input')

/** Every declaration the stylesheet makes for a selector, joined. */
const declarations = (selector) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, sels]) => sels.split(',').some((s) => s.trim() === selector))
  .map(([, , body]) => body).join(';')

test('the coin boxes wear the class that sizes them', () => {
  assert.ok(boxes.length, 'no q-input in GearSummary.vue has input-class="ep-coin-input"')
})

test('a coin box is wide enough for six digits and its padding', () => {
  const style = (name) => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(declarations('.ep-coin-input'))?.[1].trim()
  const size = /^calc\(\s*([\d.]+)ch\s*\+\s*([\d.]+)px\s*\)$/.exec(style('width') || '')
  assert.ok(size, `.ep-coin-input needs width: calc(<digits>ch + <padding>px); it has ${style('width')}`)
  const [digits, padding] = [Number(size[1]), Number(size[2])]
  assert.ok(digits >= 6, `six digits must fit, the box is ${digits} digits wide`)
  assert.ok(padding >= Number((/(?:^|;)\s*padding-left\s*:\s*([\d.]+)px/.exec(declarations('.ep-coin-input'))?.[1] || 0)),
    'the width must also cover the box’s left padding')
})
