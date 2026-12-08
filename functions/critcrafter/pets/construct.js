'use strict'
// Construct companion cards (SPEC "Pets tab", Construct; worked numbers in docs/critcrafter/fixtures/pet-goldens.md, section 4).
//
//   buildConstructCards(build, opts?) -> { cards, warnings }   all routes of the export, in order
//   buildConstructFor(build, route, opts?) -> { card, warnings }   one route card
//
// Routes: 'Inventor', 'Clockwork Reanimator', 'Lightning Surgeon'. Each route applies only its own advancement
// feats; `inventorMods` and Offensive Boost go to the Inventor card only. `opts` as in eidolon.js.
const { line, stat, abilityModLine: _unused } = require('../derived/stat')
const { abilityModLine, abilityMods, rankLines, featList, specialList, sameName, createBuilderContext, baseCard, speedList } = require('./common')
const { cleanText } = require('../entries')

const ROW = require('../data/pets/construct.json').rows[0]

const NOTE_SITUATIONAL = 'Situational modifications are listed as text and not included in the numbers'

const ROUTES = {
  Inventor: {
    detect: { specials: ['Construct Innovation'], feats: ['Prototype Companion'] },
    tiers: [
      [1, ['Advanced Construct Companion']],
      [2, ['Incredible Construct Companion']],
      [3, ['Paragon Companion', 'Paragon Construct Companion']],
    ],
    listed: ['Construct Innovation', 'Prototype Companion', 'Collapse Construct', 'Construct Shell'],
  },
  'Clockwork Reanimator': {
    detect: { feats: ['Clockwork Reanimator Dedication'] },
    tiers: [
      [1, ['Advanced Reanimated Companion']],
      [2, ['Incredible Reanimated Companion']],
      [3, ['Paragon Reanimated Companion']],
    ],
    listed: ['Clockwork Reanimator Dedication'],
  },
  'Lightning Surgeon': {
    // The dedication alone gives no card; Rise, My Creature! does.
    detect: { feats: ['Rise, My Creature!'] },
    tiers: [
      [1, ['Let My Creature Live!']],
      [3, ['A Miracle of Science!']],
    ],
    listed: ['Lightning Surgeon Dedication', 'Lepidstadt Surgeon Dedication', 'Rise, My Creature!'],
  },
}
const ROUTE_ORDER = ['Inventor', 'Clockwork Reanimator', 'Lightning Surgeon']

/** The seven remastered Offensive Boosts, as the bare special names. */
const OFFENSIVE_BOOST = /^(?:Chill|Ignition|Jolt|Momentum|Saws|Spike|Vitriol) \(([A-Za-z]+)\)$/

const APPLIED_MODS = [
  'Accelerated Mobility', 'Amphibious Construction', 'Increased Size', 'Sensory Array', 'Projectile Launcher',
  'Durable Construction', 'Climbing Limbs', 'Flight Chassis', 'Miracle Gears',
]
const TEXT_MODS = [
  'Antimagic Construction', 'Resistant Coating', 'Turret Configuration', 'Wall Configuration', 'Turret and Wall Configuration',
  'Advanced Weaponry', 'Runic Keystone', 'Wonder Gears', 'Manual Dexterity',
]
const inList = (list, name) => list.some((n) => sameName(n, name))

function hasAny(build, names, specials) {
  const feats = featList(build)
  const sp = specialList(build)
  return (names.feats || []).some((n) => feats.some((f) => sameName(f.name, n))) || (names.specials || []).some((n) => sp.some((s) => sameName(s, n)))
  // `specials` param kept for symmetry with callers
}

const detectRoutes = (build) => ROUTE_ORDER.filter((r) => hasAny(build, ROUTES[r].detect))

const tierOf = (build, route) => {
  const feats = featList(build)
  let tier = 0
  for (const [t, names] of ROUTES[route].tiers) if (names.some((n) => feats.some((f) => sameName(f.name, n)))) tier = Math.max(tier, t)
  return tier
}

const signed = (n) => (n >= 0 ? `+${n}` : String(n))
const bonusText = (n) => (n === 0 ? '' : n > 0 ? `+${n}` : String(n))

function buildConstructFor(build, route, opts = {}, number = 1) {
  const ctx = opts.ctx || createBuilderContext(opts)
  const level = Number(build.level) || 1
  const isInventor = route === 'Inventor'
  const tier = tierOf(build, route)

  // Modifications: Inventor only.
  const mods = []
  if (isInventor) {
    for (const m of Array.isArray(build.inventorMods) ? build.inventorMods : []) {
      const name = m && cleanText(m.selection)
      if (name && !mods.some((x) => sameName(x, name))) mods.push(name)
    }
  }
  const hasMod = (n) => mods.some((m) => sameName(m, n))
  const unknown = mods.filter((m) => !inList(APPLIED_MODS, m) && !inList(TEXT_MODS, m))
  const textual = mods.filter((m) => !inList(APPLIED_MODS, m))
  const index = ctx.startIndex + number - 1
  for (const m of unknown) ctx.warn('construct_mod_unknown', `pets[${index}].abilities`, `Unknown construct modification "${m}" shown as text`)

  const boostSpecial = isInventor ? specialList(build).find((s) => OFFENSIVE_BOOST.test(s)) : null
  const boostText = boostSpecial ? ` plus 1d6 ${OFFENSIVE_BOOST.exec(boostSpecial)[1].toLowerCase()}` : ''

  // Attributes.
  const mod = { ...ROW.abilities }
  const bump = tier >= 3 ? 4 : tier >= 2 ? 3 : tier >= 1 ? 1 : 0
  for (const id of ['str', 'dex', 'con', 'wis']) mod[id] += bump
  if (hasMod('Miracle Gears')) mod.int += 2

  // Ranks.
  const base = 2
  const defenseRank = tier >= 3 ? 6 : tier >= 1 ? 4 : base
  const attackRank = tier >= 3 ? 4 : base
  const unarmoredRank = tier >= 3 ? 4 : base

  const hpLines = [
    line('Construct HP', ROW.hp, 'base'),
    line(`Base HP (6 x level ${level})`, 6 * level, 'base'),
    line(`Constitution (${signed(mod.con)} x level ${level})`, mod.con * level, 'ability'),
  ]
  if (hasMod('Durable Construction')) hpLines.push(line('Durable Construction (level)', level, 'untyped'))

  const save = (id, ability) => stat([abilityModLine(id, ability), ...rankLines(defenseRank, level)])

  // Strikes.
  const dice = tier >= 3 ? 3 : tier >= 1 ? 2 : 1
  const extra = tier >= 3 ? 4 : tier >= 2 ? 2 : 0
  const magical = tier >= 2 ? ['magical'] : []
  const fistDamage = (die, bonus, type) => `${dice}${die}${bonusText(bonus)} ${type}`
  const strikeBonus = (id, ability) => stat([abilityModLine(id, ability), ...rankLines(attackRank, level)])
  const finesseId = mod.dex > mod.str ? 'dex' : 'str'
  const attacks = [
    {
      key: ctx.keyer('petAttacks', 'Fist'),
      name: 'Fist',
      traits: [...magical],
      bonus: strikeBonus('str', mod.str),
      damage: `${fistDamage('d8', mod.str + extra, 'bludgeoning')}${boostText}`,
    },
    {
      key: ctx.keyer('petAttacks', 'Spike'),
      name: 'Spike',
      traits: ['agile', 'finesse', ...magical],
      bonus: strikeBonus(finesseId, mod[finesseId]),
      damage: `${fistDamage('d6', mod.str + extra, 'piercing or slashing')}${boostText}`,
    },
  ]
  if (hasMod('Projectile Launcher')) {
    attacks.push({
      key: ctx.keyer('petAttacks', 'Projectile Launcher'),
      name: 'Projectile Launcher',
      traits: ['propulsive', 'range increment 30 feet', ...magical],
      bonus: strikeBonus('dex', mod.dex),
      damage: `${fistDamage('d4', Math.floor(mod.str / 2) + extra, 'bludgeoning')}${boostText}`,
    })
  }

  // Speeds, size, senses.
  const speeds = { ...ROW.speeds }
  if (hasMod('Accelerated Mobility')) speeds.land = Math.max(speeds.land, 40)
  if (hasMod('Amphibious Construction')) speeds.swim = 25
  if (hasMod('Flight Chassis')) speeds.fly = 25
  if (hasMod('Climbing Limbs')) speeds.climb = Math.floor(speeds.land / 2 / 5) * 5
  const size = hasMod('Increased Size') ? 'Large' : tier >= 1 ? 'Small, Medium or Large' : 'Small or Medium'
  const senses = hasMod('Sensory Array') ? ['low-light vision', 'darkvision', 'tremorsense (imprecise) 30 feet'] : []

  // Abilities: route feats and specials found in the export, the mods, the Offensive Boost.
  const spec = ROUTES[route]
  const feats = featList(build)
  const sp = specialList(build)
  const names = []
  const add = (n) => {
    if (!names.some((x) => sameName(x, n))) names.push(n)
  }
  for (const n of spec.listed) {
    const found = feats.find((f) => sameName(f.name, n)) || null
    const foundS = sp.find((s) => sameName(s, n))
    if (found) add(found.name)
    else if (foundS) add(foundS)
  }
  for (const [, tierNames] of spec.tiers) for (const n of tierNames) if (feats.some((f) => sameName(f.name, n))) add(n)
  mods.forEach(add)
  if (boostSpecial) add(boostSpecial)

  return {
    card: baseCard({
      key: `pets:construct-companion#${number}`,
      kind: 'construct',
      title: 'Construct companion',
      subtitle: route,
      repairOnly: true,
      hp: stat(hpLines),
      ac: stat([line('Base', 10, 'base'), abilityModLine('dex', mod.dex), ...rankLines(unarmoredRank, level)]),
      perception: stat([abilityModLine('wis', mod.wis), ...rankLines(defenseRank, level)]),
      saves: { fortitude: save('con', mod.con), reflex: save('dex', mod.dex), will: save('wis', mod.wis) },
      abilityMods: abilityMods(mod),
      speeds: speedList(speeds),
      size,
      senses,
      attacks,
      abilities: names.map((n) => ctx.ability(n, 'construct')),
      note: textual.length ? NOTE_SITUATIONAL : null,
      credit: { source: ROW.title, license: ROW.license },
    }),
    warnings: ctx.warnings,
  }
}

function buildConstructCards(build, opts = {}) {
  const ctx = createBuilderContext(opts)
  const cards = []
  for (const route of detectRoutes(build)) cards.push(buildConstructFor(build, route, { ctx }, cards.length + 1).card)
  return { cards, warnings: ctx.warnings }
}

module.exports = { buildConstructCards, buildConstructFor, detectRoutes, NOTE_SITUATIONAL }
