// What a companion comes to: the young animal's row, then mature, the incredible type, the one-time specialized bonuses and each
// specialization, as the sheet function applies them (functions/critcrafter/pets/animalCompanion.js). Barding's check and Speed
// penalties aren't applied (owner, #525).
import { proficiency } from '../../numbers/proficiency.js'
import { SKILLS, capital, skillName } from '../../text/labels.js'
import { MATURE_SKILLS, MINDLESS_SKILLS, SIZES, SPECIALIZATIONS } from './data.js'

const NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const WARFARE = 'lore:Warfare'

function newState(row) {
  const skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0]))
  for (const id of ['acrobatics', 'athletics', ...row.skills]) skills[id] = 2
  return {
    abilities: { ...row.abilities }, perception: 2, fortitude: 2, reflex: 2, will: 2, unarmed: 2, unarmored: 2, barding: 2, skills,
    typeSkills: row.skills, hp: [], speeds: { ...row.speeds }, speedMore: [], dice: 1, extra: 0, fire: 0, extraFrom: [], magical: false,
    attackTraits: [], growth: 0, senses: [],
  }
}
const atLeast = (now, rank) => Math.max(now, rank)

function advance(st, { row, level, mature, incredible, specs, changes }) {
  const bump = (inc) => { for (const [id, n] of Object.entries(inc)) st.abilities[id] += n }
  const raise = (id, rank) => { if (!row.flags.mindless || MINDLESS_SKILLS.includes(id)) st.skills[id] = atLeast(st.skills[id] || 0, rank) }
  const up = (id) => raise(id, st.typeSkills.includes(id) ? 6 : 4)
  const status = (type, value, label) => { if (st.speeds[type]) st.speedMore.push({ type, label, value, kind: 'status' }) }

  if (mature) {
    bump({ str: 1, dex: 1, con: 1, wis: 1 })
    st.perception = st.fortitude = st.reflex = st.will = 4
    st.dice = 2
    if (!row.flags.noGrowth) st.growth += 1
    for (const id of MATURE_SKILLS) raise(id, st.typeSkills.includes(id) ? 4 : 2)
  }
  if (incredible) {
    bump(incredible.inc)
    for (const [id, rank] of Object.entries(incredible.skills)) raise(id, rank)
    if (incredible.barding) st.barding = atLeast(st.barding, incredible.barding)
    if (incredible.fire) st.fire = incredible.extra
    else st.extra = incredible.extra
    st.extraFrom.push(incredible.name)
    st.magical = true
    if (incredible.grow && !row.flags.noGrowth) st.growth += 1
    if (incredible.trait) st.attackTraits.push(incredible.trait)
  }
  if (specs.length) {
    bump({ dex: 1, int: 2 })
    st.unarmed = atLeast(st.unarmed, 4)
    st.fortitude = st.reflex = st.will = st.perception = 6
    st.dice = 3
    st.extra *= 2
    st.fire *= 2
    if (st.extraFrom.length) st.extraFrom.push('specialized')
    st.specialized = true
  }
  for (const s of specs) {
    switch (s) {
      case 'ambusher': bump({ dex: 1 }); up('stealth'); st.unarmored = atLeast(st.unarmored, 4); break
      case 'bully': bump({ str: 1, cha: 3 }); up('athletics'); up('intimidation'); break
      case 'daredevil': bump({ dex: 1 }); raise('acrobatics', 6); st.unarmored = atLeast(st.unarmored, 4); break
      case 'racer': case 'racer-swimming': case 'racer-flying':
        bump({ con: 1 }); st.fortitude = 8
        status(s === 'racer-swimming' ? 'swim' : s === 'racer-flying' ? 'fly' : 'land', 10, SPECIALIZATIONS[s].name)
        break
      case 'tracker': bump({ wis: 1 }); up('survival'); break
      case 'wrecker': bump({ str: 1 }); raise('athletics', 6); break
      case 'deep-diver': bump({ con: 1 }); st.speeds.swim = Math.max(st.speeds.swim || 0, 30); raise('athletics', 6); st.barding = atLeast(st.barding, 4); break
      case 'steadfast-strider': bump({ str: 1 }); st.barding = atLeast(st.barding, 4); break
      case 'wildfire-scorcher': bump({ dex: 1 }); st.reflex = 8; st.unarmored = atLeast(st.unarmored, 4); break
      case 'wind-chaser': case 'wind-chaser-flying':
        bump({ dex: 1 }); raise('acrobatics', 6); st.reflex = 8; st.unarmored = atLeast(st.unarmored, 4)
        status(s === 'wind-chaser' ? 'land' : 'fly', 20, SPECIALIZATIONS[s].name)
        break
      case 'auspice':
        bump({ int: 2, wis: 1 }); raise('religion', 4)
        st.hp.push({ label: 'Auspice', value: mascotHp(level) })
        st.speeds.fly = Math.max(st.speeds.fly || 0, row.speeds.land || Math.max(...Object.values(st.speeds)))
        break
      case 'peerless-mascot': {
        bump({ int: 2, wis: 1 })
        st.skills[WARFARE] = 4
        st.hp.push({ label: 'Peerless Mascot', value: mascotHp(level) })
        const best = Math.max(...Object.values(st.speeds))
        st.speeds.climb = Math.max(st.speeds.climb || 0, best)
        st.speeds.swim = Math.max(st.speeds.swim || 0, best)
        break
      }
      default: break
    }
  }
  for (const c of changes) {
    st.attackTraits.push(...(c.traits || []))
    for (const [id, rank] of Object.entries(c.skills || {})) st.skills[id] = atLeast(st.skills[id], rank)
    if (c.performance) st.skills.performance = st.skills.performance >= 2 ? 4 : 2
    // Stealthy Companion raises Stealth only for a specialized ambusher (Player Core).
    if (c.stealthy && specs.includes('ambusher')) st.skills.stealth = st.skills.stealth >= 6 ? 8 : 6
    if (c.speed && (!c.animal || c.animal === row.key)) status('land', c.speed, c.name)
  }
}
const mascotHp = (level) => (level >= 20 ? 30 : level >= 18 ? 25 : 20)

function sizeLabel(row, growth) {
  const grown = row.sizes.map((s) => SIZES[Math.min(SIZES.indexOf(s) + growth, Math.max(3, SIZES.indexOf(s)))])
  const list = [...new Set(row.flags.optionalGrowth && growth > 0 ? [...grown, ...row.sizes] : grown)]
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`
}

/** Splits at the commas outside brackets. */
const senseList = (text) => (text || '').split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean)

function abilitiesOf(row, { level, incredible, specs, changes }) {
  const out = []
  if (row.supportBenefit) out.push(['Support benefit', row.supportBenefit])
  if (incredible && row.advancedManeuver) out.push([`Advanced maneuver: ${row.advancedManeuver.name}`, row.advancedManeuver.text])
  if (row.special) out.push(['Special', row.special])
  const amount = (v) => String(v).replace('@actor.level', String(level))
  const defences = [
    row.immunities.length && `Immunities: ${row.immunities.map((s) => s.replace(/-/g, ' ')).join(', ')}`,
    row.resistances.length && `Resistances: ${row.resistances.map((r) => `${r.type} ${amount(r.value)}`).join(', ')}`,
    row.weaknesses.length && `Weaknesses: ${row.weaknesses.map((r) => `${r.type} ${amount(r.value)}`).join(', ')}`,
  ].filter(Boolean)
  if (defences.length) out.push(['Defences', `${defences.join('. ')}.`])
  if (incredible) out.push([incredible.name, incredible.text])
  for (const s of specs) out.push([SPECIALIZATIONS[s].name, SPECIALIZATIONS[s].text + (s === 'wildfire-scorcher' ? ` (fire resistance ${level})` : '')])
  for (const c of changes) if (c.ridden) out.push([c.ridden, 'While you ride it, your companion gets your +5-foot status bonus to Speed instead of you.'])
  return out
}

/** "1d8 piercing plus poison" as { number, die, type, rider }. */
function parseDamage(row, text, st) {
  const m = text.match(/^(\d+)d(\d+)\s+([a-z]+)(.*)$/i)
  const tail = m[4].match(/^\s*plus\s+(.*?)(?:\s*\(see Special\))?\s*$/i)
  let rider = tail?.[1] || ''
  if (/^poison$/i.test(rider)) rider = row.key === 'wyvern' ? `${1 + st.dice} poison` : `${st.specialized ? 2 : 1}d4 poison`
  return { number: Number(m[1]) * st.dice, faces: Number(m[2]), type: m[3], rider, noStr: /doesn't apply .*strength modifier/i.test(text) }
}

/** @returns {{ stats: object[], attacks: object[], speeds: object[], size: string, senses: string[], abilities: [string,string][], mods: object }} */
export function numbers({ row, level, mature, incredible, specs, changes, barding, variants }) {
  const st = newState(row)
  advance(st, { row, level, mature, incredible, specs, changes })
  const mods = st.abilities
  const ability = (id, value = mods[id], label = NAMES[id]) => ({ label, value, type: 'ability' })
  const ranked = (rank) => proficiency(rank / 2, level, variants)
  const stats = []
  const add = (id, label, base, selectors, more) => stats.push({ id, label, base, selectors, ...more })

  add('hp', 'max HP', [{ label: `${row.name} (ancestry HP)`, value: row.hp, type: 'base' }, { label: `Companion (6 × level ${level})`, value: 6 * level, type: 'base' },
    { label: `Constitution × level ${level}`, value: mods.con * level, type: 'ability' }, ...st.hp.map((h) => ({ ...h, type: 'untyped' }))], ['hp'])

  const cap = barding?.system.dexCap ?? null
  const dex = cap === null ? mods.dex : Math.min(mods.dex, cap)
  add('ac', 'AC', [{ label: 'Base', value: 10, type: 'base' }, ability('dex', dex, dex === mods.dex ? NAMES.dex : `Dexterity (capped at ${cap})`),
    ...ranked(barding ? st.barding : st.unarmored), barding && { label: barding.name, value: barding.system.acBonus, type: 'item' }], ['ac', 'dex-based', 'all'])

  for (const [id, a, rank] of [['fortitude', 'con', st.fortitude], ['reflex', 'dex', st.reflex], ['will', 'wis', st.will]]) {
    add(`save:${id}`, capital(id), [ability(a), ...ranked(rank)], [id, 'saving-throw', `${a}-based`, 'all', 'check'], { rank: rank / 2, attribute: a })
  }
  add('perception', 'Perception', [ability('wis'), ...ranked(st.perception)], ['perception', 'wis-based', 'all', 'check'], { rank: st.perception / 2, attribute: 'wis' })
  for (const [id, rank] of Object.entries(st.skills)) {
    const a = SKILLS[id] || 'int'
    add(`skill:${id}`, skillName(id), [ability(a), ...ranked(rank)], [id === WARFARE ? 'warfare-lore' : id, 'skill-check', `${a}-based`, 'all', 'check'], { rank: rank / 2, attribute: a })
  }

  const attacks = []
  const attack = (name, traits, a, ranged, damage, flat) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const all = [...traits, ...(st.magical ? ['magical'] : []), ...st.attackTraits]
    add(`strike:unarmed:${id}`, `${name} Strike`, [ability(a, mods[a], a === 'dex' && !ranged ? 'Dexterity (finesse)' : NAMES[a]), ...ranked(st.unarmed)],
      ['attack', 'attack-roll', 'strike-attack-roll', `${ranged ? 'ranged' : 'melee'}-strike-attack-roll`, 'unarmed-attack-roll', `${a}-based`, 'all', 'check'], { rank: st.unarmed / 2, attribute: a })
    add(`strike-damage:unarmed:${id}`, `${name} damage`, flat, ['damage', 'strike-damage', ...(flat.some((l) => l.type === 'ability') ? ['str-damage'] : [])])
    attacks.push({ name, traits: all, attack: `strike:unarmed:${id}`, damage: `strike-damage:unarmed:${id}`, dice: damage })
  }
  const extra = st.extra ? { label: st.extraFrom.join(', '), value: st.extra, type: 'untyped' } : null
  const fire = st.fire ? [{ number: 0, faces: null, bonus: st.fire, type: 'fire' }] : []
  for (const atk of row.attacks) {
    const d = parseDamage(row, atk.damage, st)
    const a = atk.traits.includes('finesse') && mods.dex > mods.str ? 'dex' : 'str'
    attack(atk.name, atk.traits, a, false, { number: d.number, faces: d.faces, type: d.type, rider: d.rider, extra: fire }, [!d.noStr && ability('str'), extra].filter(Boolean))
  }

  const speeds = []
  for (const [type, feet] of Object.entries(st.speeds)) {
    const id = type === 'land' ? 'speed' : `speed:${type}`
    add(id, type === 'land' ? 'Speed' : `${capital(type)} Speed`,
      [{ label: row.name, value: feet, type: 'base' }, ...st.speedMore.filter((x) => x.type === type).map((x) => ({ label: x.label, value: x.value, type: x.kind }))],
      ['speed', `${type}-speed`, 'all-speeds'], { min: 5, situational: changes.filter((c) => c.ridden).map((c) => ({ label: `${c.ridden}: +5 status while you ride it`, value: 0, type: 'untyped', text: true })) })
    speeds.push({ type, stat: id })
  }

  return {
    stats, attacks, speeds, size: sizeLabel(row, st.growth), senses: [...senseList(row.senses.text), ...st.senses],
    abilities: abilitiesOf(row, { level, incredible, specs, changes }), mods: { ...mods },
  }
}
