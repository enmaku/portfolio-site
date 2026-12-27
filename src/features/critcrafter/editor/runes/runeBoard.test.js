// #1025 (F-a11y-09): a filled fundamental rune tile's aria-label replaces the tile's visible text, so axe reports
// label-content-name-mismatch (WCAG 2.5.3) unless the name opens with the words the tile shows. axe joins the tile's text
// nodes with nothing at all (visibleVirtual), so a title and an effect in two adjacent blocks read as one word
// ("lesser reinforcinghardness 3 hp 52") and no name can name them: the tile must emit a space between the two. This renders
// runes/RuneTile.vue and tokenizes its visible text the way axe's check does, against the name RuneBoard gives it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile, parse } from '@vue/compiler-dom'
import { parse as parseSfc } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { fundFx, runeName } from './runes.js'

rules.bundle.value = await loadBundleFromDisk()

const src = (file) => readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8')
const ROOT = parse(src('./RuneBoard.vue').replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' ')))
const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.type === 7 ? a.exp?.content : undefined }
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
// The board's own helpers, for a tile with a menu and a rune that is not built in.
const ev = (exp, k, slot, it) => new Function('k', 'slot', 'it', 'runeName', 'hasMenu', 'fundSub', `return (${exp})`)(k, slot, it, runeName, () => true, (s) => fundFx(k, s, it.runes[s]))

const tile = all(ROOT).find((n) => n.tag === 'RuneTile' && attr(n, 'menu'))

// RuneTile as it renders: its own template, compiled with Vue's whitespace handling, so the text nodes are a browser's.
const RENDER = new Function('Vue', compile(parseSfc(src('./RuneTile.vue'), { filename: 'RuneTile.vue' }).descriptor.template.content, {
  mode: 'function', prefixIdentifiers: true, onError: (e) => { throw e },
}).code)(Vue)
const Tile = { props: { menu: Boolean, still: Boolean, title: String, sub: String, empty: Boolean, struck: Boolean, note: String, color: String, icon: String }, render: RENDER }

/** The tile's visible text: its text nodes joined with nothing, as axe's visibleVirtual does. */
async function tileText(props) {
  const app = createSSRApp({ render: () => h(Tile, props) })
  app.component('q-icon', { render: () => null }) // an icon glyph is a ligature: axe ignores it in this check
  const html = await renderToString(app)
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '').toLowerCase()
}

const unparen = (s) => { let before; do { before = s; s = s.replace(/\([^()]*\)/g, '') } while (s !== before); return s }
/** axe's ACT label-in-name words: no parenthetical asides, and anything that is not a letter or a number separates words. */
const words = (s) => unparen(s.toLowerCase()).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
/** Whether the visible words are one contiguous run of the name's words, which is what axe's check asks. */
const named = (name, visible) => {
  const label = words(visible)
  const spoken = words(name)
  return label.length === 0 || spoken.some((_, i) => label.every((w, j) => w === spoken[i + j]))
}

test('a filled fundamental rune tile is named by the visible words it shows', async () => {
  assert.ok(tile, 'no RuneTile with a menu')
  const name = value(tile, 'aria-label')
  assert.ok(name, `line ${tile.loc.start.line}: RuneTile has no aria-label`)
  for (const [k, slot, it] of [
    ['shield', 'reinf', { runes: { reinf: 2 } }],
    ['weapon', 'pot', { runes: { pot: 1 } }],
    ['weapon', 'str', { runes: { str: 2 } }],
    ['armor', 'str', { runes: { str: 1 } }],
  ]) {
    const spoken = ev(name, k, slot, it)
    const title = ev(value(tile, 'title'), k, slot, it)
    const sub = ev(value(tile, 'sub'), k, slot, it)
    const visible = await tileText({ menu: true, color: 'blue-grey', title, sub, 'aria-label': spoken })
    for (const shown of [title, sub].filter(Boolean)) assert.ok(visible.includes(shown.toLowerCase()), `${k}/${slot}: the tile does not render "${shown}"`)
    assert.ok(named(spoken, visible), `${k}/${slot}: aria-label "${spoken}" does not name the tile's visible words "${visible}"`)
  }
})
