// #1027 (F-a11y-11): at 200% zoom the reference pane was squeezed into the last 124px, so Weapons, Gear, Spells, Feats,
// Actions and Details could not be read (WCAG 1.4.4). It now wraps under the sheet when there is no room beside it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'
import { layoutFor, refWidth, PLAN_W, SHEET_W, REF_MIN, SPLIT_AT, ROW_AT } from './layout.js'

const SRC = readFileSync(fileURLToPath(new URL('EditorLayout.vue', import.meta.url)), 'utf8')
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
const ELEMENT = 1
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.type === 7 ? a.exp?.content : undefined }
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const all = (n) => kids(n).flatMap((c) => [c, ...all(c)])
const cls = (n) => (value(n, 'class') || '').split(/\s+/)

test('200% zoom on a desktop window wraps the reference pane under the sheet', () => {
  assert.equal(layoutFor(960), 'stacked', '960x540 is a 1920x1080 window at 200% zoom')
  assert.equal(layoutFor(964), 'stacked')
  assert.ok(refWidth(960) >= REF_MIN, `the stacked pane gets ${refWidth(960)}px of the 960`)
  assert.equal(refWidth(960), 960 - PLAN_W)
})

test('a 150% window keeps the arrangement it has', () => {
  // 1280x720 was usable before this change: both tab sets merged into one column beside the sheet.
  assert.equal(layoutFor(1280), 'row')
  assert.ok(refWidth(1280) >= REF_MIN)
  assert.equal(refWidth(1280), 1280 - PLAN_W - SHEET_W)
})

test('wide screens still split the reference panel in two', () => {
  assert.equal(layoutFor(SPLIT_AT), 'split')
  assert.equal(refWidth(SPLIT_AT), 382, 'the narrowest a split column gets is what REF_MIN was chosen from')
  assert.ok(refWidth(SPLIT_AT) >= REF_MIN)
})

test('every arrangement gives a reference column the room to be read', () => {
  for (const viewport of [ROW_AT, 1240, 1440, 1600, 1920, 2560]) {
    const layout = layoutFor(viewport)
    assert.ok(refWidth(viewport, layout) >= REF_MIN, `${viewport} in ${layout}: ${refWidth(viewport)}px`)
  }
})

test('the stacked page puts the reference pane under the sheet and scrolls as one', () => {
  const tree = parse(SRC)
  const page = all(tree).find((c) => c.tag === 'q-page')
  assert.ok(page, 'no q-page')
  assert.match(value(page, 'class') || '', /stacked/, 'the page does not switch on the stacked arrangement')
  const pane = all(page).find((c) => cls(c).includes('cc-stack'))
  assert.ok(pane, `line ${page.loc.start.line}: the stacked page has no single scroll area for the sheet and the reference pane`)
  const stack = all(pane).find((d) => cls(d).includes('cc-stack-rows'))
  assert.ok(stack, 'the pane does not put its rows in a wrapper')
  const [sheet, refs] = kids(stack)
  assert.equal(sheet?.tag, 'SheetPane', 'the sheet is not the first row of the stacked page')
  assert.equal(refs?.tag, 'RefTabs', 'the reference pane does not follow the sheet')
  assert.ok(attr(refs, 'flow'), 'the stacked reference pane needs flow, or its own scroll area hides its height')
})
