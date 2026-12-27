// F-runes-14 (#951): a specific item the data doesn't trait as magical still comes with its runes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, item, HUMAN_FIGHTER } from './testing.js'
import { isSpecific } from './index.js'

// [potency, striking or resilient, built-in property runes]
const ITEMS = {
  blackaxe: [4, 3, ['Greater corrosive']],
  'chalice-of-justice': [2, 2, ['Holy']],
  'holy-chain': [2, 1, []],
  'hunters-anthem': [2, 1, []],
  icicle: [2, 2, ['Greater frost']],
  serithtial: [4, 3, ['Holy']],
  'singing-sword': [1, 1, []],
  tideplate: [1, 1, []],
  'unholy-plate': [2, 1, []],
}

const fighter = async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 20 })
  return give(s, Object.fromEntries(Object.keys(ITEMS).map((slug) => [slug, `equipment:${slug}`])))
}

test('the nine specific items without the magical trait come with their runes', async () => {
  const s = await fighter()
  for (const [uid, [potency, second, property]] of Object.entries(ITEMS)) {
    const runes = s.view.runesOn(uid)
    assert.ok(isSpecific(item(s, uid).entry), uid)
    assert.deepEqual([runes.potency, runes.striking || runes.resilient, runes.property.map((r) => r.name)], [potency, second, property], uid)
  }
})

test('a built-in +4 potency, past the last potency rune, counts on the Strike and is named', async () => {
  const s = await fighter()
  for (const uid of ['blackaxe', 'serithtial']) {
    const line = stat(s, `strike:${uid}`).lines.find((l) => /potency/.test(l.label))
    assert.deepEqual([line.label, line.value], ['+4 weapon potency rune', 4], uid)
  }
})

test('handwraps and staves are read as before', async () => {
  const s = await fighter()
  give(s, { wraps: 'equipment:handwraps-of-mighty-blows', staff: 'equipment:staff-of-fire' })
  assert.equal(isSpecific(item(s, 'wraps').entry), false)
  assert.equal(isSpecific(item(s, 'staff').entry), true)
})
