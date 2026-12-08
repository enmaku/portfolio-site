'use strict'
// Swarmkeeper swarm: a minimal text card. It uses the character's defenses; resistance and weakness equal the level.
const { archetypeAbilities, NO_NUMBERS } = require('../minimalCard')

const SWARM_ABILITIES = ['Swarmkeeper Dedication', 'Swarm Forth', 'Bite and Sting', 'Mobile Swarm', 'Pyre Ant Sting']

function build(subject, env) {
  const n = env.level
  const note = `${NO_NUMBERS} The swarm uses your defenses and damage to it goes to you. Resistance to physical damage ${n}, weakness to area and splash damage ${n}.`
  return { subtitle: null, abilities: archetypeAbilities(env, SWARM_ABILITIES), note }
}

module.exports = { kind: 'swarm', build, SWARM_ABILITIES }
