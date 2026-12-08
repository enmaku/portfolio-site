'use strict'
// Pet detection (SPEC "Pets tab" > "Kinds, detection, order"): reads an export and returns the list of
// pet *subjects*, one per card to build, without computing a single number. Each subject names its
// kind; the per-kind builders in ./kinds turn a subject into a card.
//
// Subject shapes (every subject has `kind`):
//   familiar        { entry, index, petFeat, merged, patrons }   entry = build.familiars[index]
//   animalCompanion { entry, index }                             entry = build.pets[index]
//   eidolon         { special, typeName, variant }               special = the exported "<X> Eidolon (<variant>)"
//   construct       { route }                                    'Inventor' | 'Clockwork Reanimator' | 'Lightning Surgeon'
//   follower        { title, ordinal }                           ordinal 1..4
//   swarm, horde    {}
const { cleanText } = require('../entries')
const { nameKey } = require('../nameKey')

const arr = (v) => (Array.isArray(v) ? v : [])
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Display order of kinds (SPEC): eidolon, construct, animal companions, followers, swarm, horde, familiars. */
const KIND_ORDER = ['eidolon', 'construct', 'animalCompanion', 'follower', 'swarm', 'horde', 'familiar']

const MAX_FOLLOWERS = 4
const CONSTRUCT_ROUTES = [
  { route: 'Inventor', specials: ['Construct Innovation'], feats: ['Prototype Companion'] },
  { route: 'Clockwork Reanimator', feats: ['Clockwork Reanimator Dedication'] },
  // The Lightning Surgeon dedication alone gives no construct; `Rise, My Creature!` does.
  { route: 'Lightning Surgeon', feats: ['Rise, My Creature!'] },
]

const EIDOLON_SPECIAL = /^(.+?) Eidolon(?: \((.+)\))?$/i

/** The exported feat names and special names as nameKey sets, plus the raw cleaned lists. */
function namesOf(build) {
  const feats = arr(build.feats).filter((t) => Array.isArray(t)).map((t) => cleanText(t[0])).filter(Boolean)
  const specials = arr(build.specials).map(cleanText).filter(Boolean)
  return { feats, specials, featKeys: feats.map(nameKey), specialKeys: specials.map(nameKey) }
}

/**
 * @param {object} build Pathbuilder `.build`
 * @param {(code: string, path: string, detail: string) => void} warn
 * @returns {object[]} subjects in display order (stable within a kind: export order)
 */
function detectPets(build, warn) {
  const { specials, featKeys, specialKeys } = namesOf(build)
  const hasFeat = (n) => featKeys.includes(nameKey(n))
  const hasSpecial = (n) => specialKeys.includes(nameKey(n))
  const subjects = []

  // Animal companions: the array fixes the kind.
  arr(build.pets).forEach((entry, index) => {
    if (!isObject(entry)) {
      warn('pet_unparsed', `pets[${index}]`, 'A pet entry that is not an object was skipped')
      return
    }
    if (entry.type !== 'Animal Companion') {
      warn('pet_type_unexpected', `pets[${index}]`, `Expected type "Animal Companion", got "${String(entry.type)}"; treated as an animal companion`)
    }
    subjects.push({ kind: 'animalCompanion', entry, index })
  })

  // Familiars, including the Pet feat's pet (exported exactly like a familiar).
  const realFamiliar = [...featKeys, ...specialKeys].some((k) => k.includes('familiar'))
  const petFeat = hasFeat('Pet') && !realFamiliar
  const merged = hasFeat('Pet') && realFamiliar
  const patrons = specials.filter((n) => /^familiar of /i.test(n))
  let firstFamiliar = true
  arr(build.familiars).forEach((entry, index) => {
    if (!isObject(entry) || !Array.isArray(entry.abilities)) return // familiar_unparsed is raised on the Actions path
    subjects.push({ kind: 'familiar', entry, index, petFeat, merged, patrons: firstFamiliar ? patrons : [] })
    firstFamiliar = false
  })

  // Eidolons: a special shaped "<X> Eidolon" or "<X> Eidolon (<variant>)", Manifest Eidolon excluded, deduped.
  const seenEidolon = new Set()
  for (const special of specials) {
    const m = EIDOLON_SPECIAL.exec(special)
    if (!m || /^manifest$/i.test(m[1].trim())) continue
    if (seenEidolon.has(nameKey(special))) continue
    seenEidolon.add(nameKey(special))
    subjects.push({ kind: 'eidolon', special, typeName: m[1].trim(), variant: m[2] ? m[2].trim() : null })
  }

  // Constructs: one per route.
  for (const r of CONSTRUCT_ROUTES) {
    if (arr(r.feats).some(hasFeat) || arr(r.specials).some(hasSpecial)) subjects.push({ kind: 'construct', route: r.route })
  }

  // Followers: 1 + each Additional Follower, at most 4; a Necrologist horde takes one slot (never below one card).
  const necrologist = hasFeat('Necrologist Dedication')
  if (hasFeat('Captain Dedication')) {
    const additional = featKeys.filter((k) => k === nameKey('Additional Follower')).length
    let count = Math.min(MAX_FOLLOWERS, 1 + additional)
    if (necrologist) count = Math.max(1, count - 1)
    for (let ordinal = 1; ordinal <= count; ordinal += 1) {
      subjects.push({ kind: 'follower', ordinal, title: ordinal === 1 ? 'Follower' : `Follower ${ordinal}` })
    }
  }
  if (hasFeat('Swarmkeeper Dedication')) subjects.push({ kind: 'swarm' })
  if (necrologist) subjects.push({ kind: 'horde' })

  return subjects
    .map((s, i) => [s, i])
    .sort((a, b) => KIND_ORDER.indexOf(a[0].kind) - KIND_ORDER.indexOf(b[0].kind) || a[1] - b[1])
    .map(([s]) => s)
}

module.exports = { detectPets, KIND_ORDER, MAX_FOLLOWERS, namesOf }
