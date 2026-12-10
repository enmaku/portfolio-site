'use strict'
// Pet answers (spec #653): the user's choices for what Pathbuilder's export leaves out. The viewer posts
// `petAnswers` as { [petKey]: { id, eidolon?: {...}, familiar?: {...} } }; this module validates them. The
// function is stateless and never logs an answer (only a count, in the handler). Warning details never
// quote an answer.
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

const ATTRIBUTES = [
  ['str', 'Strength'],
  ['dex', 'Dexterity'],
  ['con', 'Constitution'],
  ['int', 'Intelligence'],
  ['wis', 'Wisdom'],
  ['cha', 'Charisma'],
]
const ATTRIBUTE_OPTIONS = ATTRIBUTES.map(([value, label]) => ({ value, label }))
const ATTRIBUTE_IDS = ATTRIBUTES.map(([id]) => id)

/**
 * The stored record for one pet, or null. A record whose fingerprint differs from the current pet's is a
 * stranger's choices: ignored with `pet_answers_stale`. `path` is the warning path (`pets[i]`).
 */
function recordFor(petAnswers, petKey, fingerprint, warn, path) {
  if (!isObject(petAnswers) || !(petKey in petAnswers)) return null
  const rec = petAnswers[petKey]
  if (!isObject(rec) || rec.id !== fingerprint) {
    warn('pet_answers_stale', path, 'Stored answers belong to a different pet and were ignored')
    return null
  }
  return rec
}

const invalid = (warn, path, question) => warn('pet_answer_invalid', path, `A stored answer for "${question}" is not valid and was ignored`)

/** Keep a one-of answer only if it is one of `values`. */
function pickOne(value, values, warn, path, question) {
  if (value === undefined || value === null) return null
  if (typeof value === 'string' && values.includes(value)) return value
  invalid(warn, path, question)
  return null
}

/** Keep an N-of-M answer only if it is exactly `n` distinct allowed values (returned in option order). */
function pickN(value, values, n, warn, path, question) {
  if (value === undefined || value === null) return null
  if (Array.isArray(value) && value.length === n && new Set(value).size === n && value.every((v) => values.includes(v))) {
    return values.filter((v) => value.includes(v))
  }
  invalid(warn, path, question)
  return null
}

module.exports = { isObject, recordFor, pickOne, pickN, invalid, ATTRIBUTE_OPTIONS, ATTRIBUTE_IDS }
