// #800: spells, focus and innate spells read out of a Pathbuilder export, each in its own source.
// Where a reading is not confirmed by a real export it says so: those follow the exporter's code as
// research/spellcasting-export-projection (section 5) describes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSession } from '../index.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const load = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/${name}.json`, import.meta.url)))
const read = (json) => openSession({ bundle, pathbuilder: json })
const value = (s, id) => s.view.slot(id)?.value
const names = (list) => (list || []).map((r) => r.name)

test('a spontaneous class caster keeps its repertoire: the picks fill the level steps, the rules\' gifts stay theirs', () => {
  // lithrei-woeborn: Oracle 2. The export lists Vitality Lash (a cantrip) and Soothe, which the mystery grants.
  const s = read(load('pathbuilder-exports/lithrei-woeborn'))
  const oracle = s.view.casting.find((c) => c.key === 'class:oracle')
  assert.equal(oracle.type, 'spontaneous')
  // Of the export's spells, Bullhorn, Message, Command and Sanctuary are in the rules; the rest are outside the boundary.
  assert.deepEqual(names(value(s, 'spells:class:oracle:1')).sort(), ['Bullhorn', 'Command', 'Message', 'Sanctuary'])
  const known = [...oracle.cantrips, ...Object.values(oracle.repertoire).flat()]
  // Vitality Lash and Soothe are the rules' gifts, once each.
  assert.deepEqual(known.filter((r) => r.from === 'granted').map((r) => r.name).sort(), ['Soothe', 'Vitality Lash'])
  assert.equal(known.filter((r) => r.name === 'Soothe').length, 1)
  assert.equal(known.filter((r) => r.name === 'Vitality Lash').length, 1)
})

test('spells outside the boundary are kept by name in their source and listed as Unsupported', () => {
  const s = read(load('pathbuilder-exports/lithrei-woeborn'))
  const oracle = s.view.casting.find((c) => c.key === 'class:oracle')
  const kept = [...oracle.cantrips, ...Object.values(oracle.repertoire).flat()].filter((r) => r.unsupported).map((r) => r.name)
  assert.deepEqual(kept.sort(), ['Defended by Spirits', 'Glamorize', 'Read the Air', 'Spirit Ward', 'Wash Your Luck'])
  assert.deepEqual(s.importReport.spells.kept.filter((k) => k.kind === 'spell').map((k) => k.name).sort(), kept.sort())
  assert.deepEqual(s.importReport.spells.kept.find((k) => k.name === 'Defended by Spirits'), { name: 'Defended by Spirits', from: 'Oracle', kind: 'spell', level: 1 })
})

