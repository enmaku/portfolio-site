// #1034 (F-sheet-01): every situational line says when it applies, worded from the rules data; totals don't move.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { readExport } from '../importing/pathbuilder.js'
import { engine, openPreset, openSaved } from './index.js'

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
beforeEach(() => openPreset('new', ''))

const openFixture = (path) => {
  const json = JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${path}.json`, import.meta.url), 'utf8'))
  openSaved({ document: readExport(json, rules.bundle.value).document })
}
const listed = (key) => engine.value.byKey[key].situational.map((l) => l.label)

test('Rock Dwarf says which save each of its two bonuses is against', () => {
  openFixture('pathbuilder-exports/dwarf-fighter-toughness')
  for (const key of ['save:fortitude', 'save:reflex']) {
    const lines = listed(key)
    assert.ok(lines.includes('Rock Dwarf: +2 circumstance against Shove, Trip or Reposition'), lines.join('\n'))
    assert.ok(lines.includes('Rock Dwarf: +2 circumstance against effects that would knock you prone'), lines.join('\n'))
  }
})

test('Trap Finder names traps, on AC and to find them', () => {
  openFixture('pathmuncher/exports/generated/rogue-03')
  assert.ok(listed('ac').includes('Trap Finder: +2 circumstance against traps'), listed('ac').join('\n'))
  assert.ok(listed('perception').includes('Trap Finder: +2 circumstance to find traps'), listed('perception').join('\n'))
})

test('Furious Footfalls says its larger bonus is while raging, and the Speed is unmoved', () => {
  openFixture('pathmuncher/exports/generated/barbarian-01')
  assert.ok(listed('speed').includes('Furious Footfalls: +5 status while raging'), listed('speed').join('\n'))
  const line = engine.value.byKey.speed.lines.find((l) => l.label === 'Furious Footfalls')
  assert.equal(line.v, 5)
})

test('Mountain Strategy names its foes on a Strike’s damage', () => {
  openFixture('pathmuncher/exports/generated/alchemist-04')
  const lines = listed(engine.value.weapons.find((w) => w.name === 'Fist').key)
  assert.ok(lines.some((l) => /^Damage, Mountain Strategy: \+\d circumstance against a creature that critically hit you or against giant, goblin, hryngar or orc creatures$/.test(l)), lines.join('\n'))
})

test('Keen Eyes and Magus’s Analysis say when too', () => {
  openFixture('pathmuncher/exports/generated/alchemist-03')
  assert.ok(listed('perception').some((l) => l.startsWith('Keen Eyes: +2 circumstance to Seek')), listed('perception').join('\n'))
  openFixture('pathmuncher/exports/generated/magus-06')
  assert.ok(listed('skill:acrobatics').includes("Magus's Analysis: +1 circumstance on Magus's Analysis checks against a creature you hit this turn"), listed('skill:acrobatics').join('\n'))
})
