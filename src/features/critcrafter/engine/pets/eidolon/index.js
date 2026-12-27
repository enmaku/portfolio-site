// Eidolons: the type the plan's Eidolon choice gives, the choices the pet makes besides (attribute spread, attacks, boosts),
// and (numbers.js) what it comes to. It has no Hit Points of its own: it shares the character's.
import table from '../../../../../../functions/critcrafter/data/pets/eidolons.json' with { type: 'json' }
import { capital } from '../../text/labels.js'
import { chooseEvolution, chosenAbilities, energyResistances, evolutionChoices, evolvedTraits } from './evolutions.js'
import { eidolonTradition } from '../../casting/casters.js'
import { BOOST_LEVELS, ENERGY_HEART, PHYSICAL, PRIMARY, RANGED, SECONDARY } from './data.js'
import { ATTRIBUTES, attributesOf, heldBy, numbers } from './numbers.js'

const FEATURE = 'classFeature:eidolon'
const ROWS = new Map(table.rows.map((r) => [`classFeature:${r.key}`, r]))
const LABELS = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }
const ROLE = { primary: 'Primary', secondary: 'Secondary' }
const slotOf = (e) => (e.home.includes('#') ? e.home.split('#')[0] : e.home)

const held = (build, id) => build.entries.find((e) => e.entry.id === id)
const typeIn = (build) => build.entries.find((e) => ROWS.has(e.entry.id))

function grants(build) {
  const e = typeIn(build) || held(build, FEATURE)
  return e ? [{ level: e.level, entry: e.entry, home: slotOf(e) }] : []
}

const plain = (html) => (html || '').replace(/<\/(p|li|h\d)>|<hr\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

/** The type's abilities as its text gives them: { 1: initial, 7: symbiosis, 17: transcendence }. */
function typeAbilities(entry, level) {
  const text = plain(entry?.description).replaceAll('(ceil(@actor.level / 2))', String(Math.ceil(level / 2))).replaceAll('basic basic', 'basic')
  const marks = [...text.matchAll(/(Initial|Symbiosis|Transcendence) \((1st|7th|17th)\)\s*—?\s*/g)]
  return Object.fromEntries(marks.map((m, i) => [m[1], text.slice(m.index + m[0].length, marks[i + 1]?.index).trim()]))
}

const isEvolution = (e) => e.entry.system.traits?.value?.includes('evolution')
const evolutionsOf = (build) => build.entries.filter(isEvolution)

const speedsOf = (row, has) => {
  const speeds = { ...row.speeds }
  if (has('feat:alacritous-action') && speeds.land) speeds.land += 10
  if (has('feat:amphibious-form') && !speeds.swim) speeds.swim = Math.min(speeds.land, 25)
  if (has('feat:airborne-form') && !speeds.fly) speeds.fly = speeds.land
  if (has('feat:burrowing-form') && !speeds.burrow) speeds.burrow = 15
  return speeds
}

function sensesOf(row, has) {
  const senses = [row.senses.text]
  if (has('feat:expanded-senses')) senses.push('low-light vision', 'darkvision', 'scent (imprecise) 30 feet')
  if (has('feat:vibration-sense')) senses.push('tremorsense (imprecise) 30 feet', ...(has('feat:amphibious-form') ? ['wavesense (imprecise) 30 feet'] : []))
  return [...new Set(senses.filter(Boolean))]
}

const attackIn = (own, role) => (own.attacks || []).find((a) => a.role === role)
/** The name the user gave an attack, or ''. */
const formOf = (attack, role) => (attack && attack.name !== ROLE[role] ? attack.name : '')

/** The starting attacks' traits as the table gives them, by role. */
const baseTraits = (own) => ({
  ...(PRIMARY[attackIn(own, 'primary')?.option] && { primary: PRIMARY[attackIn(own, 'primary').option].traits }),
  secondary: SECONDARY.traits,
})

// A primary profile leads with its trait, then its dice: the rules give four of them 1d8, and the form (claw, jaws, horn…)
// is the player's to choose in the choice below.
const blockOptions = Object.entries(PRIMARY).map(([id, a]) => ({ id, name: `${a.name} (1d${a.faces})`, fx: `A primary unarmed attack dealing 1d${a.faces} damage. ${a.text} Its form (claw, jaws, horn…) is chosen below.` }))
const typeOptions = (types) => types.map((t) => ({ id: `damage:${t}`, name: capital(t), fx: `The attack deals ${t} damage.` }))

function choices({ build, record }) {
  const own = record?.eidolon || {}
  const type = typeIn(build)
  const from = grants(build)[0]
  const level = from?.level ?? 1
  const row = ROWS.get(type?.entry.id || own.type?.id)
  const out = [{ key: 'type', level, label: 'Eidolon type', kind: 'info', value: row ? row.name : own.type?.name || 'Not chosen', text: 'The eidolon’s type is a choice of your plan.' }]
  if (!row) return out
  const source = row.name
  out.push({ key: 'preset', level, label: 'Attribute spread', kind: 'single', source, value: own.preset || null,
    options: row.presets.map((p) => ({ id: `preset:${p.name}`, name: p.name, fx: `${ATTRIBUTES.map((a) => `${LABELS[a]} ${p[a] >= 0 ? '+' : ''}${p[a]}`).join(', ')}. +${p.acItem} item bonus to AC, Dexterity cap +${p.dexCap}.` })) })
  if (row.sizes.length > 1) {
    out.push({ key: 'size', level, label: 'Size', kind: 'single', sub: true, optional: true, source, value: own.size || 'Medium', options: row.sizes.map((s) => ({ id: `size:${s}`, name: s, fx: `A ${s} eidolon.` })) })
  }
  const energy = evolutionsOf(build).some((e) => e.entry.id === 'feat:energy-heart') ? ENERGY_HEART : []
  const primary = attackIn(own, 'primary')
  out.push({ key: 'attack:primary', level, label: 'Primary attack', kind: 'single', source: 'Eidolon unarmed attacks', value: blockOptions.find((o) => o.id === primary?.option)?.name || null, options: blockOptions })
  for (const role of ['primary', 'secondary']) {
    const attack = attackIn(own, role)
    out.push({ key: `form:${role}`, level, label: `${ROLE[role]} attack form (claw, jaws, fist…)`, kind: 'text', sub: true, optional: true, value: formOf(attack, role) || null })
    out.push({ key: `damage:${role}`, level, label: `${ROLE[role]} attack damage type`, kind: 'single', sub: true, value: attack?.damageType ? capital(attack.damageType) : null, options: typeOptions([...PHYSICAL, ...energy]) })
  }
  for (const at of BOOST_LEVELS) {
    const picked = (own.boosts?.[at] || []).map((a) => LABELS[a])
    out.push({ key: `boosts:${at}`, level: at, label: `Level ${at} attribute boosts`, kind: 'boosts', count: 4, source: 'Eidolon advancement: four different attributes', selected: picked,
      value: picked.join(', ') || null, ...(picked.length && picked.length < 4 ? { short: true } : {}),
      options: ATTRIBUTES.map((a) => ({ id: `attribute:${a}`, name: LABELS[a], fx: '' })) })
  }
  const transcendent = held(build, 'classFeature:eidolon-transcendence')
  if (transcendent) {
    out.push({ key: 'transcendence', level: transcendent.level, label: 'Transcendence attribute', kind: 'single', source: 'Eidolon Transcendence', value: LABELS[own.transcendence] || null,
      options: ATTRIBUTES.map((a) => ({ id: `attribute:${a}`, name: LABELS[a], fx: `+1 to the eidolon’s ${LABELS[a]} modifier.` })) })
  }
  out.push(...evolutionChoices(build, own, baseTraits(own), eidolonTradition(build, build.character.level)))
  const feats = evolutionsOf(build)
  out.push({ key: 'evolutions', level: 2, label: 'Evolution feats', kind: 'info', value: feats.length ? feats.map((e) => e.entry.name).join(', ') : 'None', text: 'Evolution feats are class feats: take them in your plan’s class feat slots.' })
  return out
}

const short = (id) => id.slice(id.indexOf(':') + 1)

function choose(record, key, option, { build }) {
  const own = { ...record.eidolon }
  const type = typeIn(build)
  if (type) own.type = { id: type.entry.id, name: type.entry.name }
  const evolved = chooseEvolution(own, key, option)
  if (evolved) return { eidolon: evolved }
  const [what, rest] = key.split(':')
  if (what === 'preset' || what === 'size') {
    if (option) own[what] = option.name
    else delete own[what]
  } else if (what === 'transcendence') {
    if (option) own.transcendence = short(option.id)
    else delete own.transcendence
  } else if (what === 'boosts') {
    const boosts = { ...own.boosts }
    if (option?.length) boosts[rest] = option.slice(0, 4).map((o) => short(o.id))
    else delete boosts[rest]
    if (Object.keys(boosts).length) own.boosts = boosts
    else delete own.boosts
  } else {
    const had = attackIn(own, rest)
    const next = { role: rest, name: ROLE[rest], ...(rest === 'primary' ? {} : { option: SECONDARY.id }), ...had }
    if (what === 'attack') {
      if (option) next.option = option.id
      else delete next.option
    } else if (what === 'form') next.name = option || ROLE[rest]
    else if (option) next.damageType = short(option.id)
    else delete next.damageType
    const list = [...(own.attacks || []).filter((a) => a !== had), next]
    own.attacks = ['primary', 'secondary'].map((role) => attackIn({ attacks: list }, role)).filter(Boolean)
  }
  return { eidolon: own }
}

function card({ build, record, level, master }) {
  const own = record?.eidolon || {}
  const list = choices({ build, record })
  const has = heldBy(build, level)
  const type = typeIn(build)
  const id = type?.entry.id || own.type?.id
  const row = ROWS.get(id)
  const preset = row?.presets.find((p) => p.name === own.preset)
  const dedication = build.at(level).data.class?.slug !== 'summoner'
  const sub = [row ? row.name.replace(/ Eidolon$/, '') : own.type?.name, own.preset].filter(Boolean).join(' · ')
  const base = { choices: list, sub, sharedHp: true, abilities: [], attacks: [], speeds: [], senses: [], size: '', mods: {}, credit: row ? `${row.title} (${row.license})` : null }
  if (!preset) {
    const note = !row ? (own.type ? 'Numbers not available' : 'Choose its type in your plan') : 'Choose an attribute spread'
    return { ...base, note, stats: null }
  }
  const attributes = attributesOf({ preset, level, boosts: own.boosts, transcendence: has('classFeature:eidolon-transcendence') ? own.transcendence : null, dedication })

  const primary = attackIn(own, 'primary')
  const block = PRIMARY[primary?.option]
  const attack = (role, stats) => {
    const mine = attackIn(own, role)
    return { role, name: formOf(mine, role) || ROLE[role], faces: stats.faces, traits: stats.traits, type: mine?.damageType || 'physical' }
  }
  // Ranged Combatant's damage type is a choice of the feat, in the plan.
  const combatant = build.entries.find((e) => e.entry.id === 'feat:ranged-combatant' && e.level <= level)
  const attacks = [
    ...(block ? [attack('primary', block)] : []),
    attack('secondary', SECONDARY),
    ...(combatant ? [{ role: 'ranged', name: 'Ranged', faces: RANGED.faces, traits: RANGED.traits, type: combatant.selections.rangedCombatant || 'physical', ranged: true }] : []),
  ]
  const size = has('feat:towering-size') ? 'Huge' : has('feat:hulking-size') ? 'Large' : own.size || (row.sizes.length > 1 ? 'Medium' : row.sizes[0])
  const traits = evolvedTraits(build, level, own, baseTraits(own))
  for (const a of attacks) if (traits[a.role]) a.traits = traits[a.role]
  if (size === 'Large' || size === 'Huge') for (const a of attacks) a.traits = [...a.traits, `reach ${size === 'Huge' ? 15 : 10} feet`]

  const own1 = typeAbilities(type?.entry || build.book.get(id), level)
  const abilities = [
    ...(!dedication || has('feat:initial-eidolon-ability') ? [['Initial ability', own1.Initial]] : []),
    ...(has('classFeature:eidolon-symbiosis') ? [['Symbiosis', own1.Symbiosis]] : []),
    ...(has('classFeature:eidolon-transcendence') ? [['Transcendence', own1.Transcendence]] : []),
  ].filter(([, text]) => text)
  if (has('classFeature:twin-juggernauts')) abilities.push(['Twin Juggernauts', 'A success on a Fortitude save is a critical success.'])
  if (has('classFeature:shared-resolve')) abilities.push(['Shared Resolve', 'A success on a Will save is a critical success.'])
  const resist = energyResistances(build, level, own)
  if (has('feat:energy-heart')) {
    abilities.push(['Energy resistance', resist.length ? `Resistance ${resist[0].value} to ${resist.map((r) => r.key).join(' and ')}.` : 'Choose the energy of its heart as an attack’s damage type.'])
  }
  for (const e of evolutionsOf(build)) if (e.level <= level) abilities.push([e.entry.name, plain(e.entry.description)])

  abilities.push(...chosenAbilities(build, level, own))
  if (has('feat:resilient-shell')) resist.push({ key: 'physical', label: 'physical', value: level >= 17 ? 6 : 5 })
  return {
    ...base, note: block ? null : 'Choose its primary attack', abilities, size, senses: sensesOf(row, has), mods: attributes,
    ...(resist.length ? { damageRules: { resist, weak: [] } } : {}),
    ...numbers({ build, level, master: master(), attributes, preset, dedication, speeds: speedsOf(row, has), attacks, vigilant: has('feat:ever-vigilant-senses'), spellRepelling: has('feat:spell-repelling-form') }),
  }
}

export default {
  kind: 'eidolon', key: 'eidolon', label: 'Eidolon',
  refs: [],
  grants, card, choose,
}
