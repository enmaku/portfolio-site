// #1025 (F-a11y-09): a filled fundamental rune tile's aria-label replaces the tile's visible text, so axe reports
// label-content-name-mismatch (WCAG 2.5.3) when the label drops the visible effect line. It must name what it shows.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { fundFx, runeName } from './runes.js'

rules.bundle.value = await loadBundleFromDisk()

const SRC = readFileSync(fileURLToPath(new URL('./RuneBoard.vue', import.meta.url)), 'utf8')
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const ROOT = parse(SRC)
const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.type === 7 ? a.exp?.content : undefined }
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
const ev = (exp, k, slot, it) => new Function('k', 'slot', 'it', 'runeName', 'fundFx', `return (${exp})`)(k, slot, it, runeName, fundFx)

const tile = all(ROOT).find((n) => n.tag === 'RuneTile' && attr(n, 'menu'))

test('a filled fundamental rune tile is named by its visible name and effect', () => {
  assert.ok(tile, 'no RuneTile with a menu')
  const name = value(tile, 'aria-label')
  assert.ok(name, `line ${tile.loc.start.line}: RuneTile has no aria-label`)
  for (const [k, slot, it] of [
    ['shield', 'reinf', { runes: { reinf: 2 } }],
    ['weapon', 'pot', { runes: { pot: 1 } }],
    ['weapon', 'str', { runes: { str: 2 } }],
    ['armor', 'str', { runes: { str: 1 } }],
  ]) {
    const title = ev(value(tile, 'title'), k, slot, it)
    const sub = ev(value(tile, 'sub'), k, slot, it)
    const spoken = ev(name, k, slot, it)
    assert.ok(spoken.includes(title), `${k}/${slot}: aria-label "${spoken}" drops the visible title "${title}"`)
    if (sub) assert.ok(spoken.includes(sub), `${k}/${slot}: aria-label "${spoken}" drops the visible effect "${sub}"`)
  }
})
