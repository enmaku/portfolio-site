'use strict'
// Shared by the follower, swarm and horde builders: minimal text cards with no numbers (SPEC "Follower, swarm,
// horde"; worked in pet-goldens.md section 5). The abilities are the character's archetype feats and specials,
// picked from a committed name list, shown with their full rules text.
const { nameKey } = require('../nameKey')
const { HINTS } = require('../tables')
const { namesOf } = require('./detect')

const NO_NUMBERS = 'No numbers in v1.'

/** Entries for the listed names that the export actually carries (feats first, then specials), each once, in list order. */
function archetypeAbilities(env, listed) {
  const { feats, specials } = namesOf(env.build)
  const out = []
  for (const name of listed) {
    const k = nameKey(name)
    const asFeat = feats.find((n) => nameKey(n) === k)
    const asSpecial = specials.find((n) => nameKey(n) === k)
    if (asFeat) out.push(env.ability(asFeat, { kind: 'feat', types: HINTS.feat }))
    else if (asSpecial) out.push(env.ability(asSpecial, { kind: 'feature', types: HINTS.special }))
  }
  return out
}

module.exports = { archetypeAbilities, NO_NUMBERS }
