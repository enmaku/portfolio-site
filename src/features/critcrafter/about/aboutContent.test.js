import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ASSUMPTIONS, PET_OGL_BOOKS, PET_ASSUMPTIONS, LICENCE_SECTIONS, aboutText } from './aboutContent.js'

test('about text lists every default-rules assumption from the spec', () => {
  const t = ASSUMPTIONS.join('\n').toLowerCase()
  for (const k of [
    'proficiency without level',
    'armor check penalty',
    'armor speed penalty',
    'strength requirement',
    'size adjustment',
    'circumstance or status',
    'untrained',
  ]) {
    assert.ok(t.includes(k), k)
  }
})

test('licence notice carries ORC, OGL 1.0a, Section 15, Paizo and Foundry attribution, no endorsement, counsel caveat', () => {
  const t = aboutText().toLowerCase()
  for (const k of ['orc license', 'open game license', 'version 1.0a', 'section 15', 'paizo', 'foundry', 'endorsed', 'counsel']) {
    assert.ok(t.includes(k), k)
  }
  assert.ok(LICENCE_SECTIONS.every((s) => s.title && s.body))
})

test('about text lists the pet assumptions from the spec', () => {
  const t = PET_ASSUMPTIONS.join('\n').toLowerCase()
  for (const k of [
    'rules over pathbuilder',
    'barding',
    'base, before attribute boosts',
    'advanced',
    'unverified',
  ]) {
    assert.ok(t.includes(k), k)
  }
  assert.ok(aboutText().includes(PET_ASSUMPTIONS[0]))
})

test('licence notice names the pet base-table source and the OGL books for pets', () => {
  const t = aboutText()
  for (const k of ['TikaelSol/PF2e-Animal-Companions', 'Pf2eTools', 'Secrets of Magic', 'Book of the Dead', 'Pathfinder Rage of Elements']) {
    assert.ok(t.includes(k), k)
  }
  const sec15 = LICENCE_SECTIONS.find((s) => s.title.startsWith('Section 15'))
  assert.equal((sec15.body.match(/Secrets of Magic/g) ?? []).length, 1, 'one spelling per book')
})

test('every OGL book in the generated LICENCE.md Section 15 list is in the notice', () => {
  const doc = fs.readFileSync(new URL('../../../../docs/critcrafter/LICENCE.md', import.meta.url), 'utf8')
  const block = doc.split('<!-- pets-section-15:start -->')[1].split('<!-- pets-section-15:end -->')[0]
  const titles = block.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
  assert.ok(titles.length > 0)
  assert.deepEqual([...PET_OGL_BOOKS].sort(), titles.sort())
  const sec15 = LICENCE_SECTIONS.find((s) => s.title.startsWith('Section 15'))
  for (const t of titles) assert.ok(sec15.body.includes(t), t)
})
