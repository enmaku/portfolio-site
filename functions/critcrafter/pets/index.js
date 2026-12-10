'use strict'
// The Pets tab, function side (SPEC "Pets tab"): detection, ordering, titles and keys, card assembly.
//
// PLUG-IN HOOK. Per-kind builders live one per file in ./kinds/. Every `*.js` file there that exports
//   { kind: 'familiar' | 'animalCompanion' | 'eidolon' | 'construct' | 'follower' | 'swarm' | 'horde',
//     build(subject, env) -> partial card | null }
// is picked up automatically (see ./registry.js); adding a kind means adding a file, nothing else.
//   subject  one of the shapes documented in ./detect.js (the detected pet, not yet a card)
//   env      see `makeEnv` below: the export, derived master stats, warnings, row keyers, entry helper
//   returns  only the card fields that differ from the defaults in `blankCard`, plus `title` (optional,
//            falls back to the kind label) and `subtitle`. null skips the card (the builder may warn).
// The core adds `key`, `kind` and every defaulted field, so a builder never repeats the schema shell.
const { createKeyer, makeEntry, cleanText } = require('../entries')
const { HINTS } = require('../tables')
const { detectPets } = require('./detect')
const { builderFor } = require('./registry')

const KIND_LABEL = {
  familiar: 'Familiar',
  animalCompanion: 'Animal companion',
  eidolon: 'Eidolon',
  construct: 'Construct companion',
  follower: 'Follower',
  swarm: 'Swarm',
  horde: 'Undead horde',
}

function blankCard(kind) {
  return {
    key: '',
    kind,
    title: KIND_LABEL[kind],
    subtitle: null,
    repairOnly: false,
    hp: null,
    sharedHp: false,
    ac: null,
    acFromMaster: false,
    perception: null,
    saves: { fortitude: null, reflex: null, will: null },
    abilityMods: [],
    speeds: [],
    size: null,
    senses: [],
    skills: [],
    attacks: [],
    abilities: [],
    equipment: [],
    presets: [],
    note: null,
    credit: null,
  }
}

/**
 * What a kind builder gets besides the subject.
 *   build, level          the export and the character level
 *   derived               deriveStats output (saves, skills, abilities, ...) for the master's numbers
 *   warn(code, path, d)   append a sheet warning
 *   keys.skill/attack/ability(name)   row keys numbered across all pets: petSkills:/petAttacks:/petAbilities:
 *   ability(name, { kind, types, tag, option })   a petAbility entry resolved against the corpus
 *   equipment(list)       [[name, qty]] -> [{ name, qty }]
 */
function makeEnv({ build, derived, resolver, warn, petAnswers }) {
  const skillKey = createKeyer()
  const attackKey = createKeyer()
  const abilityKey = createKeyer()
  return {
    build,
    petAnswers, // the viewer's stored answers, { [petKey]: record } (see ./answers.js)
    petKey: null, // the key the card being built will get (set per card)
    level: Number(build.level) || 1,
    derived,
    resolver,
    warn,
    keys: {
      skill: (name) => skillKey('petSkills', name),
      attack: (name) => attackKey('petAttacks', name),
      ability: (name) => abilityKey('petAbilities', name),
    },
    ability(name, { kind = 'feature', types = HINTS.feat, tag = null } = {}) {
      const hit = resolver.resolve(name, types)
      return makeEntry({ key: abilityKey('petAbilities', name), name, kind, hit, extra: { tag } })
    },
    equipment(list) {
      return (Array.isArray(list) ? list : [])
        .filter((e) => Array.isArray(e) && cleanText(e[0]))
        .map((e) => ({ name: String(e[0]).trim(), qty: Number.isInteger(e[1]) && e[1] > 0 ? e[1] : 1 }))
    },
  }
}

/** The title the card will get, known before the build so stored answers can be found by the card key. */
function titleHint(subject) {
  if (subject.kind === 'eidolon') return 'Eidolon'
  if (subject.kind === 'familiar') return subject.entry.name
  return null
}

/** Detect pets and build their cards, in display order. Kinds with no registered builder yield no card. */
function buildPets({ build, derived, resolver, warn, petAnswers }) {
  const subjects = detectPets(build, warn)
  const env = makeEnv({ build, derived, resolver, warn, petAnswers })
  const petKey = createKeyer()
  const pets = []
  for (const subject of subjects) {
    const builder = builderFor(subject.kind)
    if (!builder) continue
    env.cardIndex = pets.length // the index this card will have in pets[], for warning paths
    env.petKey = petKey.peek('pets', cleanText(titleHint(subject)) || KIND_LABEL[subject.kind])
    const partial = builder.build(subject, env)
    if (!partial) continue
    const card = { ...blankCard(subject.kind), ...partial }
    card.title = cleanText(partial.title) || KIND_LABEL[subject.kind]
    card.key = petKey('pets', card.title)
    pets.push(card)
  }
  return pets
}

module.exports = { buildPets, blankCard, KIND_LABEL }
