'use strict'
// Maps a registry `env` (see pets/index.js) onto the options the eidolon and construct builders take:
// the resolver hit lookup and the shared row keyers.
const { HINTS } = require('../tables')

function adapterOptions(env) {
  return {
    startIndex: Number.isInteger(env.cardIndex) ? env.cardIndex : 0,
    petAnswers: env.petAnswers,
    petKey: env.petKey,
    hit: (name) => env.resolver.resolve(name, HINTS.feat),
    keyer: (section, name) => (section === 'petAttacks' ? env.keys.attack(name) : env.keys.ability(name)),
  }
}

/** A builder result as the registry wants it: no key or kind, warnings forwarded. */
function toPartial(env, { card, warnings }) {
  for (const w of warnings) env.warn(w.code, w.path, w.detail)
  if (!card) return null
  const { key, kind, ...rest } = card
  return rest
}

module.exports = { adapterOptions, toPartial }
