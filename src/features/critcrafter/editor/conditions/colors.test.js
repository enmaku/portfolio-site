// Condition colours as text: 4.5:1 on the sheet (WCAG 2.2 AA, #713), which the AC tile also turns to under a condition.
import test from 'node:test'
import assert from 'node:assert/strict'
import { COND_COLOR, DAMAGE_COLOR } from './colors.js'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hex = (channels) => '#' + channels.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
const lum = (color) => rgb(color).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

const SHEET = '#1d1d1d'
// A recoloured number carries its condition's glow (CondNum's inline textShadow), so the glow is part of what sits behind
// the glyphs (#1017). A 6px shadow plus the wider 14px wash at 0.8 lift the sheet by about a third of the colour; the
// backdrops below are the two the browser audit measured (#1017), and they pin the ratio.
const GLOW_BEHIND = 0.327
const glowHalo = (color) => hex(rgb(color).map((v, i) => rgb(SHEET)[i] + GLOW_BEHIND * (v - rgb(SHEET)[i])))

test('the glow halo model reproduces the backdrops the sheet audit measured (#1017)', () => {
  assert.equal(glowHalo('#b388ff'), '#4e4067') // frightened as the audit found it
  assert.equal(glowHalo('#c6d03a'), '#545826') // sickened as the audit found it
})

test('every condition and damage colour reads on the sheet', () => {
  for (const [id, color] of Object.entries({ ...COND_COLOR, ...DAMAGE_COLOR })) assert.ok(contrast(color, SHEET) >= 4.5, `${id} ${color}: ${contrast(color, SHEET).toFixed(2)}`)
})

// The conditions whose numbers the sheet recolours and glows: dazzled (Perception), fascinated (Perception and skills),
// frightened and sickened (every check and DC). A 14-16px number needs 4.5:1 against its halo, not the 3:1 an 18pt one may take.
const GLOWING_NUMBERS = ['dazzled', 'fascinated', 'frightened', 'sickened']

test('a glowing number keeps 4.5:1 against its own glow (#1017)', () => {
  for (const id of GLOWING_NUMBERS) {
    const color = COND_COLOR[id]
    assert.ok(contrast(color, glowHalo(color)) >= 4.5, `${id} ${color} on ${glowHalo(color)}: ${contrast(color, glowHalo(color)).toFixed(2)}`)
  }
})
