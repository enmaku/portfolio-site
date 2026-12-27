import test from 'node:test'
import assert from 'node:assert/strict'
import { plainText } from './plainText.js'

const text = (description) => plainText({ description })

test('Foundry action glyphs read as action words, not letters', () => {
  assert.equal(text('<p><strong>Activate—Blood\'s Call</strong> <span class="action-glyph">f</span> (concentrate)</p>'), 'Activate—Blood\'s Call Free action (concentrate)')
  assert.equal(text('<p><strong>Activate—Bear Hug</strong> <span class="action-glyph">1</span> (manipulate)</p>'), 'Activate—Bear Hug 1 action (manipulate)')
  assert.equal(text('<p><span class="action-glyph">2</span> Strike</p>'), '2 actions Strike')
  assert.equal(text('<p><span class="action-glyph">3</span> Cast a Spell</p>'), '3 actions Cast a Spell')
  assert.equal(text('<p><span class="action-glyph">r</span> (concentrate)</p>'), 'Reaction (concentrate)')
  assert.equal(text('<p><span class="action-glyph">A</span> Strike</p>'), '1 action Strike')
  assert.equal(text('<p><span class="action-glyph">D</span> Strike</p>'), '2 actions Strike')
  assert.equal(text('<p><span class="action-glyph">T</span> Strike</p>'), '3 actions Strike')
})

test('ordinary description text is left alone', () => {
  assert.equal(text('<p>Deals 1d6 fire damage with a +1 bonus.</p>'), 'Deals 1d6 fire damage with a +1 bonus.')
  assert.equal(text('<p>The f and 1 and 2 stay as written.</p>'), 'The f and 1 and 2 stay as written.')
})

test('Foundry’s scroll and wand instruction is dropped, and real notes stay (#916)', () => {
  const html = "<p>Casting a Spell from a scroll requires holding the scroll in one hand.</p>\n<p>The spell must appear on your spell list.</p>\n<hr>\n<p><em>Note: To create a scroll or wand of a specific spell, drag the spell from the compendium or compendium browser into the inventory of a PC, NPC, or loot actor.</em></p>"
  assert.equal(text(html), 'Casting a Spell from a scroll requires holding the scroll in one hand.\nThe spell must appear on your spell list.')
  assert.equal(text('<p><em>Note: A genuine rule note stays.</em></p>'), 'Note: A genuine rule note stays.')
})
