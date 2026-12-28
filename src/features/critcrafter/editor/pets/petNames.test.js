// #1050 (F-pets-06): a pet's card is titled with its name, or its kind and number when it has none; the caption carries the kind.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadBundleFromDisk } from '../rules/bundleFromDisk.js'
import { rules } from '../rules/rules.js'
import { openSaved, engine } from '../store/index.js'
import { readExport } from '../importing/pathbuilder.js'
import { setChoice } from './pets.js'

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathbuilder-exports/${name}.json`, import.meta.url), 'utf8'))
const titles = () => engine.value.pets.map((p) => p.name)

before(async () => { rules.bundle.value = await loadBundleFromDisk() })
const imported = (name) => openSaved({ document: readExport(fixture(name), rules.bundle.value).document })

test('unnamed pets are told apart by their number, until they are named', () => {
  imported('captain-followers')
  assert.deepEqual(titles(), ['Follower 1', 'Follower 2'])
  assert.deepEqual(engine.value.pets.map((p) => p.kind), ['Follower', 'Follower'])
  setChoice('follower', 'name', 'Mira')
  assert.deepEqual(titles(), ['Mira', 'Follower 2'])
})
