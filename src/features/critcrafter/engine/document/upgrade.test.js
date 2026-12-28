// Opening a character saved on an older rules bundle: what was renamed, which numbers moved and what is gone.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'
import { openSession, isFresh, bundleVersion } from '../index.js'
import { choose, HUMAN_FIGHTER } from '../testing.js'

const NOW = '2026-01-02T03:04:05.000Z'
const ID = '11111111-2222-3333-4444-555555555555'
const first = await loadBundleFromDisk()

/** The next release: Farmhand is now "Farm Worker" under another id, humans have 2 more HP, and `gone` ids are not in it. */
function nextBundle({ gone = [] } = {}) {
  const entries = first.entries.filter((e) => !gone.includes(e.id)).map((e) => {
    if (e.id === 'background:farmhand') return { ...e, id: 'background:farm-worker', name: 'Farm Worker' }
    if (e.id === 'ancestry:human') return { ...e, system: { ...e.system, hp: e.system.hp + 2 } }
    return e
  })
  const aliases = [...first.aliases, { category: 'alias', kind: 'id', from: 'background:farmhand', to: ['background:farm-worker'] }]
  return { ...first, version: first.version + 1, bundle: `${first.version + 1}-next`, entries, aliases }
}

function saved() {
  const session = choose(openSession({ bundle: first }), HUMAN_FIGHTER)
  return session.write({ id: ID, name: 'Kara', now: NOW })
}

test('a character saved on the current bundle has nothing to report', () => {
  assert.equal(openSession({ bundle: first, document: saved() }).upgrade, null)
})

test('an upgrade lists renamed entries and changed numbers, old and new, and writes the new stamp', () => {
  const before = saved()
  const bundle = nextBundle()
  const session = openSession({ bundle, document: before })
  const { upgrade } = session
  assert.deepEqual(upgrade.renamed, [{ from: 'Farmhand', to: 'Farm Worker' }])
  const old = before.computed.sheet.stats.hp.value
  assert.deepEqual(upgrade.numbers, [{ key: 'hp', label: 'Max HP', from: String(old), to: String(old + 2) }])
  assert.deepEqual(upgrade.unresolved, [])

  const after = session.write({ now: NOW })
  assert.equal(after.rules.bundle, bundle.bundle)
  assert.equal(after.choices.slots.find((s) => s.id === 'background').value.id, 'background:farm-worker')
  assert.ok(isFresh(after))
  assert.deepEqual(session.history, [])
  assert.equal(openSession({ bundle, document: after }).upgrade, null)
  assert.equal(before.rules.bundle, first.bundle, 'the document given is not changed')
})

test('entries the new bundle lacks are listed as unresolved and kept', () => {
  const session = openSession({ bundle: nextBundle({ gone: ['heritage:versatile-human'] }), document: saved() })
  assert.deepEqual(session.upgrade.unresolved, ['Versatile Human'])
  assert.equal(session.write({ now: NOW }).choices.slots.find((s) => s.id === 'heritage').value.id, 'heritage:versatile-human')
})

test('without a fresh snapshot the numbers are not compared', () => {
  const none = saved(); delete none.computed
  const stale = saved(); stale.computed.choicesHash = 'something else'
  for (const document of [none, stale]) {
    const { upgrade } = openSession({ bundle: nextBundle(), document })
    assert.equal(upgrade.numbers, null)
    assert.deepEqual(upgrade.renamed, [{ from: 'Farmhand', to: 'Farm Worker' }])
  }
})

test('a character stamped with a newer bundle is opened as it is, with no upgrade', () => {
  const later = openSession({ bundle: nextBundle(), document: saved() }).write({ now: NOW })
  assert.equal(openSession({ bundle: first, document: later }).upgrade, null)
  assert.equal(bundleVersion(later.rules.bundle), first.version + 1)
})
