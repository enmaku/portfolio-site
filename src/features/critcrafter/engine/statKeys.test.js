import test from 'node:test'
import assert from 'node:assert/strict'
import { parseStatKey, isStatKey, petStat } from './statKeys.js'

test('a key says whose number it is, which, and of what', () => {
  for (const [key, want] of Object.entries({
    hp: { pet: null, stat: 'hp' },
    'save:will': { pet: null, stat: 'save', of: 'will' },
    'skill:lore:Ships: Rigging': { pet: null, stat: 'skill', of: 'lore:Ships: Rigging' },
    'strike:i1': { pet: null, stat: 'strike', of: 'i1' },
    'strike-damage:i1': { pet: null, stat: 'strike-damage', of: 'i1' },
    'strike:unarmed:fist': { pet: null, stat: 'strike', of: 'unarmed:fist' },
    'spell-dc:class:wizard': { pet: null, stat: 'spell-dc', of: 'class:wizard' },
    'spell-slots:class:wizard:10': { pet: null, stat: 'spell-slots', of: 'class:wizard', part: 10 },
    'spell-slots:wands:1': { pet: null, stat: 'spell-slots', of: 'wands', part: 1 },
    'uses:innate:fear': { pet: null, stat: 'uses', of: 'innate', part: 'fear' },
    'pet:familiar-2:skill:stealth': { pet: 'familiar-2', stat: 'skill', of: 'stealth' },
    'pet:eidolon:strike-damage:unarmed:primary': { pet: 'eidolon', stat: 'strike-damage', of: 'unarmed:primary' },
  })) assert.deepEqual(parseStatKey(key), want, key)
  assert.equal(petStat('eidolon', 'ac'), 'pet:eidolon:ac')
})

test('anything else is not a key', () => {
  for (const key of ['', 'AC', 'Armor Class', 'save:luck', 'skill:cooking', 'strike', 'strike:a b', 'strike:i1:damage', 'spell-dc', 'spell-slots:class:wizard', 'spell-slots:class:wizard:11', 'pet:familiar', 'pet:a:b:hp', undefined]) {
    assert.equal(isStatKey(key), false, String(key))
    assert.equal(parseStatKey(key), null)
  }
})
