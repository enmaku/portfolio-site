// #886 (F-gear-01): the Gear tab's Bulk card reads out the carried Bulk and the limits as words, and the bar names its value,
// so none of it is behind a mouse hover. The template check reads GearSummary.vue the way a11y/audit.test.js does.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import { parse as parseTemplate } from '@vue/compiler-dom'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openPreset } from '../store/index.js'
import { bulk } from './gear.js'
import { bulkText, bulkWords } from './gearData.js'

const SRC = readFileSync(fileURLToPath(new URL('GearSummary.vue', import.meta.url)), 'utf8')
const ELEMENT = 1, TEXT = 2, INTERPOLATION = 5
const ROOT = parseTemplate(parse(SRC).descriptor.template.content)
const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const value = (n, name) => { const a = attr(n, name); return a?.type === 7 ? a.exp.content : a?.value?.content }
const all = (n) => (n.children || []).filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...all(c)])
/** The words on the card: everything but what only shows on hover. */
const shown = (n) => (n.children || []).map((c) => (c.type === TEXT ? c.content : c.type === INTERPOLATION ? c.content.content : c.type === ELEMENT && c.tag !== 'q-tooltip' ? shown(c) : '')).join(' ')

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => { openPreset('levelup', 'Pip') })

test('the carried Bulk, the encumbered limit and the maximum are written on the card, not only on hover', () => {
  assert.match(shown(ROOT), /\bbulkSay\b/)
})

test('the Bulk bar is a meter named "Bulk carried", with the carried Bulk as its value and the words as its text', () => {
  const meter = all(ROOT).find((n) => value(n, 'role') === 'meter')
  assert.ok(meter, 'the Bulk bar should be role="meter"')
  assert.deepEqual([value(meter, 'aria-label'), value(meter, 'aria-valuemin'), value(meter, 'aria-valuemax'), value(meter, 'aria-valuenow'), value(meter, 'aria-valuetext')], ['Bulk carried', '0', 'bulk.max', 'bulk.total', 'bulkSay'])
})

test('bulkWords says the carried Bulk, where Encumbered starts and the maximum, and the state when it is reached', () => {
  assert.equal(bulkWords({ total: 4.25, enc: 7, max: 10 }), '4.3 Bulk carried · encumbered over 7 · maximum 10')
  assert.equal(bulkWords({ total: 7, enc: 7, max: 10, encumbered: true }), '7 Bulk carried · encumbered over 7 · maximum 10 · encumbered')
  assert.equal(bulkWords({ total: 12.04, enc: 7, max: 10, encumbered: true, overMax: true }), "12 Bulk carried · encumbered over 7 · maximum 10 · over your maximum: you can't carry this much")
})

test('the words on the card are the store’s carried Bulk against the character’s limits', () => {
  const b = bulk.value
  assert.deepEqual([b.total > 0, b.enc, b.max], [true, 5, 10])
  assert.equal(bulkWords(b), `${bulkText(b.total)} Bulk carried · encumbered over 5 · maximum 10`)
})
