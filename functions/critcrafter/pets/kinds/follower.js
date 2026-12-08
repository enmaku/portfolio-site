'use strict'
// Captain followers: one minimal card per follower, each showing the same follower-feat text.
const { archetypeAbilities, NO_NUMBERS } = require('../minimalCard')

/** The Captain archetype's follower feats and specials the export may carry. */
const FOLLOWER_FEATS = ['Additional Follower', 'Experienced Follower', 'Veteran Follower', 'Direct Follower']

function build(subject, env) {
  return { title: subject.title, subtitle: null, abilities: archetypeAbilities(env, FOLLOWER_FEATS), note: NO_NUMBERS }
}

module.exports = { kind: 'follower', build, FOLLOWER_FEATS }
