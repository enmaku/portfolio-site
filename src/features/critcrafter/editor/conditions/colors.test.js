// Condition colours as text: 4.5:1 on the sheet (WCAG 2.2 AA, #713), which the AC tile also turns to under a condition.
import test from 'node:test'
import assert from 'node:assert/strict'
import { COND_COLOR, DAMAGE_COLOR } from './colors.js'

const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

test('every condition and damage colour reads on the sheet', () => {
  for (const [id, color] of Object.entries({ ...COND_COLOR, ...DAMAGE_COLOR })) assert.ok(contrast(color, '#1d1d1d') >= 4.5, `${id} ${color}: ${contrast(color, '#1d1d1d').toFixed(2)}`)
})
