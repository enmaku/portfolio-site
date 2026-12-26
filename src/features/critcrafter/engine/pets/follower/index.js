// Captain followers: who gives them and advances them, their type and what a type asks for, and (numbers.js) what they
// come to. A choice is stored in the record's `follower` block: type, ancestry, skill, lores, damageTypes, veteranDamage.
import { heldFeats, outsideFeats } from '../archetype.js'
import { capital, skillName } from '../../text/labels.js'
import {
  ADDITIONAL, DEDICATION, LEADER, MAGIC_SKILLS, MAX_FOLLOWERS, NOTES, NOVICE_DAMAGE, TIER_FEATS, TIERS, TYPES, BOOK, VETERAN_DAMAGE,
} from './data.js'
import { numbers } from './numbers.js'

const typeId = (slug) => `followerType:${slug}`
const skillId = (id) => `followerSkill:${id}`
const slug = (id) => id.slice(id.indexOf(':') + 1)

/** One, and one more for each Additional Follower, four at most. A Necrologist's horde counts as one of several (Battlecry! pg. 66). */
function grants(build) {
  const feats = outsideFeats(build)
  const captain = feats.find((f) => f.slug === DEDICATION)
  if (!captain) return []
  const all = [captain, ...feats.filter((f) => f.slug === ADDITIONAL)].slice(0, MAX_FOLLOWERS)
  if (all.length > 1 && feats.some((f) => f.slug === 'necrologist-dedication')) all.pop()
  return all.map((f) => ({ level: f.level, entry: f.entry, home: f.home }))
}

const tierOf = (held) => TIER_FEATS.reduce((tier, feat, i) => (held.has(feat) ? i + 1 : tier), 0)
const describe = (t) => `${capital(t.strikes.map((s) => `${s.name.toLowerCase()} ${s.dice(0)}d${s.die}`).join(', '))}; ${t.hp} starting HP; ${Object.keys(t.skills).filter((id) => t.skills[id][0]).map(skillName).join(', ')}.`

function choices({ build, own, held, feats, level }) {
  const type = TYPES[own.type && slug(own.type.id)]
  const since = (feat) => feats.find((f) => f.slug === feat)?.level
  const from = since(DEDICATION) ?? 2
  const out = [{
    key: 'type', level: from, label: 'Follower type', kind: 'single', value: type ? type.name : null,
    options: Object.entries(TYPES).map(([k, t]) => ({ id: typeId(k), name: t.name, fx: describe(t) })),
  }]
  if (since(LEADER) !== undefined) {
    out.push({
      key: 'ancestry', level: since(LEADER), label: 'Ancestry', kind: 'single', optional: true, source: 'Leader of All', value: own.ancestry?.name || 'Human',
      options: build.book.list('ancestry').map((a) => ({ id: a.id, name: a.name, fx: `${capital(a.system.size === 'med' ? 'medium' : a.system.size === 'sm' ? 'small' : a.system.size)}, Speed ${a.system.speed} feet.` })),
    })
  }
  for (const lore of type?.lores || []) out.push({ key: lore.key, level: from, label: lore.label, kind: 'text', value: own.lores?.[lore.key] || null })
  if (type?.magic) {
    out.push({
      key: 'skill', level: from, label: 'Magical skill', kind: 'single', value: own.skill ? skillName(slug(own.skill.id)) : null,
      options: MAGIC_SKILLS.map((id) => ({ id: skillId(id), name: skillName(id), fx: `Trained in ${skillName(id)}.` })),
    })
    const picked = (own.damageTypes || []).map(capital)
    const damage = (list) => list.map((t) => ({ id: `damageType:${t}`, name: capital(t), fx: `Its magic can deal ${t} damage.` }))
    const veteran = since(TIER_FEATS[1])
    out.push({
      key: 'damage', level: from, label: 'Damage types', kind: 'multi', count: 2, value: picked.join(', ') || null, selected: picked,
      ...(picked.length < 2 ? { short: true } : {}), options: damage(NOVICE_DAMAGE),
    })
    if (veteran !== undefined) {
      out.push({
        key: 'damage:veteran', level: veteran, label: 'Third damage type', kind: 'single', source: 'Veteran Follower', value: own.veteranDamage ? capital(own.veteranDamage) : null,
        options: damage([...NOVICE_DAMAGE, ...VETERAN_DAMAGE]).map((o) => ({ ...o, why: picked.includes(o.name) ? 'Already chosen' : '' })),
      })
    }
  }
  const tiers = TIER_FEATS.map(since).map((l, i) => l !== undefined && `${TIERS[i + 1]} at level ${l}`).filter(Boolean)
  out.push({
    key: 'tier', level: from, label: 'Tier', kind: 'info', value: TIERS[tierOf(held)],
    text: `Captain feats advance every follower.${tiers.length ? ` In your plan: ${tiers.join(', ')}.` : ''}`,
  })
  return out.map((c) => (c.level > level && c.kind === 'info' ? { ...c, level } : c))
}

function choose(record, key, option) {
  const own = { ...record.follower }
  const put = (field, value) => {
    if (value === null || value === '' || (Array.isArray(value) && !value.length)) delete own[field]
    else own[field] = value
  }
  const ref = option && !Array.isArray(option) && typeof option === 'object' ? { id: option.id, name: option.name } : null
  if (key === 'type' || key === 'ancestry' || key === 'skill') put(key, ref)
  else if (key === 'damage') put('damageTypes', (option || []).slice(0, 2).map((o) => slug(o.id)))
  else if (key === 'damage:veteran') put('veteranDamage', option ? slug(option.id) : null)
  else if (key.startsWith('lore:')) {
    const lores = { ...own.lores }
    const name = String(option || '').replace(/\s+lore$/i, '').trim()
    if (name) lores[key] = name
    else delete lores[key]
    put('lores', Object.keys(lores).length ? lores : null)
  }
  return { follower: own }
}

function card({ build, record, level, grant }) {
  const own = record?.follower || {}
  const feats = outsideFeats(build)
  // A follower still planned is chosen ahead.
  const held = heldFeats(build, Math.max(level, grant?.level ?? 1))
  const key = own.type?.id ? slug(own.type.id) : null
  const type = TYPES[key]
  const tier = tierOf(held)
  const ancestry = held.has(LEADER) && own.ancestry ? build.book.get(own.ancestry.id) : null
  const out = choices({ build, own, held, feats, level })
  const notes = NOTES.filter(([feat]) => held.has(feat)).map(([, name, text]) => [name, text])
  const base = { choices: out, sub: [TIERS[tier], type?.name.toLowerCase(), ancestry?.name].filter(Boolean).join(' '), attacks: [], speeds: [], senses: [], size: '', mods: {} }
  if (!type) return { ...base, stats: null, note: 'Choose a follower type to see its numbers.', credit: `${BOOK.title} (${BOOK.license})`, abilities: notes }
  const book = type.book || BOOK
  return {
    ...base, note: null, credit: `${book.title} (${book.license})`, abilities: [...type.abilities(tier), ...notes],
    ...numbers({
      type, tier, level, ancestry, variants: build.character.variants, lores: own.lores, skill: own.skill ? slug(own.skill.id) : null,
      types: [...(own.damageTypes || []), ...(tier >= 2 && own.veteranDamage ? [own.veteranDamage] : [])],
    }),
  }
}

export default {
  kind: 'follower', key: 'follower', label: 'Follower',
  refs: [...Object.keys(TYPES).map(typeId), ...MAGIC_SKILLS.map(skillId)],
  grants, card, choose,
}
