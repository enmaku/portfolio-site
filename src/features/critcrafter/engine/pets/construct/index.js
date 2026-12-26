// Construct companions: the entries that give and advance one, the modifications an innovation takes, and (numbers.js) what it
// comes to. A choice is stored under its slot: `construct.modifications.<slot>`, `construct.skills` (Miracle Gears).
import table from '../../../../../../functions/critcrafter/data/pets/construct.json' with { type: 'json' }
import { skillName } from '../../text/labels.js'
import {
  AGES, GRADES, GRANTS, IMMUNE_CONDITIONS, IMMUNITIES, INNOVATION, MIRACLE_COUNT, MIRACLE_SKILLS, MODIFICATIONS, NOTES, RULES, TIERS,
} from './data.js'
import { numbers } from './numbers.js'

const ROW = table.rows[0]
const modId = (slug) => `constructModification:${slug}`
const skillId = (slug) => `constructSkill:${slug}`
const slug = (id) => id.slice(id.indexOf(':') + 1)
const onceOf = (s) => MODIFICATIONS[s]?.once || s
const slotOf = (e) => (e.home.includes('#') ? e.home.split('#')[0] : e.home)

const held = (build, id) => build.entries.find((e) => e.entry.id === id)
const granting = (build) => GRANTS.map((id) => held(build, id)).find(Boolean)

function grants(build) {
  const e = granting(build)
  return e ? [{ level: e.level, entry: e.entry, home: slotOf(e) }] : []
}

/** The modifications the innovation may take, each in its own slot: { slot, label, level, grade, source }. */
function slots(build) {
  if (!held(build, INNOVATION)) return []
  const from = (slot, label, grade, id) => {
    const e = held(build, id)
    return e && { slot, label, grade, level: e.level, source: `${e.entry.name} (level ${e.level})` }
  }
  return [
    // The archetype's innovation comes without one: Basic Modification gives it.
    from('initial', 'Initial modification', 1, held(build, 'class:inventor') ? INNOVATION : 'feat:basic-modification'),
    from('manifold', 'Manifold modification', 1, 'feat:manifold-modifications'),
    from('breakthrough', 'Breakthrough modification', 2, 'classFeature:breakthrough-innovation'),
    from('revolutionary', 'Revolutionary modification', 3, 'classFeature:revolutionary-innovation'),
  ].filter(Boolean).sort((a, b) => a.level - b.level || a.grade - b.grade)
}

/**
 * Each slot with its pick and why each option can't go in it. A modification builds only on one taken before it, in the order the
 * slots arrive; a pick that no longer fits is kept and does nothing.
 */
function taken(build, own) {
  const all = slots(build)
  const picks = all.map((s) => ({ ...s, pick: own.modifications?.[s.slot] || null }))
  const before = new Set()
  return picks.map((s) => {
    const why = (key) => {
      const m = MODIFICATIONS[key]
      if (picks.some((o) => o !== s && o.pick && onceOf(slug(o.pick.id)) === onceOf(key))) return 'Already chosen'
      if (m.needs && !before.has(m.needs)) return `Needs ${MODIFICATIONS[m.needs].name}`
      return ''
    }
    const chosen = s.pick && slug(s.pick.id)
    const fits = !!MODIFICATIONS[chosen] && MODIFICATIONS[chosen].grade <= s.grade && (!MODIFICATIONS[chosen].needs || before.has(MODIFICATIONS[chosen].needs))
    if (fits) before.add(onceOf(chosen))
    return { ...s, why, fits }
  })
}

/** The modifications in force at a level, as [{ level, grade, name }]. */
export function constructModifications(build, record, level) {
  return taken(build, record?.construct || {}).filter((s) => s.level <= level && s.fits)
    .map((s) => ({ level: s.level, grade: s.grade, name: MODIFICATIONS[slug(s.pick.id)].name }))
}

function choices({ own, list }) {
  const out = list.map((s) => ({
    key: `mod:${s.slot}`, level: s.level, label: s.label, kind: 'single', source: s.source, value: s.pick?.name || null,
    ...(s.pick && !s.fits ? { short: true } : {}),
    options: Object.entries(MODIFICATIONS).filter(([, m]) => m.grade <= s.grade)
      .map(([k, m]) => ({ id: modId(k), name: m.name, fx: `${GRADES[m.grade - 1]}. ${m.text}`, why: s.why(k) })),
  }))
  const miracle = list.find((s) => s.fits && slug(s.pick.id) === 'miracle-gears')
  if (miracle) {
    const picked = (own.skills || []).map((s) => s.name)
    out.push({
      key: 'gearSkills', level: miracle.level, label: 'Legendary skills', kind: 'multi', count: MIRACLE_COUNT, source: 'Miracle Gears',
      value: picked.join(', ') || null, selected: picked, ...(picked.length < MIRACLE_COUNT ? { short: true } : {}),
      options: MIRACLE_SKILLS.map((id) => ({ id: skillId(id), name: skillName(id), fx: `Legendary in ${skillName(id)}.` })),
    })
  }
  return out
}

function choose(record, key, option) {
  const own = { ...record.construct }
  if (key === 'gearSkills') {
    const list = (option || []).slice(0, MIRACLE_COUNT).map(({ id, name }) => ({ id, name }))
    if (list.length) own.skills = list
    else delete own.skills
  } else {
    const modifications = { ...own.modifications }
    const slot = slug(key)
    if (option) modifications[slot] = { id: option.id, name: option.name }
    else delete modifications[slot]
    if (Object.keys(modifications).length) own.modifications = modifications
    else delete own.modifications
  }
  return { construct: own }
}

/** The inventor's Offensive Boost, and Persistent Boost on it: damage every Strike of a construct innovation adds. */
function riders(build, level) {
  const boost = held(build, 'classFeature:offensive-boost')
  const type = boost && boost.level <= level && boost.selections?.offensiveBoostDamage
  if (!type || !held(build, INNOVATION)) return []
  const persistent = held(build, 'feat:persistent-boost')
  return [`1d6 ${type}`, ...(persistent && persistent.level <= level ? [`1d8 persistent ${type}`] : [])]
}

function abilitiesOf(build, level, list, extra) {
  const out = [...RULES]
  for (const [id, note] of Object.entries(NOTES)) if (held(build, id)?.level <= level) out.push(note)
  for (const s of list) if (s.level <= level && s.fits) out.push([MODIFICATIONS[slug(s.pick.id)].name, MODIFICATIONS[slug(s.pick.id)].text])
  if (extra.length) out.push(['Offensive Boost', `Its Strikes deal ${extra.join(' and ')} more.`])
  const resist = list.some((s) => s.level <= level && s.fits && slug(s.pick.id) === 'resistant-coating')
  out.push(['Defences', `Immunities: ${IMMUNITIES.join(', ')}.${resist ? ' Resistances: all damage 5 (except adamantine).' : ''}`])
  return out
}

function card({ build, record, level, grant }) {
  const own = record?.construct || {}
  const list = taken(build, own)
  const out = choices({ own, list })
  const tier = Math.max(0, ...Object.entries(TIERS).filter(([id]) => held(build, id)?.level <= level).map(([, t]) => t))
  const from = grant?.entry.name
  const sub = `${AGES[tier]} construct${from ? ` · ${from}` : ''}`
  const base = { choices: out, sub, repairOnly: true, immune: IMMUNE_CONDITIONS, abilities: [], attacks: [], speeds: [], senses: [], size: '', mods: {} }
  // One from a feat this editor has no rules for (an imported record): kept by name, without numbers.
  if (!grant && record?.unsupported) return { ...base, note: 'Numbers not available', stats: null, credit: null }
  const now = list.filter((s) => s.level <= level && s.fits).map((s) => slug(s.pick.id))
  const mods = new Set(now.map(onceOf))
  const launcher = now.map((s) => MODIFICATIONS[s].launcher).find(Boolean) || null
  const extra = riders(build, level)
  return {
    ...base, note: null, credit: `${ROW.title} (${ROW.license})`, abilities: abilitiesOf(build, level, list, extra),
    ...numbers({
      row: ROW, level, mods, launcher, riders: extra, tier,
      revolutionary: held(build, 'classFeature:revolutionary-innovation')?.level <= level,
      miracle: mods.has('miracle-gears') ? (own.skills || []).map((s) => slug(s.id)) : [], variants: build.character.variants,
    }),
  }
}

export default {
  kind: 'construct', key: 'construct', label: 'Construct companion',
  refs: [...Object.keys(MODIFICATIONS).map(modId), ...MIRACLE_SKILLS.map(skillId)],
  grants, card, choose,
}
