// Text colours the stylesheet settles, checked against the surface they sit on (WCAG 2.2 AA 1.4.3, #1019). Only pairs a
// test can name from source belong here; what the browser actually paints stays with the browser suite (#808).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const CSS = readFileSync(new URL('../editor.css', import.meta.url), 'utf8')
const PAGE = readFileSync(new URL('../library/LibraryPage.vue', import.meta.url), 'utf8')

// Quasar's brand greys (quasar/src/css/variables.sass), for the surfaces the editor paints with bg-grey-*.
const BRAND = { 'grey-9': '#424242' }

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const lum = (hex) => rgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

/** The colour a rule gives, with an --ep-* variable resolved to its hex. */
function colorOf(selector) {
  const body = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(CSS)?.[1] || ''
  const declared = /(?:^|;)\s*color:\s*([^;!]+)/.exec(body)?.[1].trim()
  if (!declared) return null
  const name = /^var\((--[\w-]+)\)$/.exec(declared)?.[1]
  return name ? new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(CSS)?.[1] : declared
}

test('the Library selection bar paints its Delete label at 4.5:1 (#1019)', () => {
  // The "N selected" bar is grey-9, which is where the editor's red measured 3.62:1, and its Delete is a flat negative
  // button (Quasar gives that text-negative, which the cascade then paints with the bar's own red).
  assert.match(PAGE, /q-py-sm bg-grey-9 lp-selbar/, 'the selection bar is a grey-9 bar with its own hook')
  assert.match(PAGE, /<q-btn flat no-caps icon="delete" color="negative" label="Delete"/, 'Delete on the bar is still a negative button')
  const color = colorOf('.cc-editor :is(.q-header, .lp-selbar) .text-negative')
  assert.ok(color, 'a rule gives the bar its own, lighter red')
  const ratio = contrast(color, BRAND['grey-9'])
  assert.ok(ratio >= 4.5, `${color} on ${BRAND['grey-9']}: ${ratio.toFixed(2)}`)
})
