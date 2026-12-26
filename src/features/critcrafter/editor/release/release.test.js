// When a reload is offered, and what a character saved by newer rules may do.
import test from 'node:test'
import assert from 'node:assert/strict'
import { rules } from '../rules/rules.js'
import { release, useManifest, checkRelease, lockFor } from './release.js'

rules.bundle.value = { bundle: '3-aaa', version: 3 }
const published = (bundle, version) => useManifest(async () => ({ bundle, version }))
const offline = () => useManifest(async () => { throw new Error('offline') })

test('the same bundle published offers nothing', async () => {
  published('3-aaa', 3)
  await checkRelease()
  assert.equal(release.available, false)
})

test('a newer bundle offers a reload, a rollback does not', async () => {
  published('4-bbb', 4)
  await checkRelease()
  assert.equal(release.available, true)
  published('2-ccc', 2)
  await checkRelease()
  assert.equal(release.available, false)
})

test('a character from older or the same rules is not locked', async () => {
  offline()
  assert.equal(await lockFor('2-ccc'), null)
  assert.equal(await lockFor('3-aaa'), null)
  assert.equal(await lockFor(undefined), null)
})

test('a character from newer rules waits for a reload', async () => {
  published('4-bbb', 4)
  assert.equal(await lockFor('4-bbb'), 'reload')
})

test('after a rollback it is read-only', async () => {
  published('3-aaa', 3)
  assert.equal(await lockFor('4-bbb'), 'readonly')
})

test('when the manifest cannot be read it waits for a reload', async () => {
  offline()
  assert.equal(await lockFor('4-bbb'), 'reload')
})
