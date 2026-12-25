// The licence notices published beside the rules bundle: every shipped book credited, under the licence its entries carry.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildNotices } from './critcrafter-notices-lib.mjs'
import { readEntries, readHandAuthored } from './critcrafter-bundle-io.mjs'

const BOOKS = [
  { title: 'Pathfinder Player Core', license: 'ORC' },
  { title: 'Pathfinder Rage of Elements', license: 'OGL' },
]
const CRB = 'Pathfinder Core Rulebook (Second Edition) © 2019, Paizo Inc.'
const ATTRIBUTIONS = [
  { title: 'Pathfinder Player Core', licenses: ['ORC'], notice: 'Player Core © 2023, Paizo Inc.', source: 'x' },
  { title: 'Pathfinder Rage of Elements', licenses: ['OGL'], notice: 'Rage of Elements © 2023, Paizo Inc.', upstream: [CRB], source: 'x' },
]
const OGL_TEXT = 'OPEN GAME LICENSE Version 1.0a\n\n14. Reformation: text'
const build = (over = {}) => buildNotices({ books: BOOKS, attributions: ATTRIBUTIONS, oglText: OGL_TEXT, ...over })
const textOf = (notices, license) => notices.find((n) => n.license === license).content

test('each licence gets its own notice, naming the books shipped under it and no others', () => {
  const notices = build()
  assert.deepEqual(notices.map((n) => n.path), ['orc/NOTICE.txt', 'ogl/LICENSE.txt'])
  const orc = textOf(notices, 'ORC')
  const ogl = textOf(notices, 'OGL')
  assert.ok(orc.includes('Player Core © 2023') && !orc.includes('Rage of Elements'))
  assert.ok(ogl.includes('Rage of Elements © 2023') && !ogl.includes('Player Core ©'))
})

test('the ORC notice has the statement the licence prescribes', () => {
  // ORC License III.a, paizo.com/orclicense
  const statement =
    'This product is licensed under the ORC License located at the Library of Congress at TX 9-307-067 and available online at various locations. All warranties are disclaimed as set forth therein.'
  assert.ok(textOf(build(), 'ORC').split('\n').includes(statement))
})

test("the OGL file holds the licence text, then a Section 15 with each book's own sources, each once", () => {
  const both = { title: 'Pathfinder Secrets of Magic', licenses: ['OGL'], notice: 'Secrets of Magic © 2021, Paizo Inc.', upstream: [`${CRB.slice(0, -1)}`], source: 'x' }
  const ogl = textOf(build({ books: [...BOOKS, { title: both.title, license: 'OGL' }], attributions: [...ATTRIBUTIONS, both] }), 'OGL')
  const [, section15] = ogl.split('15. COPYRIGHT NOTICE')
  assert.ok(ogl.includes(OGL_TEXT))
  assert.ok(section15.includes('Open Game License v 1.0'))
  assert.ok(section15.includes('Secrets of Magic © 2021'))
  assert.equal(section15.match(/Core Rulebook/g).length, 1)
})

test('a shipped book without an attribution fails the build and is named', () => {
  assert.throws(() => build({ books: [...BOOKS, { title: 'Pathfinder New Book', license: 'ORC' }] }), /Pathfinder New Book.*ORC/)
})

test('an entry tagged ORC from a book known as OGL fails the build: a tag is never upgraded unseen', () => {
  assert.throws(() => build({ books: [...BOOKS, { title: 'Pathfinder Rage of Elements', license: 'ORC' }] }), /Rage of Elements.*ORC/)
})

test('an attribution for a book that no longer ships fails the build', () => {
  assert.throws(() => build({ books: BOOKS.slice(0, 1) }), /Rage of Elements.*OGL/)
})

test('an attribution without a notice or a source fails the build', () => {
  for (const field of ['notice', 'source']) {
    const broken = [{ ...ATTRIBUTIONS[0], [field]: '' }, ATTRIBUTIONS[1]]
    assert.throws(() => build({ attributions: broken }), new RegExp(`Player Core.*${field}`))
  }
})

test('an entry can carry a tag Foundry itself lists differently only with a note for the owner', () => {
  const { attributions } = readHandAuthored(at('./critcrafter-hand-authored'))
  const differ = attributions.filter((r) => r.foundryLists.length && !r.licenses.every((l) => r.foundryLists.includes(l)))
  assert.deepEqual(differ.filter((r) => !r.review).map((r) => r.title), [])
  assert.ok(differ.some((r) => r.title === 'Pathfinder Rage of Elements' && r.licenses.join() === 'OGL'))
})

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url))
const PUBLISHED = at('../public/critcrafter/rules')

test('the published notices match the committed attributions', () => {
  const { attributions, oglText } = readHandAuthored(at('./critcrafter-hand-authored'))
  const books = attributions.flatMap(({ title, licenses }) => licenses.map((license) => ({ title, license })))
  for (const { path, content } of buildNotices({ books, attributions, oglText })) {
    assert.equal(readFileSync(`${PUBLISHED}/${path}`, 'utf8'), content, `${path}: run npm run critcrafter:ingest and commit it`)
  }
})

test('every book in the published bundle has an attribution', { skip: !existsSync(`${PUBLISHED}/manifest.json`) }, () => {
  const { attributions, oglText } = readHandAuthored(at('./critcrafter-hand-authored'))
  const books = readEntries(PUBLISHED).filter((row) => row.category !== 'alias')
  assert.doesNotThrow(() => buildNotices({ books, attributions, oglText }))
})
