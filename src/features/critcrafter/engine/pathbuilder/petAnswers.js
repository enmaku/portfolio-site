// The pet answers given in the character viewer (viewer/petAnswers.js, spec #653), made into this editor's choices. They are
// the player's own words for what Pathbuilder leaves out. A stored record says which pet it answered by a fingerprint of the
// export (functions/critcrafter/pets); one whose fingerprint matches no pet here is another pet's, and is left.
import { nameKey } from './names.js'

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const attribute = (a) => `attribute:${a}`
const skillKey = (name) => String(name).toLowerCase()

const fingerprintOf = (build, entry) => {
  const feats = (build.feats || []).map((f) => nameKey(f[0]))
  const petFeat = feats.includes('pet') && ![...feats, ...(build.specials || []).map(nameKey)].some((k) => k.includes('familiar'))
  return `familiar:${petFeat ? 'pet:' : ''}${nameKey(entry.specific || '')}`
}

/**
 * @param {import('../session.js').Session} session the character as imported; its choices are made on it
 * @param {object} build the export's `build`
 * @param {object} stored the viewer's answers for this Pathbuilder id, `{ [petKey]: { id, eidolon?, familiar? } }`
 * @returns {string[]} the pets that got an answer, by name
 */
export function applyPetAnswers(session, build, stored) {
  const records = Object.values(stored || {}).filter((r) => isObj(r) && typeof r.id === 'string')
  const copied = []
  const pet = (key) => session.view.pets.find((p) => p.key === key)
  const choice = (key, id) => pet(key)?.choices.find((c) => c.key === id)
  const answer = (key, id, value) => {
    const c = choice(key, id)
    const found = [value].flat().map((v) => c?.options?.find((o) => o.id === v))
    if (!c || found.some((o) => !o || o.why) || c.value) return
    session.apply({ type: 'pet', pet: key, choice: id, value })
    const name = pet(key).name || pet(key).label
    if (!copied.includes(name)) copied.push(name)
  }

  const eidolon = records.find((r) => r.eidolon && r.id === `eidolon:${nameKey(choice('eidolon', 'type')?.value)}`)?.eidolon
  if (eidolon) {
    if (eidolon.preset) answer('eidolon', 'preset', `preset:${eidolon.preset}`)
    for (const [level, picked] of Object.entries(eidolon.boosts || {})) if (Array.isArray(picked)) answer('eidolon', `boosts:${level}`, picked.map(attribute))
    if (eidolon.transcend) answer('eidolon', 'transcendence', attribute(eidolon.transcend))
  }

  const left = records.filter((r) => r.familiar)
  for (const [i, entry] of (build.familiars || []).entries()) {
    const id = fingerprintOf(build, entry || {})
    const at = left.findIndex((r) => r.id === id)
    if (at < 0) continue
    const [{ familiar }] = left.splice(at, 1)
    const key = i ? `familiar-${i + 1}` : 'familiar'
    if (familiar.skilledSkill) {
      const row = pet(key)?.choices.find((c) => c.key.startsWith('skill:') && !c.value)
      if (row) answer(key, row.key, skillKey(familiar.skilledSkill))
    }
    if (familiar.fastSpeed) answer(key, 'speed', familiar.fastSpeed)
  }
  return copied
}
