'use strict'
// Eidolon cards (SPEC "Pets tab", Eidolon; worked numbers in docs/critcrafter/fixtures/pet-goldens.md, section 3).
//
//   buildEidolonCards(build, opts?) -> { cards, warnings }
//
// `build` is the `.build` of a Pathbuilder export. One card per distinct eidolon type named in
// `specials`; numbers are the level 1 attributes at every level, labelled "base, before attribute
// boosts". `opts` (all optional): `hit(name)` resolves a feat name to a corpus hit for its rules text,
// `keyer` is the sheet-wide row keyer, `startIndex` is the index the first card will have in `pets[]`
// (used only in warning paths). Cards are returned unkeyed by order: key is `pets:eidolon#<n>`.
const { line, stat, normaliseRank } = require('../derived/stat')
const { abilityModLine, abilityMods, rankLines, featList, specialList, sameName, createBuilderContext, baseCard, speedList } = require('./common')

const REMASTER = require('../data/pets/eidolons.json').rows
const LEGACY = require('../data/pets/legacy-eidolons.json').rows

/** Specials that mark an eidolon as a legacy (Secrets of Magic) one. */
const LEGACY_SIGNALS = ['Evolution Feat', 'Unlimited Signature Spells', 'Breath Weapon', 'Spirit Touch', 'Negative Essence']
const UNSUPPORTED_TYPES = ['Elemental Eidolon', 'Swarm Eidolon']

/** Summoner evolution feats (Foundry pf2e pack a70593f, class/summoner, trait `evolution`). Text unless applied. */
const EVOLUTION_FEATS = [
  'Advanced Weaponry', 'Energy Heart', 'Expanded Senses', 'Glider Form', 'Alacritous Action', 'Amphibious Form', 'Magical Understudy',
  'Ranged Combatant', 'Steed Form', 'Bloodletting Claws', 'Defend Summoner', 'Dual Energy Heart', 'Shrink Down', 'Vibration Sense',
  'Blood Frenzy', "Eidolon's Retort", "Eidolon's Wrath", 'Phase Out', 'Constricting Hold', 'Energy Resistance', 'Hulking Size',
  'Magical Adept', 'Miniaturize', 'Surprising Leap', 'Burrowing Form', 'Merciless Rend', 'Nimble Form', 'Protective Bond',
  'Pushing Attack', 'Weighty Impact', 'Grasping Limbs', 'Towering Size', 'Airborne Form', 'Guiding Retort', 'Piercing Jab',
  'Resilient Shell', 'Spell-Repelling Form', "Eidolon's Trample", 'Ever-Vigilant Senses', 'Hobbling Criticals', 'Magical Master',
]
const has = (set, name) => set.some((n) => sameName(n, name))

const EIDOLON_SHAPE = /^(.+?)\s+Eidolon(?:\s*\(.*\))?$/i

function isSummonerClass(build) {
  return sameName(build.class || '', 'Summoner') || sameName(build.dualClass || '', 'Summoner')
}

/** Class schedule (Summoner): Fort and Will expert at 1, Reflex and Perception trained. */
function summonerRanks(level) {
  return {
    fortitude: level >= 11 ? 6 : 4,
    will: level >= 15 ? 6 : 4,
    reflex: level >= 9 ? 4 : 2,
    perception: level >= 3 ? 4 : 2,
    unarmed: level >= 13 ? 6 : level >= 5 ? 4 : 2,
    unarmored: level >= 19 ? 6 : level >= 11 ? 4 : 2,
  }
}

/** Dedication: saves and Perception copy the character's exported ranks; trained (or expert) unarmed and unarmored. */
function dedicationRanks(build, feats) {
  const p = build.proficiencies || {}
  const expertCombat = feats.some((f) => sameName(f.name, 'Expert Combat Eidolon'))
  return {
    fortitude: normaliseRank(p.fortitude),
    will: normaliseRank(p.will),
    reflex: normaliseRank(p.reflex),
    perception: normaliseRank(p.perception),
    unarmed: expertCombat ? 4 : 2,
    unarmored: expertCombat && normaliseRank(p.unarmored) >= 4 ? 4 : 2,
  }
}

/** Resilient rune bonus from Pathbuilder's `res` string ("resilient", "greaterResilient", "majorResilient"). */
function resilientBonus(res) {
  const s = String(res || '').toLowerCase()
  if (!s.includes('resilient')) return 0
  return s.includes('major') ? 3 : s.includes('greater') ? 2 : 1
}

/** Gear the export shows: worn armor potency and resilient, handwraps potency, the Perception item bonus. */
function gearOf(build) {
  const worn = (build.armor || []).find((a) => a && a.worn && a.prof !== 'shield')
  const handwraps = (build.weapons || []).find((w) => w && /handwraps of mighty blows/i.test(String(w.name)))
  const perceptionMods = Object.entries(build.mods || {}).find(([label]) => sameName(label, 'Perception'))
  const itemEntry = perceptionMods && Object.entries(perceptionMods[1] || {}).find(([type]) => /item/i.test(type))
  const n = (v) => (Number.isInteger(v) && v > 0 ? v : 0)
  return {
    armorPotency: worn ? n(worn.pot) : 0,
    resilient: worn ? resilientBonus(worn.res) : 0,
    handwrapsPotency: handwraps ? n(handwraps.pot) : 0,
    perceptionItem: itemEntry ? n(itemEntry[1]) : 0,
  }
}

function pickRow(type, legacy) {
  const name = `${type} Eidolon`
  const find = (rows) => rows.find((r) => sameName(r.name, name))
  const row = legacy ? find(LEGACY) || find(REMASTER) : find(REMASTER)
  return row ? { row, legacy: Boolean(legacy && find(LEGACY)) } : null
}

function evolutionFeatsOf(build) {
  const out = []
  const add = (name) => {
    if (!out.some((n) => sameName(n, name))) out.push(name)
  }
  for (const f of featList(build)) if (has(EVOLUTION_FEATS, f.name) || /evolution feat/i.test(f.featType)) add(f.name)
  for (const s of specialList(build)) if (has(EVOLUTION_FEATS, s)) add(s)
  return out
}

function applyEvolution(row, feats) {
  const names = feats
  const speeds = { ...row.speeds }
  const senses = row.senses && row.senses.text ? [row.senses.text] : []
  let size = row.sizeText || row.sizes.join(' or ')
  const hasF = (n) => has(names, n)
  if (hasF('Alacritous Action') && Number.isInteger(speeds.land)) speeds.land += 10
  if (hasF('Amphibious Form')) {
    if (!Number.isInteger(speeds.swim) && Number.isInteger(speeds.land)) speeds.swim = Math.min(speeds.land, 25)
    else if (!Number.isInteger(speeds.land) && Number.isInteger(speeds.swim)) speeds.land = Math.min(speeds.swim, 25)
  }
  if (hasF('Airborne Form') && !Number.isInteger(speeds.fly)) speeds.fly = Number.isInteger(speeds.land) ? speeds.land : speeds.swim
  if (hasF('Burrowing Form') && !Number.isInteger(speeds.burrow)) speeds.burrow = 15
  if (hasF('Expanded Senses')) senses.push('low-light vision', 'scent (imprecise) 30 feet')
  if (hasF('Vibration Sense')) {
    senses.push('tremorsense (imprecise) 30 feet')
    if (hasF('Amphibious Form')) senses.push('wavesense (imprecise) 30 feet')
  }
  if (hasF('Hulking Size')) size = 'Large'
  if (hasF('Towering Size')) size = 'Huge'
  return { speeds, senses: [...new Set(senses)], size }
}

const signed = (n) => (n >= 0 ? `+${n}` : String(n))

function buildCard({ row, legacy, build, level, feats, ctx, number }) {
  const summoner = isSummonerClass(build)
  const ranks = summoner ? summonerRanks(level) : dedicationRanks(build, feats)
  const gear = gearOf(build)
  const evo = evolutionFeatsOf(build)

  // Dedication: the key attribute is +3 below level 5.
  const presets = row.presets.map((p) => {
    const out = { ...p }
    if (!summoner && level < 5) out[p.key] = Math.min(out[p.key], 3)
    return out
  })

  const acOf = (p) => {
    const lines = [
      line('Base', 10, 'base'),
      line(`Dexterity (cap +${p.dexCap})`, Math.min(p.dex, p.dexCap), 'ability'),
      ...rankLines(ranks.unarmored, level),
      line(`Eidolon item bonus (${p.name})`, p.acItem, 'item'),
    ]
    if (gear.armorPotency) lines.push(line('Armor potency rune', gear.armorPotency, 'item'))
    return stat(lines)
  }
  const saveOf = (id, ability, rank) => {
    const lines = [abilityModLine(id, ability), ...rankLines(rank, level)]
    if (gear.resilient) lines.push(line('Resilient rune', gear.resilient, 'item'))
    return stat(lines)
  }
  const perceptionOf = (p) => {
    const lines = [abilityModLine('wis', p.wis), ...rankLines(ranks.perception, level)]
    if (gear.perceptionItem) lines.push(line('Item bonus', gear.perceptionItem, 'item'))
    if (has(evo, 'Ever-Vigilant Senses')) lines.push(line('Ever-Vigilant Senses', 2, 'circumstance'))
    return stat(lines)
  }
  const strikeOf = (id, p) => {
    const lines = [abilityModLine(id, p[id]), ...rankLines(ranks.unarmed, level)]
    if (gear.handwrapsPotency) lines.push(line('Handwraps potency rune', gear.handwrapsPotency, 'item'))
    return stat(lines)
  }

  const first = presets[0]
  const fortitude = saveOf('con', first.con, ranks.fortitude)
  const will = saveOf('wis', first.wis, ranks.will)
  const perception = perceptionOf(first)

  let note = 'Numbers are base, before attribute boosts (boosts at levels 5, 10, 15 and 20 are not in the export).'
  const second = presets[1]
  if (second) {
    const diffs = []
    const f2 = saveOf('con', second.con, ranks.fortitude).value
    const w2 = saveOf('wis', second.wis, ranks.will).value
    const p2 = perceptionOf(second).value
    if (f2 !== fortitude.value) diffs.push(`Fortitude ${signed(f2)}`)
    if (w2 !== will.value) diffs.push(`Will ${signed(w2)}`)
    if (p2 !== perception.value) diffs.push(`Perception ${signed(p2)}`)
    if (diffs.length) note += ` Fortitude, Will and Perception are shown for ${first.name}; for ${second.name} they differ: ${diffs.join(', ')}.`
  }

  const applied = applyEvolution(row, evo)
  const subtitle = `${row.name.replace(/\s+Eidolon$/i, '')}${legacy ? ' (legacy)' : ''}`
  return baseCard({
    key: `pets:eidolon#${number}`,
    kind: 'eidolon',
    title: 'Eidolon',
    subtitle,
    sharedHp: true,
    perception,
    saves: { fortitude, reflex: null, will },
    abilityMods: abilityMods(first, ['con', 'int', 'wis', 'cha']),
    speeds: speedList(applied.speeds),
    size: applied.size,
    senses: applied.senses,
    abilities: evo.map((n) => ctx.ability(n, 'evolution')),
    presets: presets.map((p) => ({
      label: p.name,
      abilityMods: abilityMods(p, ['str', 'dex']),
      ac: acOf(p),
      reflex: saveOf('dex', p.dex, ranks.reflex),
      attacks:
        p.key === 'dex'
          ? [{ label: 'Finesse Strikes', bonus: strikeOf('dex', p) }, { label: 'Other Strikes', bonus: strikeOf('str', p) }]
          : [{ label: 'Strikes', bonus: strikeOf('str', p) }],
    })),
    note,
    credit: { source: row.title, license: row.license },
  })
}

/** The eidolon-shaped special names of the export (Manifest Eidolon excluded), one per distinct type. */
function eidolonTypes(build) {
  const types = []
  for (const s of specialList(build)) {
    const m = EIDOLON_SHAPE.exec(s.replace(/\u00a0/g, ' '))
    if (!m || sameName(m[1], 'Manifest')) continue
    if (!types.some((t) => sameName(t, m[1]))) types.push(m[1].trim())
  }
  return types
}

/**
 * One card for one eidolon type name, or null (with `eidolon_unrecognized`) when the name is in no table.
 * `number` only feeds the default key; the registry plug-in (kinds/eidolon.js) ignores it.
 */
function buildEidolonFor(build, type, opts = {}, number = 1) {
  const ctx = opts.ctx || createBuilderContext(opts)
  const level = Number(build.level) || 1
  const legacy = specialList(build).some((s) => has(LEGACY_SIGNALS, s)) && isSummonerClass(build)
  const picked = pickRow(type, legacy)
  if (!picked) {
    ctx.warn('eidolon_unrecognized', 'specials', `"${type} Eidolon" names no eidolon type in the base table`)
    return { card: null, warnings: ctx.warnings }
  }
  if (has(UNSUPPORTED_TYPES, picked.row.name)) {
    ctx.warn('eidolon_type_unsupported', `pets[${ctx.startIndex + number - 1}]`, `${picked.row.name} presets differ in more than Str and Dex; no numbers are shown`)
    const card = baseCard({
      key: `pets:eidolon#${number}`,
      kind: 'eidolon',
      title: 'Eidolon',
      subtitle: `${picked.row.name.replace(/\s+Eidolon$/i, '')}${picked.legacy ? ' (legacy)' : ''}`,
      sharedHp: true,
      abilities: evolutionFeatsOf(build).map((n) => ctx.ability(n, 'evolution')),
      note: 'numbers not available for this eidolon type',
    })
    return { card, warnings: ctx.warnings }
  }
  const card = buildCard({ ...picked, build, level, feats: featList(build), ctx, number })
  return { card, warnings: ctx.warnings }
}

function buildEidolonCards(build, opts = {}) {
  const ctx = createBuilderContext(opts)
  const cards = []
  for (const type of eidolonTypes(build)) {
    const { card } = buildEidolonFor(build, type, { ctx }, cards.length + 1)
    if (card) cards.push(card)
  }
  return { cards, warnings: ctx.warnings }
}

module.exports = { buildEidolonCards, buildEidolonFor, eidolonTypes, EVOLUTION_FEATS, LEGACY_SIGNALS }
