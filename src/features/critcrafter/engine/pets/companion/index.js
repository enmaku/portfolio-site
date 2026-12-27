// Animal companions: the feats that give and advance one, the choices they open, and (numbers.js) what it comes to.
import table from '../../../../../../functions/critcrafter/data/pets/animal-companions.json' with { type: 'json' }
import { BARDING, CHANGES, GRANTS, INCREDIBLE, INCREDIBLE_FEATS, INCREDIBLE_ONLY, MATURE, MATURE_TEXT, MAX_SPECIALIZATIONS, SPECIALIZATIONS, SPECIALIZED } from './data.js'
import { numbers } from './numbers.js'

const ROWS = new Map(table.rows.map((r) => [`animal:${r.key}`, r]))
/** "an" before a vowel sound: an efreeti, but a djinni, a marid and a shaitan. */
const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a')
const incredibleId = (key) => `incredible:${key}`
const specId = (key) => `specialization:${key}`
const slug = (id) => id.slice(id.indexOf(':') + 1)

const found = (build, test) => build.entries.filter((e) => test(e.entry.id))
/** A home that is a slot id, which `grantedBy` can hold. */
const slotOf = (e) => (e.home.includes('#') ? e.home.split('#')[0] : e.home)

function grants(build) {
  const all = found(build, (id) => GRANTS[id]).sort((a, b) => a.level - b.level)
  const one = all.find((e) => !GRANTS[e.entry.id].extra)
  return [...(one ? [one] : []), ...all.filter((e) => GRANTS[e.entry.id].extra)].map((e) => ({ level: e.level, entry: e.entry, home: slotOf(e) }))
}

const fromFeat = (e) => `${e.entry.name} (level ${e.level})`
const legacyNote = (r) => `${r.rarity !== 'common' ? `${r.rarity[0].toUpperCase()}${r.rarity.slice(1)}. ` : ''}`
const animalOption = (r) => ({
  id: `animal:${r.key}`, name: r.name,
  fx: `${legacyNote(r)}${r.sizes.join(' or ')} · ${r.attacks.map((a) => `${a.name} ${a.damage}`).join(', ')} · Speed ${Object.entries(r.speeds).map(([k, v]) => `${k === 'land' ? '' : `${k} `}${v} ft`).join(', ')}.${r.supportBenefit ? ` Support benefit: ${r.supportBenefit}` : ''} (${r.title})`,
})
const ANIMALS = table.rows.map(animalOption)

const bardingOptions = (build) => [
  { id: 'barding:none', name: 'Unarmored', fx: 'No barding.' },
  ...BARDING.map((id) => build.book.get(id)).filter(Boolean).map((e) => ({ id: e.id, name: e.name, fx: `+${e.system.acBonus} item bonus to AC, Dexterity cap +${e.system.dexCap}.` })),
]
export const bardingOf = (record) => record?.equipment?.find((x) => x.worn && BARDING.includes(x.item.id))?.item || null

/** Which of the advancement feats are in play at a level. */
function advancement(build, level) {
  const has = (set) => found(build, (id) => set.has(id)).some((e) => e.level <= level)
  const specs = found(build, (id) => SPECIALIZED[id]).filter((e) => e.level <= level).slice(0, MAX_SPECIALIZATIONS)
  return { mature: has(MATURE), incredible: has(INCREDIBLE_FEATS), specs: specs.map((e) => SPECIALIZED[e.entry.id]) }
}

/** Why an incredible type isn't open: a feat that names its types, when it is the only one that makes the companion incredible. */
function barred(build, type) {
  const feats = found(build, (id) => INCREDIBLE_FEATS.has(id))
  const only = feats.every((e) => INCREDIBLE_ONLY[e.entry.id] && !INCREDIBLE_ONLY[e.entry.id].includes(type))
  return only ? `${feats[0].entry.name}: nimble or savage` : ''
}

function choices({ build, record, grant }) {
  const own = record?.animalCompanion || {}
  const out = []
  // This pet's own grant: the second companion comes from Additional Companion, not the first companion's feat.
  const granted = grant ?? grants(build)[0]
  const row = ROWS.get(own.animal?.id)
  const speeds = row?.speeds || {}
  out.push({ key: 'animal', level: granted?.level ?? 1, label: 'Animal', kind: 'single', value: own.animal?.name || null, source: granted && fromFeat(granted), options: ANIMALS })
  const mature = found(build, (id) => MATURE.has(id))[0]
  if (mature) out.push({ key: 'mature', level: mature.level, label: 'Mature', kind: 'info', value: 'Automatic', source: fromFeat(mature), text: MATURE_TEXT })
  const incredible = found(build, (id) => INCREDIBLE_FEATS.has(id))[0]
  const type = INCREDIBLE[own.incredible && slug(own.incredible.id)]
  if (incredible) {
    out.push({ key: 'incredible', level: incredible.level, label: 'Incredible type', kind: 'single', value: own.incredible?.name || null, source: fromFeat(incredible), options: Object.entries(INCREDIBLE).map(([k, x]) => ({ id: incredibleId(k), name: x.name, fx: x.text, why: barred(build, k) })) })
  }
  const taken = (own.specializations || []).map((s) => s.id)
  found(build, (id) => SPECIALIZED[id]).sort((a, b) => a.level - b.level).slice(0, MAX_SPECIALIZATIONS).forEach((e, i) => {
    const value = own.specializations?.[i]
    const why = (k, x) => {
      if (taken.includes(specId(k)) && taken[i] !== specId(k)) return 'Already chosen'
      if (x.genie && x.genie !== type?.genie) return `Only ${article(x.genie)} ${x.genie}-touched companion`
      if (x.speed && !speeds[x.speed]) return `Needs a ${x.speed} Speed`
      return ''
    }
    const options = Object.entries(SPECIALIZATIONS).filter(([k, x]) => !x.feat || SPECIALIZED[e.entry.id].also === k)
      .map(([k, x]) => ({ id: specId(k), name: x.name, fx: x.text, why: why(k, x) }))
    out.push({ key: `spec:${i}`, level: e.level, label: i ? `Specialization ${i + 1}` : 'Specialization', kind: 'single', value: value?.name || null, source: fromFeat(e), options })
  })
  out.push({ key: 'barding', level: granted?.level ?? 1, label: 'Barding', kind: 'single', sub: true, optional: true, value: bardingOf(record)?.name || 'Unarmored', options: bardingOptions(build) })
  return out
}

function choose(record, key, option) {
  const own = { ...record.animalCompanion }
  const ref = option && { id: option.id, name: option.name }
  if (key === 'barding') {
    const uid = `${record.key}-barding`
    const rest = (record.equipment || []).filter((x) => x.uid !== uid && !(x.worn && BARDING.includes(x.item.id)))
    const equipment = ref && ref.id !== 'barding:none' ? [...rest, { uid, item: ref, qty: 1, in: null, worn: true }] : rest
    return { equipment: equipment.length ? equipment : undefined }
  }
  if (key === 'animal' || key === 'incredible') {
    if (ref) own[key] = ref
    else delete own[key]
  } else {
    const list = [...(own.specializations || [])]
    const i = Number(key.split(':')[1])
    if (ref) list[Math.min(i, list.length)] = ref
    else list.splice(i, 1)
    if (list.length) own.specializations = list
    else delete own.specializations
  }
  return { animalCompanion: own }
}

function card({ build, record, key, level, grant }) {
  const list = choices({ build, record, grant })
  const own = record?.animalCompanion || {}
  const row = ROWS.get(own.animal?.id)
  const advanced = advancement(build, level)
  const incredible = advanced.incredible && own.incredible ? INCREDIBLE[slug(own.incredible.id)] : null
  const specs = (own.specializations || []).slice(0, advanced.specs.length).map((s) => slug(s.id))
  const mature = advanced.mature || advanced.incredible
  const age = incredible ? incredible.name : mature ? 'Mature' : 'Young'
  const sub = `${age} ${own.animal?.name || 'companion'}${specs.length ? ` · ${specs.map((s) => SPECIALIZATIONS[s]?.name || s).join(', ')}` : ''}`
  // An animal, type or specialization this editor doesn't know: the choice is kept, and no numbers are made up.
  const unknown = !row || (advanced.incredible && own.incredible && !incredible) || specs.some((s) => !SPECIALIZATIONS[s])
  // No animal chosen yet: the card says so, as the follower's does, rather than show no numbers and no reason (#962).
  const note = !own.animal ? 'Choose an animal to see its numbers.' : unknown ? 'Numbers not available' : null
  const advances = { mature, incredible: incredible?.name || null, specializations: specs.map((s) => SPECIALIZATIONS[s]?.name).filter(Boolean) }
  if (unknown) return { choices: list, sub, advances, note, stats: null, abilities: [], attacks: [], speeds: [], senses: [], size: '', mods: {}, credit: null }
  const armor = bardingOf(record)
  const changes = found(build, (id) => CHANGES[id]).filter((e) => e.level <= level).map((e) => ({ ...CHANGES[e.entry.id], name: e.entry.name }))
  if (changes.some((c) => c.sanctified)) changes.push({ traits: [...build.at(level).traits].filter((t) => t === 'holy' || t === 'unholy') })
  return { choices: list, sub, advances, note, credit: `${row.title} (${row.license})`, ...numbers({ row, key, level, mature, incredible, specs, changes, barding: armor && build.book.get(armor.id), variants: build.character.variants }) }
}

export default {
  kind: 'animalCompanion', key: 'companion', label: 'Animal companion',
  refs: [...ROWS.keys(), ...Object.keys(INCREDIBLE).map(incredibleId), ...Object.keys(SPECIALIZATIONS).map(specId)],
  grants, card, choose,
}
