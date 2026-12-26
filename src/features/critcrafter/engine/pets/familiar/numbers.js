// What a familiar or pet comes to (Player Core, "Familiars"; the Pet feat): AC and saves are the character's before circumstance and
// status, 5 HP a level, Perception, Acrobatics and Stealth from a casting attribute, and every other skill the level alone.
import { capital, skillName, SKILLS } from '../../text/labels.js'
import { castersOf } from '../../casting/casters.js'
import { CASTING, FOCUS_ONLY, KEPT_SPECIFIC, SENSES, SPEEDS } from './data.js'

const NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const SHARPENED = ['perception', 'acrobatics', 'stealth']
const MINIMUM = 3
const FAST = 40
const ORDER = ['land', 'fly', 'swim', 'climb', 'burrow']

const kept = (st) => KEPT_SPECIFIC[st.own.specific?.name.toLowerCase()] || null

/** The line Perception, Acrobatics and Stealth add to level: { label, value }. */
export function castingAttribute(build, level, { pet, by }) {
  if (pet) return { label: 'Pet base', value: MINIMUM, type: 'base' }
  const actor = build.at(level)
  const has = (id) => build.entries.some((e) => e.level <= level && e.entry.id === id)
  const of = (id, why) => ({ label: why ? `${NAMES[id]} (${why})` : NAMES[id], value: actor.attributes[id].modifier, type: 'ability' })
  let pool
  if (by.includes('feat:alchemical-familiar')) pool = [of('int', 'Alchemical Familiar')]
  else if (by.includes('feat:elemental-familiar-kineticist')) pool = [of('con', 'Elemental Familiar')]
  else {
    const sys = actor.data.system
    const cls = actor.data.class.slug
    const focus = sys.resources.focus.max > 0
    const casts = (slug) => !FOCUS_ONLY.has(slug) || focus
    const own = cls && CASTING[cls] && casts(cls) ? CASTING[cls] : sys.proficiencies.spellcasting.rank && sys.keyAttribute ? [sys.keyAttribute] : []
    const dedications = Object.keys(CASTING).filter((slug) => has(`feat:${slug}-dedication`) && casts(slug)).flatMap((slug) => CASTING[slug])
    pool = [...own, ...dedications, ...castersOf(build).map((c) => c.ability)].map((id) => of(id))
  }
  const best = pool.reduce((a, b) => (a && a.value >= b.value ? a : b), null)
  return best && best.value >= MINIMUM ? best : { label: 'Familiar minimum', value: MINIMUM, type: 'base' }
}

/** Speeds by the abilities in play: [{ type, feet }]. */
export function speedsOf(st) {
  const aquatic = st.own.aquatic || st.about.by.some((id) => id === 'feat:friend-of-the-sea' || id === 'feat:elver-pet')
  const other = kept(st)
  const land = st.spec && 'land' in st.spec ? st.spec.land : other?.land ?? 25
  const out = new Map()
  if (aquatic) out.set('swim', 25)
  else if (land !== null) out.set('land', land)
  for (const a of st.all) if (SPEEDS[a.slug]) out.set(SPEEDS[a.slug][0], Math.max(out.get(SPEEDS[a.slug][0]) || 0, SPEEDS[a.slug][1]))
  // Amphibious: a land and a swim Speed, both the higher of the two.
  if (st.all.some((a) => a.slug === 'amphibious')) {
    const best = Math.max(out.get('land') || 0, out.get('swim') || 0, 25)
    out.set('land', best)
    out.set('swim', best)
  }
  return ORDER.filter((t) => out.has(t)).map((type) => ({ type, feet: out.get(type) }))
}

export function numbers({ build, level, st, master, attribute }) {
  const has = (slug) => st.all.some((a) => a.slug === slug)
  const other = kept(st)
  const pwl = !!build.character.variants.proficiencyWithoutLevel
  const levelLines = pwl ? [] : [{ label: 'Level', value: level, type: 'level' }]
  const stats = []
  const add = (id, label, base, selectors, more) => stats.push({ id, label, base, selectors, ...more })

  add('hp', 'max HP', [{ label: `5 × level ${level}`, value: 5 * level, type: 'base' },
    has('tough') && { label: `Tough (2 × level ${level})`, value: 2 * level, type: 'untyped' },
    other?.hp && { label: st.own.specific.name, value: other.hp, type: 'untyped' }], ['hp'])

  const name = (build.character.name || 'Character').split(' ')[0]
  /** The character's number without what is only circumstance or status, conditions among them. */
  const theirs = (key, what) => [{
    label: `${name}'s ${what}`, type: 'base',
    value: master()[key].lines.filter((l) => !l.struck && !l.cond && l.type !== 'status' && l.type !== 'circumstance').reduce((t, l) => t + l.value, 0),
  }]
  add('ac', 'AC', st.spec?.ac ? [{ label: `${st.spec.name}`, value: st.spec.ac, type: 'base' }, ...levelLines] : theirs('ac', 'AC'), ['ac', 'dex-based', 'all'])
  for (const [id, a] of [['fortitude', 'con'], ['reflex', 'dex'], ['will', 'wis']]) {
    add(`save:${id}`, capital(id), theirs(`save:${id}`, capital(id)), [id, 'saving-throw', `${a}-based`, 'all', 'check'], { attribute: a })
  }
  const skilled = new Set(st.all.filter((a) => a.slug === 'skilled').map((a) => a.option))
  if (other?.diplomacy) skilled.add('diplomacy')
  const sharpened = (id) => [...levelLines, ...(SHARPENED.includes(id) || skilled.has(id) ? [attribute] : [])]
  add('perception', 'Perception', sharpened('perception'), ['perception', 'wis-based', 'all', 'check'], { attribute: 'wis' })
  for (const id of Object.keys(SKILLS)) add(`skill:${id}`, skillName(id), sharpened(id), [id, 'skill-check', `${SKILLS[id]}-based`, 'all', 'check'], { attribute: SKILLS[id] })

  const fast = st.all.find((a) => a.slug === 'fast-movement')
  const list = speedsOf(st)
  const speeds = list.map(({ type, feet }) => {
    const id = type === 'land' ? 'speed' : `speed:${type}`
    const quick = fast && (fast.option === type || list.length === 1) && feet < FAST
    add(id, type === 'land' ? 'Speed' : `${capital(type)} Speed`,
      [{ label: 'Familiar', value: feet, type: 'base' }, quick && { label: 'Fast Movement', value: FAST - feet, type: 'untyped' }],
      ['speed', `${type}-speed`, 'all-speeds'], { min: 5 })
    return { type, stat: id }
  })

  return {
    stats, attacks: [], speeds, size: st.about.by.includes('feat:corgi-mount') ? 'Small' : 'Tiny',
    senses: ['low-light vision', ...st.all.filter((a) => SENSES[a.slug]).map((a) => SENSES[a.slug])],
  }
}
