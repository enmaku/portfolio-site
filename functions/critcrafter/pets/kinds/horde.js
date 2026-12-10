'use strict'
// Necrologist undead horde: a minimal text card. It uses the character's AC, saves and defenses.
const { archetypeAbilities, NO_NUMBERS } = require('../minimalCard')

const HORDE_ABILITIES = ['Necrologist Dedication', 'Shambling March', 'Preserve the Horde', 'Raise the Horde', 'Mobbing Assault']

function build(subject, env) {
  const n = env.level
  const note = `${NO_NUMBERS} The horde is Huge, mindless and undead with Speed 20, and uses your AC, saves and defenses. Resistance ${n} to physical damage, weakness ${n} to area and splash damage.`
  return { subtitle: null, abilities: archetypeAbilities(env, HORDE_ABILITIES), note }
}

module.exports = { kind: 'horde', build, HORDE_ABILITIES }
