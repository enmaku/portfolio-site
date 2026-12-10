'use strict'
// Animal companions (SPEC "Animal companion"; worked numbers: pet-goldens.md section 1). The numbers live in
// ../animalCompanion.js. Number-changing feats are assigned across all companions, so the first companion built
// for an `env` builds every companion once and later subjects take their card from that result.
const { HINTS } = require('../../tables')
const { buildAnimalCompanionCards } = require('../animalCompanion')

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const cache = new WeakMap()

function cardsFor(env) {
  if (cache.has(env)) return cache.get(env)
  const companions = (Array.isArray(env.build.pets) ? env.build.pets : [])
    .map((entry, index) => ({ entry, index }))
    .filter((c) => isObject(c.entry))
  const rowKey = { petSkills: env.keys.skill, petAttacks: env.keys.attack, petAbilities: env.keys.ability }
  const keyFor = (section, name) => (rowKey[section] ? rowKey[section](name) : `${section}:${name}`)
  const { cards, warnings } = buildAnimalCompanionCards(env.build, {
    companions,
    keyFor,
    barding: (name) => {
      const hit = env.resolver.resolveItem(name, HINTS.item)
      const item = hit && hit.entry.data.item
      return item && Number.isFinite(item.acBonus) ? { acBonus: item.acBonus, dexCap: Number.isFinite(item.dexCap) ? item.dexCap : null } : null
    },
  })
  for (const w of warnings) env.warn(w.code, w.path, w.detail)
  const byIndex = new Map(companions.map((c, i) => [c.index, cards[i]]))
  cache.set(env, byIndex)
  return byIndex
}

function build(subject, env) {
  const card = cardsFor(env).get(subject.index)
  if (!card) return null
  const { key, kind, ...partial } = card // the core assigns key and kind
  return partial
}

module.exports = { kind: 'animalCompanion', build }
