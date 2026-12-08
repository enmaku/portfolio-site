'use strict'
// Shared helpers for the derived-pet builders (eidolon.js, construct.js). Pure; no I/O.
const { line, ABILITY_IDS, ABILITY_NAMES, RANK_NAMES } = require('../derived/stat')
const { createKeyer, makeEntry, cleanText } = require('../entries')

const arr = (v) => (Array.isArray(v) ? v : [])

const abilityModLine = (id, mod) => line(ABILITY_NAMES[id], mod, 'ability')
const abilityMods = (mods, ids = ABILITY_IDS) => ids.map((id) => ({ id, mod: mods[id] }))

/** Proficiency (and level when trained or better) for a pet's own rank; untrained is a 0 line. */
function rankLines(rank, level) {
  if (!rank) return [line('Untrained', 0, 'proficiency')]
  return [line(RANK_NAMES[rank], rank, 'proficiency'), line('Level', level, 'level')]
}

/** Feat names of the export (tuple element 0) and special names, cleaned. */
const featList = (build) => arr(build.feats).filter(Array.isArray).map((t) => ({ name: cleanText(t[0]), featType: String(t[2] || '') })).filter((f) => f.name)
const specialList = (build) => arr(build.specials).map(cleanText).filter(Boolean)

const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()

/**
 * Builder context: a warning collector, a keyer shared by all pets (so 'petAbilities:' and 'petAttacks:'
 * keys are numbered across every pet) and an ability factory. `opts.hit(name)` looks a name up in the
 * rules corpus and returns a resolver hit or null (a miss shows name plus AoN link).
 */
function createBuilderContext(opts = {}) {
  const warnings = []
  const keyer = opts.keyer || createKeyer()
  const startIndex = Number.isInteger(opts.startIndex) ? opts.startIndex : 0
  return {
    warnings,
    keyer,
    startIndex,
    warn: (code, path, detail) => warnings.push({ code, path, detail }),
    ability(name, tag) {
      const hit = opts.hit ? opts.hit(name) : null
      return makeEntry({ key: keyer('petAbilities', name), name, kind: 'feat', hit: hit || null, extra: { tag } })
    },
  }
}

/** A pet card with every field present, null or empty where it does not apply. */
function baseCard(fields) {
  return {
    key: '',
    kind: '',
    title: '',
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
    ...fields,
  }
}

const SPEED_ORDER = ['land', 'fly', 'swim', 'climb', 'burrow']
const speedList = (speeds) => SPEED_ORDER.filter((t) => Number.isInteger(speeds[t])).map((type) => ({ type, feet: speeds[type] }))

module.exports = { arr, abilityModLine, abilityMods, rankLines, featList, specialList, sameName, createBuilderContext, baseCard, speedList, line }
