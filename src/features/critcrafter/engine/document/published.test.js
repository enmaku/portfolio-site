// What is served beside the schema: a changelog, what the schema can't say, and examples that are real characters.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { open } from '../testing.js'
import { isFresh } from '../index.js'

const at = (path) => new URL(`../../../../../public/critcrafter/schema/character/${path}`, import.meta.url)
const json = (path) => JSON.parse(readFileSync(at(path), 'utf8'))
const ajv = new Ajv2020({ strict: false, allErrors: true })
addFormats(ajv)
const validate = ajv.compile(json('v1.json'))

test('the changelog and the notes beside the schema are there', () => {
  assert.match(readFileSync(at('CHANGELOG.md'), 'utf8'), /## Version 1 \(draft\)/)
  assert.match(readFileSync(at('README.md'), 'utf8'), /CC0/)
})

test('every example fits the schema, has a fresh snapshot, and opens with nothing unresolved or to do', async () => {
  const names = readdirSync(at('v1/examples'))
  assert.ok(names.length >= 2)
  for (const name of names) {
    assert.match(name, /\.critcrafter\.json$/)
    const document = json(`v1/examples/${name}`)
    assert.ok(validate(document), `${name}: ${ajv.errorsText(validate.errors)}`)
    assert.equal(document.$schema, json('v1.json').$id, name)
    assert.ok(isFresh(document), name)
    const session = await open({ document })
    assert.deepEqual(session.view.unresolved, [], name)
    assert.deepEqual(session.view.plan.filter((s) => s.level <= document.choices.level && !['ok', 'acked', 'unchecked', 'dormant'].includes(s.status)).map((s) => `${s.id} ${s.status}`), [], name)
    assert.deepEqual(session.write({ now: document.meta.updatedAt }).computed.sheet, document.computed.sheet, `${name}: regenerate it`)
  }
})
