// What evolution and other summoner feats ask to be chosen for the eidolon, and what the answers change (Impossible Magic,
// summoner feats from pg. 68). The answers are kept in the pet's record; the attacks' traits and the resistances come from here.
import { spellRank, isCantrip } from '../../casting/spells.js'
import { checkPrerequisites } from '../../prerequisites/check.js'
import { capital } from '../../text/labels.js'
import { ENERGY_HEART } from './data.js'

const ROLE = { primary: 'Primary', secondary: 'Secondary' }
const ADVANCED = ['disarm', 'grapple', 'nonlethal', 'shove', 'trip', 'versatile B', 'versatile P', 'versatile S']
/** Skilled Partner's feats: the highest level of each, and the level it comes at. */
const PARTNER = [{ slot: '1', max: 1, at: 4 }, { slot: '2', max: 2, at: 4 }, { slot: '7', max: 7, at: 7 }]
/** Innate spells by evolution feat: [key, rank, 0 a cantrip]. Magical Master takes the ranks Magical Adept left. */
const SPELLS = {
  'feat:magical-understudy': [['cantrip-1', 0], ['cantrip-2', 0]],
  'feat:magical-adept': [['adept-1', 1], ['adept-2', 2]],
  'feat:magical-master': [3, 4, 5, 6, 7].map((r) => [`master-${r}`, r]),
}

const feat = (build, id) => build.entries.find((e) => e.entry.id === id)
const plain = (html) => (html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

const lists = new WeakMap()
/** The spells of a tradition at a rank, as options. */
function spellOptions(book, tradition, rank) {
  if (!lists.has(book)) lists.set(book, new Map())
  const key = `${tradition}:${rank}`
  if (!lists.get(book).has(key)) {
    lists.get(book).set(key, book.list('spell').filter((s) => {
      const t = s.system.traits
      return t?.traditions?.includes(tradition) && !t.value?.includes('focus') && !s.system.ritual && (rank ? !isCantrip(s) && spellRank(s) === rank : isCantrip(s))
    }).map((s) => ({ id: s.id, name: s.name, fx: plain(s.description).slice(0, 220), ...(s.system.traits.rarity === 'common' ? {} : { why: `${capital(s.system.traits.rarity)}: needs access` }) }))
      .sort((a, b) => a.name.localeCompare(b.name)))
  }
  return lists.get(book).get(key)
}

/** The starting attacks with the traits the evolutions have given them so far: { primary: [...], secondary: [...] }. */
export function evolvedTraits(build, level, own, base) {
  const has = (id) => build.entries.some((e) => e.entry.id === id && e.level <= level)
  const traits = Object.fromEntries(Object.entries(base).map(([role, list]) => [role, [...list]]))
  const add = (role, ...more) => { if (traits[role]) traits[role] = [...new Set([...traits[role], ...more])] }
  if (has('feat:advanced-weaponry') && own.advanced) add(own.advanced.role, own.advanced.trait)
  const shoves = traits[own.weighty]?.filter((t) => t === 'shove' || t === 'trip')
  if (has('feat:weighty-impact') && shoves?.length) add(own.weighty, 'shove', 'trip', 'Knockdown', 'Push')
  if (has('feat:grasping-limbs') && traits[own.grasping]?.includes('grapple')) add(own.grasping, 'Grab')
  const energy = (own.attacks || []).find((a) => ENERGY_HEART.includes(a.damageType))
  if (has('feat:dual-energy-heart') && energy && own.secondEnergy && own.secondEnergy !== energy.damageType) add(energy.role, `versatile ${own.secondEnergy}`)
  return traits
}

/** Energy Heart's resistances, half the level or (Energy Resistance) the level: [{ key, label, value }]. */
export function energyResistances(build, level, own) {
  const has = (id) => build.entries.some((e) => e.entry.id === id && e.level <= level)
  if (!has('feat:energy-heart')) return []
  const types = [
    ...(own.attacks || []).map((a) => a.damageType).filter((t) => ENERGY_HEART.includes(t)),
    ...(has('feat:dual-energy-heart') && own.secondEnergy ? [own.secondEnergy] : []),
  ]
  const value = has('feat:energy-resistance') ? level : Math.max(1, Math.floor(level / 2))
  return [...new Set(types)].map((t) => ({ key: t, label: t, value }))
}

function partnerOptions(build, max, level) {
  const slot = { id: 'eidolon:skilled-partner', level, label: 'Skilled Partner' }
  return build.book.list('feat').filter((f) => f.system.category === 'skill' && (f.system.level?.value ?? 1) <= max).map((f) => {
    const unmet = checkPrerequisites(build, f, slot).filter((c) => c.ok === false)
    return { id: f.id, name: f.name, fx: plain(f.description).slice(0, 220), ...(unmet.length ? { why: unmet.map((c) => c.text).join('; ') } : {}) }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/** The pet's choice rows. `traits`: those of its starting attacks as their tables give them. */
export function evolutionChoices(build, own, traits, tradition) {
  const out = []
  const row = (key, at, label, source, value, options, more) => out.push({ key, level: at, label, kind: 'single', source, value: value || null, options, ...more })
  const roles = Object.keys(ROLE).filter((r) => traits[r])
  const attackOption = (role, id = role, name = ROLE[role], fx = `Its ${ROLE[role].toLowerCase()} attack.`) => ({ id, name, fx })

  const advanced = feat(build, 'feat:advanced-weaponry')
  if (advanced) {
    const options = roles.flatMap((r) => ADVANCED.map((t) => attackOption(r, `advanced:${r}:${t}`, `${ROLE[r]}: ${t}`, `The ${ROLE[r].toLowerCase()} attack gains ${t}.`)))
    row('advanced', advanced.level, 'Advanced Weaponry trait', 'Advanced Weaponry', own.advanced && `${ROLE[own.advanced.role]}: ${own.advanced.trait}`, options)
  }
  const after = evolvedTraits(build, advanced?.level ?? 1, { advanced: own.advanced }, traits)
  for (const [id, key, needs, label] of [['feat:weighty-impact', 'weighty', ['shove', 'trip'], 'Weighty Impact attack'], ['feat:grasping-limbs', 'grasping', ['grapple'], 'Grasping Limbs attack']]) {
    const had = feat(build, id)
    if (!had) continue
    const options = roles.map((r) => ({ ...attackOption(r), id: `${key}:${r}`, ...(needs.some((t) => after[r].includes(t)) ? {} : { why: `No ${needs.join(' or ')} trait` }) }))
    row(key, had.level, label, had.entry.name, ROLE[own[key]], options)
  }
  const dual = feat(build, 'feat:dual-energy-heart')
  if (dual) {
    const first = (own.attacks || []).map((a) => a.damageType).find((t) => ENERGY_HEART.includes(t))
    row('secondEnergy', dual.level, 'Second energy', 'Dual Energy Heart', own.secondEnergy && capital(own.secondEnergy),
      ENERGY_HEART.filter((t) => t !== first).map((t) => ({ id: `damage:${t}`, name: capital(t), fx: `Its energy attack gains versatile ${t}, and it resists ${t}.` })))
  }
  for (const [id, spells] of Object.entries(SPELLS)) {
    const had = feat(build, id)
    if (!had) continue
    for (const [key, rank] of spells) {
      const what = rank ? `rank ${rank} innate spell` : 'innate cantrip'
      row(`spell:${key}`, had.level, `${had.entry.name}: ${what}${key.endsWith('-2') && !rank ? ' (second)' : ''}`, had.entry.name, own.spells?.[key]?.name,
        tradition ? spellOptions(build.book, tradition, rank) : [])
    }
  }
  const partner = feat(build, 'feat:skilled-partner')
  if (partner) {
    for (const { slot, max, at } of PARTNER) {
      const level = Math.max(partner.level, at)
      row(`skillFeat:${slot}`, level, `Eidolon’s skill feat (level ${max} or lower)`, 'Skilled Partner', own.skillFeats?.[slot]?.name, partnerOptions(build, max, level))
    }
  }
  return out
}

/** The record's eidolon block with one of these answers changed, or null when the choice is none of them. */
export function chooseEvolution(own, key, option) {
  const [what, rest] = key.split(':')
  const next = { ...own }
  const put = (field, value) => { if (value) next[field] = value; else delete next[field] }
  const inMap = (field, at, value) => {
    const map = { ...own[field] }
    if (value) map[at] = value; else delete map[at]
    put(field, Object.keys(map).length ? map : null)
  }
  if (what === 'advanced') {
    const [, role, trait] = option?.id.split(':') ?? []
    put('advanced', option && { role, trait })
  } else if (what === 'weighty' || what === 'grasping') put(what, option?.id.split(':')[1])
  else if (what === 'secondEnergy') put(what, option?.id.split(':')[1])
  else if (what === 'spell') inMap('spells', rest, option && { id: option.id, name: option.name })
  else if (what === 'skillFeat') inMap('skillFeats', rest, option && { id: option.id, name: option.name })
  else return null
  return next
}

/** The innate spell choices the evolution feats had give, as [[key, rank]], 0 a cantrip. */
export function eidolonSpellSlots(build, level) {
  return Object.entries(SPELLS).filter(([id]) => build.entries.some((e) => e.entry.id === id && e.level <= level)).flatMap(([, list]) => list)
}

/** The innate spells chosen under the evolution feats had, as [{ name, rank }], 0 a cantrip. */
export function eidolonSpells(build, level, own) {
  return eidolonSpellSlots(build, level).map(([key, rank]) => ({ name: own.spells?.[key]?.name, rank })).filter((s) => s.name)
}

/** The abilities the answers add to the card: [[name, text]]. */
export function chosenAbilities(build, level, own) {
  const has = (id) => build.entries.some((e) => e.entry.id === id && e.level <= level)
  const spells = eidolonSpells(build, level, own).map((s) => [s.name, s.rank])
  const out = []
  if (spells.length) {
    out.push(['Innate spells', `${spells.map(([name, rank]) => `${name} (${rank ? `rank ${rank}, once a day` : 'cantrip'})`).join(', ')}.${has('feat:share-eidolon-magic') ? ' You can cast them too, from the same daily uses.' : ''}`])
  }
  if (has('feat:skilled-partner')) {
    for (const { slot, at } of PARTNER) {
      const picked = level >= at && own.skillFeats?.[slot]
      if (picked) out.push([picked.name, plain(build.book.get(picked.id)?.description)])
    }
  }
  return out
}
