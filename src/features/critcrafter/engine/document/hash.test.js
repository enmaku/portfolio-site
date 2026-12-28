// The choices hash, against RFC 8785's own example and Node's SHA-256.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { canonicalJson, sha256 } from './hash.js'

test('canonical JSON is RFC 8785: its published example', () => {
  const input = { numbers: [Number('333333333.33333329'), 1e30, 4.50, 2e-3, 0.000000000000000000000000001], string: '\u20ac$\u000F\u000aA\'\u0042\u0022\u005c\\\u0022/', literals: [null, true, false] }
  assert.equal(canonicalJson(input), String.raw`{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\u000f\nA'B\"\\\\\"/"}`)
})

test('keys are in UTF-16 order, and one without a value is left out', () => {
  const keys = ['\u20ac', '\r', '\ufb33', '1', '\ud83d\ude00', '\u0080', '\u00f6']
  assert.deepEqual(Object.keys(JSON.parse(canonicalJson(Object.fromEntries([...keys.map((k) => [k, 0]), ['none', undefined]])))), ['1', '\r', '\u0080', '\u00f6', '\u20ac', '\ud83d\ude00', '\ufb33'])
})

test('SHA-256 agrees with Node at every length around a block, and beyond ASCII', () => {
  const node = (s) => createHash('sha256').update(s).digest('hex')
  for (let n = 0; n < 200; n++) assert.equal(sha256('a'.repeat(n)), node('a'.repeat(n)), `${n} bytes`)
  for (const s of ['Déjà vu, “Ember’s Perch” 🐉', 'x'.repeat(300000)]) assert.equal(sha256(s), node(s))
})
