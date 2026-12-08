'use strict'
// Animal companion cards for the Pets tab (#615).
//
//   buildAnimalCompanionCards(build, { barding, keyFor, companions }) -> { cards, warnings }
//
// `build` is the `.build` of a Pathbuilder export; by default every `build.pets[]` entry is a companion
// (the array fixes the kind), `companions` ([{ entry, index }]) overrides that for a caller that has
// already filtered. `barding(canonicalName) -> { acBonus, dexCap } | null` is the corpus lookup for
// "Light Barding" / "Heavy Barding" (static defaults apply when it is absent or misses). `keyFor(section, name)`
// numbers keys across all pets (default: a fresh keyer from entries.js). Pure: no I/O.
//
// Numbers come from the pet base table (data/pets/animal-companions.json) advanced by the remaster rules,
// worked in docs/critcrafter/fixtures/pet-goldens.md section 1. Every Stat is sum-checked by construction.

const table = require('../data/pets/animal-companions.json')
const { createKeyer } = require('../entries')
const { CORE_SKILLS } = require('../derived/skills')
const {
  ABILITY_IDS, ABILITY_NAMES, RANK_LETTERS, abilityMod, line, stat, proficiencyLines,
} = require('../derived/stat')

const ROWS = new Map()
for (const r of table.rows) ROWS.set(normalise(r.name), r)
ROWS.set('boarhound', ROWS.get('isgeri-boarhound')) // Pathbuilder's name for the Isgeri Boarhound

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']
const MATURE_SKILLS = ['intimidation', 'stealth', 'survival']
const MINDLESS_SKILLS = ['acrobatics', 'athletics']
const BARDING_DEFAULTS = { 'Light Barding': { acBonus: 1, dexCap: 5 }, 'Heavy Barding': { acBonus: 3, dexCap: 3 } }

function normalise(s) {
  return String(s === undefined || s === null ? '' : s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `${n}` : '')

// ---- advancement data -----------------------------------------------------------------------------

const INCREDIBLE = {
  nimble: { label: 'Nimble', inc: { dex: 2, str: 1, con: 1, wis: 1 }, skills: { acrobatics: 4 }, extra: 2, grow: false },
  savage: { label: 'Savage', inc: { str: 2, dex: 1, con: 1, wis: 1 }, skills: { athletics: 4 }, extra: 3, grow: true },
  indomitable: { label: 'Indomitable', inc: { con: 2, str: 1, dex: 1, wis: 1 }, skills: { athletics: 4 }, barding: 4, extra: 3, grow: true },
}
const GENIE = {
  djinni: { skills: { acrobatics: 4 }, trait: 'air', resist: 'acid' },
  efreeti: { skills: { acrobatics: 4 }, trait: 'fire', fire: true },
  marid: { skills: { athletics: 4 }, trait: 'water' },
  shaitan: { skills: { athletics: 4 }, trait: 'earth' },
}

function incredibleOf(entry) {
  if (!entry.incredible) return { none: true }
  const raw = String(entry.incredibleType || '')
  const key = squash(raw)
  if (INCREDIBLE[key]) return { kind: key, ...INCREDIBLE[key] }
  const m = key.match(/^genietouched(djinni|efreeti|marid|shaitan)$/)
  if (m) {
    const g = GENIE[m[1]]
    return { kind: 'genie', genie: m[1], label: `Genie-Touched (${m[1][0].toUpperCase()}${m[1].slice(1)})`, inc: { wis: 2, str: 1, dex: 1, con: 1 }, skills: g.skills, extra: 3, grow: false, trait: g.trait, fire: Boolean(g.fire) }
  }
  return { unsupported: true }
}

const SPEC_KEYS = [
  'ambusher', 'bully', 'daredevil', 'racer', 'racerswimming', 'racerflying', 'tracker', 'wrecker',
  'deepdiver', 'steadfaststrider', 'wildfirescorcher', 'windchaser', 'windchaserland', 'windchaserflying', 'windchaserfly',
  'auspice', 'peerlessmascot', 'shade', 'spiritblessed',
]
const SPEC_NAMES = {
  ambusher: 'Ambusher', bully: 'Bully', daredevil: 'Daredevil', racer: 'Racer', racerswimming: 'Racer (Swimming)', racerflying: 'Racer (Flying)',
  tracker: 'Tracker', wrecker: 'Wrecker', deepdiver: 'Deep Diver', steadfaststrider: 'Steadfast Strider', wildfirescorcher: 'Wildfire Scorcher',
  windchaser: 'Wind Chaser', windchaserland: 'Wind Chaser - Land', windchaserflying: 'Wind Chaser - Flying', windchaserfly: 'Wind Chaser - Flying',
  auspice: 'Auspice', peerlessmascot: 'Peerless Mascot', shade: 'Shade', spiritblessed: 'Spirit-blessed',
}
// Function-written summaries of each specialization's number changes (not Paizo text).
const SPEC_TEXT = {
  ambusher: 'Dexterity +1; Stealth increases a rank; unarmored defense becomes expert.',
  bully: 'Strength +1, Charisma +3; Athletics and Intimidation increase a rank.',
  daredevil: 'Dexterity +1; Acrobatics becomes master; unarmored defense becomes expert.',
  racer: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its land Speed.',
  racerswimming: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its swim Speed (if it has one).',
  racerflying: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its fly Speed (if it has one).',
  tracker: 'Wisdom +1; Survival increases a rank.',
  wrecker: 'Strength +1; Athletics becomes master.',
  deepdiver: 'Constitution +1; swim Speed 30 feet; Athletics becomes master; barding proficiency becomes expert.',
  steadfaststrider: 'Strength +1; barding proficiency becomes expert.',
  wildfirescorcher: 'Dexterity +1; Reflex becomes legendary; unarmored defense becomes expert; fire resistance equal to its level.',
  windchaser: 'Dexterity +1; Acrobatics becomes master; Reflex becomes legendary; unarmored defense becomes expert; +20 status bonus to Speed.',
  auspice: 'Intelligence +2, Wisdom +1; Religion becomes expert; more maximum Hit Points; fly Speed equal to its land Speed. A celestial or fiend extra (+5 Hit Points, weakness 5) depends on a choice the export does not carry.',
  peerlessmascot: 'Intelligence +2, Wisdom +1; Warfare Lore (expert); more maximum Hit Points; climb and swim Speeds equal to its best Speed.',
  shade: 'Darkvision; resistance 5 to all damage except force; unarmored defense becomes expert (master if nimble).',
  spiritblessed: 'Its attacks gain ghost touch. Only the one-time Specialized changes apply.',
}
SPEC_TEXT.windchaserland = SPEC_TEXT.windchaserflying = SPEC_TEXT.windchaserfly = SPEC_TEXT.windchaser

function parseSpec(s) {
  const k = squash(s)
  if (SPEC_KEYS.includes(k)) return k
  return null
}

// ---- feats that change companion numbers -----------------------------------------------------------

const isMount = (c) => /mount/i.test(String(c.row.special || ''))
const FEATS = {
  'animal trainer dedication': { fit: () => true, pre: true },
  'mature trained companion': { fit: () => true, pre: true },
  'fell rider': { fit: isMount },
  'chorus companion': { fit: () => true },
  'stealthy companion': { fit: (c) => c.specs.includes('ambusher') },
  'nidalese horselord dedication': { fit: (c) => c.row.key === 'horse' },
  'chiardmar steed': { fit: (c) => c.row.key === 'horse' },
  'celestial mount': { fit: isMount },
  'fiendish mount': { fit: isMount },
  'beast lord dedication': { fit: () => true },
  'billowing wings': { fit: (c) => Boolean(c.row.speeds.fly) },
  'gigantic megafauna companion': { fit: (c) => c.row.sizes.some((s) => s === 'Large' || s === 'Huge') },
  'demon-hunting companion': { fit: () => true, text: true },
  'rough rider': { fit: () => true, text: true },
}

// ---- helpers --------------------------------------------------------------------------------------

function splitSenses(text) {
  if (!text) return []
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of text) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

function bardingKind(name) {
  const s = String(name === undefined || name === null ? '' : name).trim()
  if (!s || /^(unarmored|none|no barding|not set)$/i.test(s)) return { none: true }
  const m = s.match(/^barding,?\s*(light|heavy)\b/i) || s.match(/^(light|heavy)\s+barding\b/i)
  if (m) return { canonical: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} Barding` }
  return { unknown: true }
}

/** The canonical barding names a build's companions use, for the caller's corpus prefetch. */
function bardingNames(build) {
  const out = new Set()
  for (const p of (build && build.pets) || []) {
    const k = bardingKind(p && p.armor)
    if (k.canonical) out.add(k.canonical)
  }
  return [...out]
}

function titleOf(entry, subtitle) {
  const name = String(entry.name === undefined || entry.name === null ? '' : entry.name).trim()
  if (!name) return 'Animal companion'
  const suffix = ` - ${subtitle}`
  if (name.length > suffix.length && name.toLowerCase().endsWith(suffix.toLowerCase())) return name.slice(0, name.length - suffix.length).trim() || name
  return name
}

function subtitleOf(entry, inc) {
  const animal = String(entry.animal || '').trim()
  if (entry.incredible && inc && inc.label) return `${inc.label} ${animal}`.trim()
  return `${entry.mature || entry.incredible ? 'Mature' : 'Young'} ${animal}`.trim()
}

const textRules = (text, row) => ({ html: `<p>${escapeHtml(text)}</p>`, license: row ? row.license : 'ORC', remaster: row ? Boolean(row.remaster) : true, source: row ? row.title : 'Pathfinder Player Core' })

function abilityEntry(keyFor, name, text, row) {
  return { key: keyFor('petAbilities', name), name, kind: 'feature', traits: [], cost: null, rules: textRules(text, row), aonUrl: null, tag: 'companion' }
}

function rowCards(keyFor, row, extras) {
  const out = []
  if (row.supportBenefit) out.push(abilityEntry(keyFor, 'Support Benefit', row.supportBenefit, row))
  if (extras.advanced && row.advancedManeuver) out.push(abilityEntry(keyFor, `Advanced Maneuver: ${row.advancedManeuver.name}`, row.advancedManeuver.text, row))
  const special = String(row.special || '').split(/[,;]/).map((s) => s.trim()).filter((s) => s && !/^(mindless|mindless companion|mount)$/i.test(s)).join(', ')
  if (special) out.push(abilityEntry(keyFor, 'Special', row.special && /[a-z]{4,} [a-z]/i.test(row.special) ? row.special : special, row))
  const defences = []
  const fmt = (v) => (typeof v === 'number' ? String(v) : String(v).replace('@actor.level', String(extras.level)))
  if (row.immunities.length) defences.push(`Immunities: ${row.immunities.map((s) => s.replace(/-/g, ' ')).join(', ')}`)
  if (row.resistances.length) defences.push(`Resistances: ${row.resistances.map((r) => `${r.type} ${fmt(r.value)}`).join(', ')}`)
  if (row.weaknesses.length) defences.push(`Weaknesses: ${row.weaknesses.map((r) => `${r.type} ${fmt(r.value)}`).join(', ')}`)
  if (defences.length) out.push(abilityEntry(keyFor, 'Defences', `${defences.join('. ')}.`, row))
  return out
}

function equipmentOf(entry) {
  return (Array.isArray(entry.equipment) ? entry.equipment : [])
    .map((e) => (Array.isArray(e) ? { name: String(e[0]), qty: Number.isInteger(e[1]) ? e[1] : 1 } : { name: String(e), qty: 1 }))
    .filter((e) => e.name)
}

// ---- one companion --------------------------------------------------------------------------------

function newState(row, level) {
  const skills = {}
  for (const [id] of CORE_SKILLS) skills[id] = 0
  skills.acrobatics = 2
  skills.athletics = 2
  for (const id of row.skills) skills[id] = 2
  return {
    abilities: { ...row.abilities },
    perception: 2, fortitude: 2, reflex: 2, will: 2, unarmed: 2, unarmored: 2, barding: 2,
    skills,
    typeSkills: [...row.skills],
    extraSkills: [],
    hpBonus: [],
    baseSpeeds: { ...row.speeds },
    speedAdd: {},
    speedStatus: {},
    dice: 1,
    extraFlat: 0,
    extraFire: 0,
    magical: false,
    attackTraits: [],
    growth: 0,
    sizeCap: 3,
    specialized: false,
    level,
    senseAdd: [],
  }
}

const raiseTo = (cur, target) => (cur >= target ? cur : target)

function advance(c, level, flags) {
  const { row, st, entry } = c
  const bump = (inc) => { for (const [id, n] of Object.entries(inc)) st.abilities[id] += n }
  const raise = (id, target) => {
    if (row.flags.mindless && !MINDLESS_SKILLS.includes(id)) return
    st.skills[id] = raiseTo(st.skills[id], target)
  }
  const up = (id) => raise(id, st.typeSkills.includes(id) ? 6 : 4)
  const statusTo = (type, n) => { st.speedStatus[type] = Math.max(st.speedStatus[type] || 0, n) }

  // Animal Trainer Dedication: Performance replaces the species skill.
  if (flags.animalTrainer) {
    c.replacedSkill = st.typeSkills[0] || null
    for (const id of st.typeSkills) st.skills[id] = id === 'acrobatics' || id === 'athletics' ? 2 : 0
    st.typeSkills = []
    st.skills.performance = 2
  }

  if (entry.mature || entry.incredible) {
    bump({ str: 1, dex: 1, con: 1, wis: 1 })
    st.perception = st.fortitude = st.reflex = st.will = 4
    st.dice = 2
    if (!row.flags.noGrowth) st.growth += 1
    for (const id of MATURE_SKILLS) {
      if (flags.matureTrained && id === (c.replacedSkill || 'survival')) continue
      if (st.typeSkills.includes(id)) raise(id, 4)
      else raise(id, 2)
    }
    if (flags.matureTrained) st.skills.performance = 4
  }

  const inc = c.inc
  if (entry.incredible) {
    bump(inc.inc)
    for (const [id, r] of Object.entries(inc.skills)) raise(id, r)
    if (inc.barding) st.barding = raiseTo(st.barding, inc.barding)
    st.extraFlat += inc.extra
    st.magical = true
    if (inc.grow && !row.flags.noGrowth) st.growth += 1
    if (inc.trait) st.attackTraits.push(inc.trait)
    if (inc.fire) { st.extraFire = inc.extra; st.extraFlat -= inc.extra }
  }

  if (c.specs.length) {
    bump({ dex: 1, int: 2 })
    st.unarmed = raiseTo(st.unarmed, 4)
    st.fortitude = st.reflex = st.will = st.perception = 6
    st.dice = 3
    st.specialized = true
    st.extraFlat *= 2
    st.extraFire *= 2
  }

  const baseLand = row.speeds.land
  for (const s of c.specs) {
    switch (s) {
      case 'ambusher': bump({ dex: 1 }); up('stealth'); st.unarmored = raiseTo(st.unarmored, 4); break
      case 'bully': bump({ str: 1, cha: 3 }); up('athletics'); up('intimidation'); break
      case 'daredevil': bump({ dex: 1 }); raise('acrobatics', 6); st.unarmored = raiseTo(st.unarmored, 4); break
      case 'racer': case 'racerswimming': case 'racerflying': {
        bump({ con: 1 })
        st.fortitude = 8
        const t = s === 'racerswimming' ? 'swim' : s === 'racerflying' ? 'fly' : 'land'
        if (st.baseSpeeds[t]) statusTo(t, 10)
        break
      }
      case 'tracker': bump({ wis: 1 }); up('survival'); break
      case 'wrecker': bump({ str: 1 }); raise('athletics', 6); break
      case 'deepdiver':
        bump({ con: 1 }); st.baseSpeeds.swim = Math.max(st.baseSpeeds.swim || 0, 30); raise('athletics', 6); st.barding = raiseTo(st.barding, 4); break
      case 'steadfaststrider': bump({ str: 1 }); st.barding = raiseTo(st.barding, 4); break
      case 'wildfirescorcher': bump({ dex: 1 }); st.reflex = 8; st.unarmored = raiseTo(st.unarmored, 4); break
      case 'windchaser': case 'windchaserland': case 'windchaserflying': case 'windchaserfly': {
        bump({ dex: 1 }); raise('acrobatics', 6); st.reflex = 8; st.unarmored = raiseTo(st.unarmored, 4)
        const t = s === 'windchaserflying' || s === 'windchaserfly' ? 'fly' : 'land'
        if (st.baseSpeeds[t]) statusTo(t, 20)
        break
      }
      case 'auspice':
        bump({ int: 2, wis: 1 }); raise('religion', 4)
        st.hpBonus.push({ label: 'Auspice', amount: level >= 20 ? 30 : level >= 18 ? 25 : 20 })
        st.baseSpeeds.fly = Math.max(st.baseSpeeds.fly || 0, baseLand || Math.max(...Object.values(st.baseSpeeds)))
        break
      case 'peerlessmascot': {
        bump({ int: 2, wis: 1 })
        st.extraSkills.push({ name: 'Warfare Lore', ability: 'int', rank: 4 })
        st.hpBonus.push({ label: 'Peerless Mascot', amount: level >= 20 ? 30 : level >= 18 ? 25 : 20 })
        const best = Math.max(...Object.values(st.baseSpeeds))
        st.baseSpeeds.climb = Math.max(st.baseSpeeds.climb || 0, best)
        st.baseSpeeds.swim = Math.max(st.baseSpeeds.swim || 0, best)
        break
      }
      case 'shade':
        st.unarmored = raiseTo(st.unarmored, inc.kind === 'nimble' ? 6 : 4)
        if (!/darkvision/.test(String(row.senses.text))) st.senseAdd.push('darkvision')
        break
      default: break
    }
  }
}

function applyFeat(c, name) {
  const { st } = c
  switch (name) {
    case 'fell rider': st.skills.intimidation = raiseTo(st.skills.intimidation, 2); break
    case 'chorus companion': st.skills.performance = st.skills.performance >= 2 ? 4 : 2; break
    case 'stealthy companion': st.skills.stealth = st.skills.stealth >= 6 ? 8 : 6; break
    case 'nidalese horselord dedication': st.speedAdd.land = (st.speedAdd.land || 0) + 5; break
    case 'chiardmar steed': st.speedStatus.land = Math.max(st.speedStatus.land || 0, 5); break
    case 'celestial mount': case 'fiendish mount': st.hpBonus.push({ label: name === 'celestial mount' ? 'Celestial Mount' : 'Fiendish Mount', amount: 40 }); break
    case 'beast lord dedication': st.abilities.int = st.abilities.int < 0 ? 0 : st.abilities.int > 0 ? st.abilities.int + 1 : 0; break
    case 'gigantic megafauna companion': st.sizeCap = 4; break
    case 'billowing wings': st.gust = true; break
    default: break
  }
}

function sizeLabel(c) {
  const { row, st } = c
  const idx = (s) => SIZES.indexOf(s)
  const grown = row.sizes.map((s) => SIZES[Math.min(idx(s) + st.growth, Math.max(st.sizeCap, idx(s)))])
  let list = grown
  if (row.flags.optionalGrowth && st.growth > 0) list = [...grown, ...row.sizes]
  list = [...new Set(list)]
  if (list.length === 1) return list[0]
  return `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`
}

function mods(st) {
  const m = {}
  for (const id of ABILITY_IDS) m[id] = st.abilities[id]
  return m
}

const abLine = (id, amount) => line(ABILITY_NAMES[id], amount, 'ability')

function parseDamage(text) {
  const m = String(text || '').match(/^(\d+)d(\d+)\s+([a-z]+)(.*)$/i)
  return m ? { n: Number(m[1]), die: Number(m[2]), type: m[3], tail: m[4] } : null
}

function damageString(c, attack, ability) {
  const { row, st } = c
  const d = parseDamage(attack.damage)
  if (!d) return attack.damage || null
  const noStr = /doesn't apply .*strength modifier/i.test(attack.damage)
  const flat = (noStr ? 0 : ability.str) + st.extraFlat
  let out = `${d.n * st.dice}d${d.die}${sign(flat)} ${d.type}`
  const m = d.tail.match(/^\s*plus\s+(.*?)(?:\s*\(see Special\))?\s*$/i)
  if (m) {
    let rider = m[1]
    if (/^poison$/i.test(rider)) rider = row.key === 'wyvern' ? `${1 + st.dice} poison` : `${st.specialized ? 2 : 1}d4 poison`
    out += ` plus ${rider}`
  }
  if (st.extraFire) out += ` plus ${st.extraFire} fire`
  return out
}

function buildFull(c, ctx) {
  const { row, entry, st, level } = c
  const a = mods(st)
  const { keyFor } = ctx

  const hp = stat([
    line('Ancestry HP', row.hp, 'base'),
    line('Companion HP per level (6 × level)', 6 * level, 'base'),
    line(`Constitution × level`, a.con * level, 'ability'),
    ...st.hpBonus.map((b) => line(b.label, b.amount, 'untyped')),
  ])

  // AC: barding (corpus item bonus and Dex cap) or unarmored defense.
  let ac = null
  const barding = bardingKind(entry.armor)
  if (barding.none) {
    ac = stat([line('Base', 10, 'base'), abLine('dex', a.dex), ...proficiencyLines(st.unarmored, level)])
  } else if (barding.canonical) {
    const info = (ctx.barding && ctx.barding(barding.canonical)) || BARDING_DEFAULTS[barding.canonical]
    const dex = info.dexCap !== null && info.dexCap !== undefined ? Math.min(a.dex, info.dexCap) : a.dex
    ac = stat([
      line('Base', 10, 'base'),
      abLine('dex', dex),
      ...proficiencyLines(st.barding, level),
      line(barding.canonical, info.acBonus, 'item'),
    ])
    if (dex !== a.dex) ac.breakdown[1].label = `Dexterity (capped at ${info.dexCap})`
  } else {
    ctx.warn('barding_unknown', c.path, `No barding data for "${entry.armor}"`)
  }

  const rankedStat = (id, rank) => stat([abLine(id, a[id]), ...proficiencyLines(rank, level)])
  const perception = rankedStat('wis', st.perception)
  const saves = { fortitude: rankedStat('con', st.fortitude), reflex: rankedStat('dex', st.reflex), will: rankedStat('wis', st.will) }

  const skills = CORE_SKILLS.map(([id, name, ability]) => ({
    key: keyFor('petSkills', name),
    name,
    rank: RANK_LETTERS[st.skills[id]],
    bonus: rankedStat(ability, st.skills[id]),
  }))
  for (const x of st.extraSkills) {
    skills.push({ key: keyFor('petSkills', x.name), name: x.name, rank: RANK_LETTERS[x.rank], bonus: rankedStat(x.ability, x.rank) })
  }

  const attackTraits = (base) => {
    const t = [...base]
    if (st.magical) t.push('magical')
    for (const x of st.attackTraits) t.push(x)
    return t
  }
  const attacks = row.attacks.map((atk) => {
    const finesse = atk.traits.includes('finesse')
    const useDex = finesse && a.dex > a.str
    const id = useDex ? 'dex' : 'str'
    const lines = [abLine(id, a[id]), ...proficiencyLines(st.unarmed, level)]
    if (useDex) lines[0].label = 'Dexterity (finesse)'
    return {
      key: keyFor('petAttacks', atk.name),
      name: atk.name,
      traits: attackTraits(atk.traits),
      bonus: stat(lines),
      damage: damageString(c, atk, { str: a.str }),
    }
  })
  if (st.gust) {
    const half = Math.floor(a.str / 2)
    attacks.push({
      key: keyFor('petAttacks', 'gust'),
      name: 'gust',
      traits: attackTraits(['ranged', 'air', 'propulsive']),
      bonus: stat([abLine('dex', a.dex), ...proficiencyLines(st.unarmed, level)]),
      damage: `${st.dice}d4${sign((half > 0 ? half : 0) + st.extraFlat)} bludgeoning`,
    })
  }

  // Speeds: table row (plus added types), untyped additions, and the best status bonus per Speed.
  const speeds = Object.entries(st.baseSpeeds).map(([type, feet]) => ({ type, feet: feet + (st.speedAdd[type] || 0) + (st.speedStatus[type] || 0) }))

  const abilities = rowCards(keyFor, row, { advanced: Boolean(entry.incredible), level })
  if (c.inc.kind === 'genie') {
    abilities.push(abilityEntry(keyFor, c.inc.label, `Resistance 5 to ${c.inc.genie === 'djinni' ? 'acid' : 'a damage type set by its genie type'}; its Strikes are magical with the ${c.inc.trait} trait; it does not grow further.`, row))
  }
  for (const s of c.specs) abilities.push(abilityEntry(keyFor, SPEC_NAMES[s], SPEC_TEXT[s] + (s === 'wildfirescorcher' ? ` (fire resistance ${level})` : ''), row))
  for (const t of c.featCards) abilities.push(abilityEntry(keyFor, t.name, t.text, row))

  return {
    key: c.key,
    kind: 'animalCompanion',
    title: c.title,
    subtitle: c.subtitle,
    repairOnly: false,
    hp,
    sharedHp: false,
    ac,
    acFromMaster: false,
    perception,
    saves,
    abilityMods: ABILITY_IDS.map((id) => ({ id, mod: a[id] })),
    speeds,
    size: sizeLabel(c),
    senses: [...splitSenses(row.senses.text), ...st.senseAdd],
    skills,
    attacks,
    abilities,
    equipment: equipmentOf(entry),
    presets: [],
    note: null,
    credit: { source: row.title, license: row.license },
  }
}

function buildMinimal(c, ctx) {
  const { row, entry } = c
  return {
    key: c.key,
    kind: 'animalCompanion',
    title: c.title,
    subtitle: c.subtitle,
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
    abilities: row ? rowCards(ctx.keyFor, row, { advanced: false, level: c.level }) : [],
    equipment: equipmentOf(entry),
    presets: [],
    note: 'numbers not available',
    credit: null,
  }
}

// ---- entry point ----------------------------------------------------------------------------------

function buildAnimalCompanionCards(build, opts = {}) {
  const warnings = []
  const warn = (code, path, detail) => warnings.push({ code, path, detail })
  const keyFor = opts.keyFor || createKeyer()
  const level = Math.max(1, Number(build && build.level) || 1)
  const list = opts.companions || ((build && build.pets) || []).map((entry, index) => ({ entry, index }))
  const ctx = { keyFor, warn, barding: opts.barding }

  // Pass 1: lookup, advancement support, titles.
  const comps = list.map(({ entry, index }) => {
    const path = `pets[${index}]`
    const row = ROWS.get(normalise(entry.animal)) || null
    const inc = incredibleOf(entry)
    const specs = (Array.isArray(entry.specializations) ? entry.specializations : []).map(parseSpec)
    const unsupportedAdv = inc.unsupported || specs.some((s) => s === null)
    const subtitle = subtitleOf(entry, inc)
    const c = {
      entry, index, path, row, inc, level, subtitle,
      title: titleOf(entry, subtitle),
      specs: specs.filter(Boolean),
      supported: Boolean(row) && !unsupportedAdv,
      featCards: [],
      st: row ? newState(row, level) : null,
    }
    c.key = keyFor('pets', c.title)
    if (!row) warn('pet_animal_unknown', path, `No base data for the animal "${entry.animal}"`)
    else if (unsupportedAdv) warn('pet_advancement_unsupported', path, 'Advancement is not supported (specialization or incredible type)')
    return c
  })

  // Pass 2: number-changing feats go to the one companion (or the one identifiable fit).
  const numeric = comps.filter((c) => c.supported)
  const featNames = []
  for (const f of (build && build.feats) || []) {
    const name = String(Array.isArray(f) ? f[0] : f && f.name).trim().toLowerCase()
    if (FEATS[name] && !featNames.includes(name)) featNames.push(name)
  }
  const flags = new Map(comps.map((c) => [c, {}]))
  const applied = new Map(comps.map((c) => [c, []]))
  for (const name of featNames) {
    const def = FEATS[name]
    const shown = name.replace(/\b\w/g, (m) => m.toUpperCase())
    const fits = numeric.filter((c) => def.fit(c))
    if (fits.length === 1) {
      const c = fits[0]
      if (def.text) c.featCards.push({ name: shown, text: 'This feat changes no numbers; see the feat for its effect.' })
      else if (name === 'animal trainer dedication') flags.get(c).animalTrainer = true
      else if (name === 'mature trained companion') flags.get(c).matureTrained = true
      else applied.get(c).push(name)
    } else if (numeric.length > 1) {
      const eligible = fits.length ? fits : numeric
      for (const c of eligible) c.featCards.push({ name: shown, text: 'This feat may change this companion\'s numbers, but the export does not say which companion it belongs to, so none were changed.' })
      warn('pet_feat_unassigned', 'feats', `"${shown}" could belong to more than one companion`)
    } else if (numeric.length === 1) {
      numeric[0].featCards.push({ name: shown, text: 'This feat does not fit this companion, so none of its numbers were changed.' })
    }
  }

  const cards = comps.map((c) => {
    if (!c.supported) return buildMinimal(c, ctx)
    ctx.path = c.path
    advance(c, level, flags.get(c))
    for (const name of applied.get(c)) applyFeat(c, name)
    return buildFull(c, { ...ctx })
  })
  return { cards, warnings }
}

module.exports = { buildAnimalCompanionCards, bardingNames }
