// #974: preparing is a change to the character (CONTEXT.md, table state), so a read-only character opened from a viewer link
// offers none of it: the rank's Prepared dropdown is hidden like Edit spells, and the rows that prepare in play mode are a
// picture. The store refuses the actions too, so another path cannot change the character behind the sheet's back.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { lib } from '../library/library.js'
import { ro } from '../viewerLink/view.js'
import { openPreset } from '../store/index.js'
import { byKey, togglePrepared, setSpell, unprepareAt } from './spells.js'

const ELEMENT = 1
const staticAttr = (n, name) => n.props.find((p) => p.type === 6 && p.name === name)
const clickOf = (n) => n.props.find((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'click')?.exp?.content || ''
const elements = (n) => (n.children || []).filter((c) => c.type === ELEMENT)
const walk = (n) => elements(n).flatMap((c) => [c, ...walk(c)])

function sections() {
  const src = readFileSync(fileURLToPath(new URL('./SpellSections.vue', import.meta.url)), 'utf8')
  const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
  return parse(body).children.filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...walk(c)])
}

test('the Spells tab hides its Prepared dropdown on a read-only character', () => {
  const prepared = sections().filter((n) => n.tag === 'q-btn-dropdown' && staticAttr(n, 'label')?.value?.content === 'Prepared')
  assert.equal(prepared.length, 1, 'the Prepared dropdown beside the rank’s prepared count')
  assert.ok(staticAttr(prepared[0], 'data-edit'), 'carries data-edit, so .cc-readonly hides it like Edit spells')
})

test('every click that prepares a spell is gated by the play switch, which a read-only character turns off', () => {
  const preparing = sections().filter((n) => /togglePrepared|unprepareAt/.test(clickOf(n)))
  assert.ok(preparing.length >= 3, `the spellbook row and the two prepared-again rows prepare: ${preparing.length}`)
  for (const row of preparing) assert.match(clickOf(row), /^play && /, `<${row.tag}>: gate the click on play, not on edit alone`)
})

before(async () => { rules.bundle.value = await loadBundleFromDisk() })

test('a read-only character keeps its prepared spells: preparing is refused', () => {
  openPreset('levelup', 'Pip')
  const wizard = () => byKey('class:wizard')
  const before = JSON.parse(JSON.stringify(wizard().prep)) // a reactive copy is not cloneable
  lib.openId = 'shared'
  try {
    assert.equal(ro.value, true, 'a viewer link is read-only')
    togglePrepared(wizard(), 'Sure Strike')
    setSpell({ key: 'class:wizard', list: 'again', rank: 1 }, 'Grease')
    unprepareAt(wizard(), 1, 0)
    assert.deepEqual(wizard().prep, before, 'nothing prepared or unprepared')
  } finally { lib.openId = null }
  togglePrepared(wizard(), 'Sure Strike')
  assert.ok(wizard().prep[1].includes('Sure Strike'), 'the owner’s Spells tab still prepares')
})
