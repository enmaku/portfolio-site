'use strict'
// Familiars and the Pet feat's pet (SPEC "Familiar"; worked numbers: pet-goldens.md section 2).
// AC and saves come from the master; Perception, Acrobatics and Stealth from the master's casting attribute.
const { ABILITY_IDS, ABILITY_NAMES, abilityModOf, line, stat } = require('../../derived/stat')
const { HINTS } = require('../../tables')
const { cleanText } = require('../../entries')
const { nameKey } = require('../../nameKey')
const { namesOf } = require('../detect')
const data = require('../familiarData')

const FAMILIAR_MINIMUM = 3
const NOTE_CHOICES = "Choices for Skilled and Resistance aren't in the export"
const NOTE_MERGED = "Pathbuilder merges the Pet feat's pet into this familiar; only one is exported"

const keySet = (list) => new Set(list.map(nameKey))
const MASTER = keySet(data.MASTER_ABILITIES)
const KNOWN = keySet(data.FAMILIAR_ABILITIES)
const CHOICES = keySet(data.CHOICE_ABILITIES)

/**
 * The attribute lines Perception, Acrobatics and Stealth add to level: the highest casting attribute across
 * the spell casters (not Other Spells, not innate) and the focus block, with Alchemical and Elemental overrides
 * replacing that pool; minimum 3. A Pet-feat pet is always the minimum.
 */
function attributeLines(build, { petFeat, featKeys, specialKeys }) {
  if (petFeat) return [line('Pet base', FAMILIAR_MINIMUM, 'base')]
  const has = (n) => featKeys.includes(nameKey(n)) || specialKeys.includes(nameKey(n))
  const kineticist = [build.class, build.dualClass].some((c) => /^kineticist$/i.test(String(c || '').trim())) || has('Kineticist Dedication')
  let pool
  if (has('Alchemical Familiar')) pool = [{ label: `${ABILITY_NAMES.int} (Alchemical Familiar)`, id: 'int' }]
  else if (has('Elemental Familiar') && kineticist) pool = [{ label: `${ABILITY_NAMES.con} (Elemental Familiar)`, id: 'con' }]
  else {
    pool = []
    for (const c of Array.isArray(build.spellCasters) ? build.spellCasters : []) {
      if (!c || /^other spells/i.test(c.name || '') || c.innate || !ABILITY_IDS.includes(c.ability)) continue
      pool.push({ label: `${c.name} (${c.ability})`, id: c.ability })
    }
    for (const byAbility of Object.values(build.focus || {})) {
      for (const id of Object.keys(byAbility || {})) if (ABILITY_IDS.includes(id)) pool.push({ label: `Focus (${id})`, id })
    }
  }
  let best = null
  for (const p of pool) {
    const mod = abilityModOf(build, p.id)
    if (!best || mod > best.mod) best = { ...p, mod }
  }
  return best && best.mod >= FAMILIAR_MINIMUM ? [line(best.label, best.mod, 'ability')] : [line('Familiar minimum', FAMILIAR_MINIMUM, 'base')]
}

/** The master's save, with only item bonuses kept (no circumstance or status), reading "Equals your <save> save". */
function saveFromMaster(save) {
  const kept = save.bonus.breakdown.filter((b) => b.type !== 'circumstance' && b.type !== 'status')
  return stat([line(`Equals your ${save.name} save`, 0, 'untyped'), ...kept])
}

function speedsOf(abilityKeys, specific) {
  const land = specific && 'land' in specific ? specific.land : 25
  const out = land === null ? [] : [{ type: 'land', feet: land }]
  for (const [key, speed] of Object.entries(data.SPEED_ABILITIES)) if (abilityKeys.includes(key)) out.push({ ...speed })
  const order = ['land', 'fly', 'swim', 'climb', 'burrow']
  return out.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
}

function build(subject, env) {
  const { build: pb, level, derived } = env
  const names = namesOf(pb)
  const { entry, petFeat, merged, patrons } = subject
  const specific = cleanText(entry.specific)
  const table = specific ? data.SPECIFIC_FAMILIARS[nameKey(specific)] : null
  const abilityNames = []
  for (const n of entry.abilities.map(cleanText).filter(Boolean)) if (!abilityNames.some((x) => nameKey(x) === nameKey(n))) abilityNames.push(n)
  const abilityKeys = abilityNames.map(nameKey)
  const corgi = nameKey(specific || '') === 'corgi mount' || names.featKeys.includes('corgi mount')

  const hpLines = [line(`Familiar HP (5 × level)`, 5 * level, 'base')]
  if (abilityKeys.includes('tough')) hpLines.push(line('Tough (2 × level)', 2 * level, 'untyped'))
  if (table && table.hpBonus) hpLines.push(line(table.hpBonus.label, table.hpBonus.amount, 'untyped'))

  const attr = attributeLines(pb, { petFeat, ...names })
  const levelLine = line('Level', level, 'level')
  const skills = derived.skills.map((s) => {
    const boosted = ['Perception', 'Acrobatics', 'Stealth'].includes(s.name) || (table && table.diplomacyFromAttribute && s.name === 'Diplomacy')
    return { key: env.keys.skill(s.name), name: s.name, rank: null, bonus: stat(boosted ? [levelLine, ...attr] : [levelLine]) }
  })

  const abilities = abilityNames.map((n) => env.ability(n, { types: HINTS.familiar, tag: MASTER.has(nameKey(n)) ? 'master' : KNOWN.has(nameKey(n)) ? 'familiar' : null }))
  for (const patron of patrons) abilities.push(env.ability(patron, { types: HINTS.special, tag: 'familiar' }))

  const senses = ['low-light vision']
  for (const [key, sense] of Object.entries(data.SENSE_ABILITIES)) if (abilityKeys.includes(key)) senses.push(sense)

  const notes = []
  if (abilityKeys.some((k) => CHOICES.has(k))) notes.push(NOTE_CHOICES)
  if (merged) notes.push(NOTE_MERGED)

  const card = {
    title: cleanText(entry.name),
    subtitle: petFeat ? 'Pet' : specific || 'Familiar',
    repairOnly: abilityKeys.includes('construct'),
    hp: stat(hpLines),
    acFromMaster: true,
    perception: stat([levelLine, ...attr]),
    saves: Object.fromEntries(derived.saves.map((s) => [s.id, saveFromMaster(s)])),
    speeds: speedsOf(abilityKeys, table),
    size: corgi ? 'Small' : 'Tiny',
    senses,
    skills,
    abilities,
    equipment: env.equipment(entry.equipment),
    note: notes.length ? notes.join('. ') : null,
  }
  if (table && table.ac) {
    card.ac = stat([line(table.ac.label, table.ac.amount, 'base'), levelLine])
    card.acFromMaster = false
  }
  return card
}

module.exports = { kind: 'familiar', build }
