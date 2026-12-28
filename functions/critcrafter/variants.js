'use strict'
// Foundry names a feat `X (Class)`, `X (Ancestry)` or `X (Prepared|Spontaneous)` when two exist, and
// Pathbuilder writes the bare `X`. These are the suffixes that fit a character. All of them count alike:
// when more than one picks a variant, the resolver leaves the name unmatched rather than guess.
const { cleanText } = require('./entries')

// Versatile heritages Foundry's suffix names differently from an export. A dromaar (half-orc) can take
// orc feats too.
const HERITAGE_SUFFIXES = {
  aasimar: ['Nephilim'],
  tiefling: ['Nephilim'],
  dromaar: ['Half-Orc', 'Orc'],
  'half-orc': ['Half-Orc', 'Orc'],
}

/** @returns {string[]} */
function variantSuffixes(build) {
  const feats = (Array.isArray(build.feats) ? build.feats : []).filter((t) => Array.isArray(t) && cleanText(t[0]))
  const dedications = feats.map((t) => /^(.+) Dedication$/i.exec(cleanText(t[0]))?.[1])
  const adopted = feats.filter((t) => /^adopted ancestry$/i.test(cleanText(t[0]))).map((t) => t[1])
  const heritage = cleanText(build.heritage)
  const casterTypes = (Array.isArray(build.spellCasters) ? build.spellCasters : [])
    .filter((c) => c && !c.innate && /^(prepared|spontaneous)$/i.test(c.spellcastingType))
    .map((c) => c.spellcastingType)
  const all = [
    build.class,
    build.dualClass,
    ...dedications,
    build.ancestry,
    ...adopted,
    ...((heritage && HERITAGE_SUFFIXES[heritage.toLowerCase()]) || [heritage]),
    ...casterTypes,
  ]
  return [...new Set(all.map(cleanText).filter(Boolean))]
}

module.exports = { variantSuffixes }
