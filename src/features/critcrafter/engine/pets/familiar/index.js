// Familiars and the Pet feat's pet: the entries that give one, the daily abilities and their options, and (numbers.js) what it
// comes to from the character's numbers.
import { capital, skillName, SKILLS } from '../../text/labels.js'
import { castersOf, perDay } from '../../casting/casters.js'
import {
  DAMAGE_TYPES, FAMILIAR_SOURCES, FEAT_ACTIVITIES, FORMS, FREE, FREE_CHOICE, KIND_TRAITS, LESHY_SECRETS, MASTER_ABILITIES, MIN_LEVEL, NEEDS,
  PET_ABILITIES, PET_FEAT, SLOT_RANK,
} from './data.js'
import { SPECIFIC } from './specific.js'
import { numbers, speedsOf, castingAttribute } from './numbers.js'

const full = (slug) => `familiarAbility:${slug}`
const short = (id) => id.slice(id.indexOf(':') + 1)
const specificId = (key) => `specific:${key}`
const slotOf = (e) => (e.home.includes('#') ? e.home.split('#')[0] : e.home)
const plain = (html) => html.replace(/<\/(p|li|h\d)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

const sourcesOf = (build) => build.entries.filter((e) => FAMILIAR_SOURCES.has(e.entry.id)).sort((a, b) => a.level - b.level)
/** The Pet feat where it is its own creature: not the one a familiar entry grants. */
const ownPets = (build) => build.entries.filter((e) => e.entry.id === PET_FEAT && !FAMILIAR_SOURCES.has(e.parent?.entry.id))

/** One familiar however many entries give one, and the pet of a Pet feat besides. */
function grants(build) {
  const [familiar] = sourcesOf(build)
  const [pet] = ownPets(build)
  return [familiar, pet].filter(Boolean).map((e) => ({ level: e.level, entry: e.entry, home: slotOf(e) }))
}

/** What the card is of: a familiar, or a Pet feat's pet, with the entries that shape it. */
function subject(build, grant, level) {
  const sources = sourcesOf(build)
  // With nothing granting it (an import), it is a familiar unless a Pet feat is all there is.
  const pet = grant ? grant.entry.id === PET_FEAT : !sources.length && !!ownPets(build).length
  const by = pet ? ownPets(build).map((e) => e.parent?.entry.id).filter(Boolean) : sources.filter((e) => e.level <= level).map((e) => e.entry.id)
  return { pet, by, sources: pet ? [] : sources }
}

/** The patron's own ability, { name, text }: half of them have no entry of their own, so it is read from the patron. */
function patronAbility(build, level) {
  const patron = build.entries.find((e) => e.level <= level && e.entry.system.traits?.otherTags?.includes('witch-patron'))?.entry
  const found = patron?.description.match(/<strong>(Familiar of [^<]+)<\/strong>([\s\S]*?)<\/p>/)
  return found ? { name: found[1], text: plain(found[2]) } : null
}

/** How many abilities a day, the ones the patron fixes included. */
function dailyCount(build, level, { pet, by }) {
  if (pet) return by.includes('feat:elver-pet') ? 0 : 2
  const actor = build.at(level)
  let count = actor.data.system.attributes.familiarAbilities?.value || 0
  const has = (id) => build.entries.some((e) => e.level <= level && e.entry.id === id)
  // "If you already have a familiar, you gain the Enhanced Familiar feat" (Familiar Master Dedication).
  if (has('feat:familiar-master-dedication') && by.length > 1) count = Math.max(count, 4)
  if (has('feat:incredible-familiar-animist')) count = Math.max(count, 6)
  // The Witch Dedication's familiar has "the normal number of abilities": two.
  return count || 2
}

function abilityState(build, record, level, grant) {
  const about = subject(build, grant, level)
  const own = record?.familiar || {}
  const spec = !about.pet && own.specific ? SPECIFIC[short(own.specific.id)] : null
  // One the rules here don't give (imported) has as many as it came with.
  const count = grant || about.pet || about.sources.length ? dailyCount(build, level, about) : Math.max(dailyCount(build, level, about), own.abilities?.length || 0)
  // A witch's familiar has its patron's ability among its number; the Witch Dedication's has not.
  const patrons = !about.pet && about.by.includes('classFeature:familiar-witch') && build.at(level).data.class.slug === 'witch' ? 1 : 0
  const patron = patrons ? patronAbility(build, level) : null
  const free = about.by.flatMap((id) => FREE[id] || [])
  const choiceOf = about.by.map((id) => FREE_CHOICE[id]).find(Boolean) || spec?.choice || null
  const bonus = choiceOf && choiceOf.of.includes(short(own.bonus?.id || ':')) ? short(own.bonus.id) : null
  // A corgi always has scent, out of its number (Corgi Mount).
  const must = about.by.includes('feat:corgi-mount') ? ['scent'] : []
  const granted = [...new Set([...(spec?.granted || []), ...must])].filter((s) => !free.includes(s))
  const given = [...new Set([...free, ...(bonus ? [bonus] : []), ...granted])]
  const fixedOptions = { 'damage-avoidance': about.by.includes('feat:elver-pet') ? 'reflex' : undefined, ...spec?.options }
  // Picks the grants don't already give; Skilled can be taken again, for another skill.
  const picks = (own.abilities || []).filter((a) => { const s = short(a.ability.id); return s === 'skilled' || (!given.includes(s) && (!patron || build.book.get(a.ability.id)?.name !== patron.name)) })
  const open = Math.max(0, count - granted.length - patrons)
  const applied = picks.slice(0, open)
  const all = [
    ...given.map((s) => ({ slug: s, option: fixedOptions[s] ?? (s === 'skilled' ? own.grantedSkill : (own.abilities || []).find((a) => short(a.ability.id) === s)?.option), granted: true })),
    ...applied.map((a) => ({ slug: short(a.ability.id), option: a.option, pick: a })),
  ]
  return { about, own, spec, count, patron, patrons, free, choiceOf, bonus, granted, given, picks, open, applied, all, fixedOptions }
}

/** Why an ability can't be taken, apart from the abilities it needs beside it. */
function barred(build, level, slug, st) {
  const has = (test) => build.entries.some((e) => e.level <= level && test(e.entry.id))
  const casting = () => castersOf(build).length > 0 || build.at(level).data.system.proficiencies.spellcasting.rank > 0
  const slots = () => Math.max(0, ...castersOf(build).flatMap((c) => Object.keys(perDay(c, level).slots).map(Number)))
  if (st.about.by.includes('feat:corgi-mount') && ['flier', 'climber', 'burrower', 'amphibious'].includes(slug)) return 'A corgi has only a land Speed'
  if (st.about.by.includes('feat:undead-familiar') && KIND_TRAITS.includes(slug)) return 'An undead familiar keeps its trait'
  if (MIN_LEVEL[slug] > level) return `Needs level ${MIN_LEVEL[slug]}`
  if (slug === 'cantrip-connection' && !casting()) return 'Needs cantrips'
  if (slug === 'familiar-focus' && !(build.at(level).data.system.resources.focus.max > 0)) return 'Needs a focus pool'
  if (slug === 'extra-alchemy' && !has((id) => id === 'classFeature:advanced-alchemy' || id === 'feat:advanced-alchemy')) return 'Needs Advanced Alchemy'
  if (slug === 'extra-vial' && !has((id) => id === 'classFeature:versatile-vials' || id === 'feat:versatile-vials')) return 'Needs Versatile Vials'
  if (LESHY_SECRETS.includes(slug) && !has((id) => id === 'feat:leshy-familiar-secrets')) return 'Needs Leshy Familiar Secrets'
  if (SLOT_RANK[slug] > slots()) return `Needs rank ${SLOT_RANK[slug]} spell slots`
  if (slug === 'poison-reservoir' && st.spec?.name !== 'Homunculus') return 'Only a homunculus'
  if (slug === 'kinspeech' && st.all.some((a) => KIND_TRAITS.includes(a.slug))) return 'Only an animal'
  return ''
}

function abilityOptions(build, level, st) {
  const list = build.book.list('familiarAbility').filter((e) => !e.name.startsWith('Familiar of ') && (!st.about.pet || PET_ABILITIES.has(e.id)) && !st.given.filter((s) => s !== 'skilled').includes(short(e.id)))
  // A pick the rules don't have (an import's) is listed too, so it can be named and unticked.
  const unknown = st.picks.filter((a) => !build.book.get(a.ability.id))
    .map((a) => ({ id: a.ability.id, name: a.ability.name, fx: '', group: 'familiar', why: 'Not in the rules here' }))
  return list.flatMap((e) => {
    const slug = short(e.id)
    const needs = (NEEDS[slug] || []).filter((n) => !st.given.includes(n))
    return [{
      id: e.id, name: e.name, fx: plain(e.description), group: MASTER_ABILITIES.has(e.id) ? 'master' : 'familiar',
      why: barred(build, level, slug, st),
      // Skilled alone is taken more than once, each time for another skill.
      ...(slug === 'skilled' ? { repeat: true } : {}),
      // Beside what else is ticked: the dialog asks as the player ticks.
      ...(needs.length ? { needs: needs.map((s) => build.book.get(full(s)).name), needsWhy: `Needs ${needs.map((s) => build.book.get(full(s)).name).join(' and ')}` } : {}),
    }]
  }).concat(unknown)
}

/** A pick as its option names it, one name a take. */
const pickName = (build, a) => build.book.get(a.ability.id)?.name || a.ability.name

/** Skilled however often it is taken, in one: "Skilled (Arcana, Nature)", or "Skilled ×2 (Arcana)" while a skill is open. */
function skilledText(name, options) {
  const skills = options.filter(Boolean).map(skillName)
  const times = options.length > 1 && skills.length < options.length ? ` ×${options.length}` : ''
  return `${name}${times}${skills.length ? ` (${skills.join(', ')})` : ''}`
}

const single = (key, level, label, options, value, more) => ({ key, level, label, kind: 'single', value, options, ...more })
const skillOptions = (taken, mine) => Object.keys(SKILLS).filter((s) => s !== 'acrobatics' && s !== 'stealth')
  .map((s) => ({ id: s, name: skillName(s), fx: `Level plus your spellcasting attribute to ${skillName(s)}.`, why: taken.includes(s) && s !== mine ? 'Already chosen' : '' }))

/** The choices an ability carries, a row each. */
function optionRows(build, level, st) {
  const rows = []
  const skills = st.all.filter((a) => a.slug === 'skilled')
  skills.forEach((a, i) => {
    if (a.granted && st.fixedOptions.skilled) return
    // A skill an earlier take already has leaves this one unanswered.
    const clash = !!a.option && skills.slice(0, i).some((x) => x.option === a.option)
    rows.push(single(`skill:${i}`, level, skills.length > 1 ? `Skilled: skill ${i + 1}` : 'Skilled: skill', skillOptions(skills.map((x) => x.option), clash ? null : a.option), a.option ? skillName(a.option) : null, { sub: true, source: 'Skilled (familiar ability)', ...(clash ? { short: true, clash } : {}) }))
  })
  for (const a of st.all) {
    if (a.slug === 'resistance' && !(a.granted && st.fixedOptions.resistance)) {
      const chosen = (a.option || []).map(capital)
      rows.push({ key: 'resist', level, label: 'Resistance: types', kind: 'multi', count: 2, sub: true, value: chosen.join(', ') || null, selected: chosen, short: chosen.length < 2, source: 'Resistance (familiar ability)', options: DAMAGE_TYPES.map((d) => ({ id: d, name: capital(d), fx: `Resistance to ${d} damage.` })) })
    }
    if (a.slug === 'damage-avoidance' && !st.fixedOptions['damage-avoidance']) {
      rows.push(single('save', level, 'Damage Avoidance: save', ['fortitude', 'reflex', 'will'].map((s) => ({ id: s, name: capital(s), fx: `No damage on a successful ${capital(s)} save.` })), a.option ? capital(a.option) : null, { sub: true, source: 'Damage Avoidance (familiar ability)' }))
    }
    if (a.slug === 'fast-movement') {
      const types = speedsOf(st).map((s) => s.type)
      if (types.length > 1) rows.push(single('speed', level, 'Fast Movement: Speed', types.map((t) => ({ id: t, name: capital(t), fx: `Its ${t} Speed becomes 40 feet.` })), a.option ? capital(a.option) : null, { sub: true, source: 'Fast Movement (familiar ability)' }))
    }
  }
  return rows
}

const FIXED_FORMS = { 'feat:corgi-mount': 'Corgi', 'feat:rat-familiar': 'Rat', 'feat:crocodiles-twin': 'Crocodile', 'feat:hyena-familiar': 'Hyena' }
const fixedFormOf = (about) => Object.entries(FIXED_FORMS).find(([id]) => about.by.includes(id))?.[1] || null

function choices(build, record, level, grant, st) {
  const from = grant?.level ?? 1
  const source = grant && `${grant.entry.name} (level ${grant.level})`
  const out = []
  const { about, own, spec, count } = st
  if (!about.pet) {
    const two = build.entries.some((e) => e.entry.id === 'feat:improved-familiar-familiar-master' && e.level <= level) ? 2 : 0
    const slots = castersOf(build).length > 0
    out.push(single('specific', from, 'Specific familiar', [
      { id: 'specific:none', name: 'None', fx: 'An ordinary familiar.' },
      ...Object.entries(SPECIFIC).map(([key, s]) => ({
        id: specificId(key), name: s.name,
        fx: `${s.required} abilities: ${s.granted.map((a) => build.book.get(full(a))?.name || a).join(', ')}. ${s.unique.map(([n, t]) => `${n}: ${t}`).join(' ')} (${s.title}, ${s.source})`,
        why: s.required - two > count ? `Needs ${s.required - two} abilities a day` : s.granted.length + st.patrons > count ? 'Its abilities don\'t fit beside your patron\'s' : s.slots && !slots ? 'Needs spell slots' : '',
      })),
    ], own.specific?.name || 'None', { optional: true, source }))
  }
  const fixedForm = fixedFormOf(about)
  if (fixedForm) out.push({ key: 'form', level: from, label: 'Form', kind: 'info', value: fixedForm, source, text: 'The feat names the animal.' })
  else if (!spec && !own.specific) out.push(single('form', from, 'Form', FORMS.map((f) => ({ id: `form:${f.toLowerCase()}`, name: f, fx: 'Appearance only: its numbers don\'t depend on its form.' })), own.form || null, { optional: true, source }))
  const aquatic = about.by.some((id) => id === 'feat:friend-of-the-sea' || id === 'feat:elver-pet')
  if (!aquatic && !fixedForm && !spec) out.push(single('movement', from, 'Habitat', [{ id: 'movement:land', name: 'Land', fx: 'Speed 25 feet.' }, { id: 'movement:aquatic', name: 'Aquatic', fx: 'Breathes water: a swim Speed of 25 feet and no land Speed.' }], own.aquatic ? 'Aquatic' : 'Land', { sub: true, optional: true }))
  if (st.choiceOf) out.push(single('bonus', from, st.choiceOf.label, st.choiceOf.of.map((s) => ({ id: full(s), name: build.book.get(full(s)).name, fx: plain(build.book.get(full(s)).description) })), st.bonus ? build.book.get(full(st.bonus)).name : null, { source: 'Free, beside the daily abilities' }))
  const names = st.picks.map((a) => pickName(build, a))
  const skilled = st.picks.filter((a) => short(a.ability.id) === 'skilled')
  const said = [...new Set(st.picks.map((a) => (short(a.ability.id) === 'skilled' ? skilledText(pickName(build, a), skilled.map((x) => x.option)) : pickName(build, a))))]
  const fixed = [st.patron?.name, ...st.given.map((s) => build.book.get(full(s))?.name)].filter(Boolean)
  const note = fixed.length ? `; always ${fixed.join(', ')}` : ''
  if (st.open > 0 || names.length) {
    const lost = st.applied.map((a) => short(a.ability.id)).filter((s) => barred(build, level, s, st) || (NEEDS[s] || []).some((n) => !st.all.some((a) => a.slug === n)))
    out.push({
      key: 'abilities', level: from, label: `Abilities today (${st.picks.length} of ${st.open})`, kind: 'multi', count: st.open, daily: true,
      value: said.join(', ') || null, selected: names, short: names.length !== st.open || lost.length > 0,
      source: `${count} a day${note}`, options: abilityOptions(build, level, st),
    })
  } else out.push({ key: 'abilities', level: from, label: 'Abilities', kind: 'info', value: fixed.join(', ') || 'None', source, text: 'Nothing to choose.' })
  return [...out, ...optionRows(build, from, st)]
}

function choose(record, key, option, { build, level }) {
  const own = { ...record.familiar }
  const list = (own.abilities || []).map((a) => ({ ...a }))
  const ref = (o) => ({ id: o.id, name: o.name })
  const setOption = (slug, nth, value) => {
    let at = list.filter((a) => short(a.ability.id) === slug)[nth]
    // An ability a grant gives keeps its option in an entry of its own; it isn't counted among the picks.
    if (!at) list.push((at = { ability: { id: full(slug), name: build.book.get(full(slug)).name } }))
    if (value === null) delete at.option
    else at.option = value
  }
  if (key === 'specific') {
    if (option && option.id !== 'specific:none') own.specific = ref(option)
    else delete own.specific
    delete own.bonus
  } else if (key === 'form') {
    if (option) own.form = option.name
    else delete own.form
  } else if (key === 'movement') {
    if (option?.id === 'movement:aquatic') own.aquatic = true
    else delete own.aquatic
  } else if (key === 'bonus') {
    if (option) own.bonus = ref(option)
    else delete own.bonus
  } else if (key === 'abilities') {
    // Each pick keeps the option it had; the second take of Skilled keeps the second skill.
    const had = {}
    for (const a of list) (had[a.ability.id] ??= []).push(a)
    const picked = (option || []).map((o) => {
      return had[o.id]?.shift() || { ability: { id: o.id, name: build.book.get(o.id).name } }
    })
    // Options of granted abilities stay.
    const st = abilityState(build, record, level, grantsOf(build, record))
    const kept = st.granted.concat(st.free).flatMap((s) => had[full(s)]?.filter((a) => a.option) || [])
    return { familiar: { ...own, abilities: [...picked, ...kept] } }
  } else if (key.startsWith('skill:')) {
    const st = abilityState(build, record, level, grantsOf(build, record))
    const n = Number(key.split(':')[1])
    const skills = st.all.filter((a) => a.slug === 'skilled')
    if (skills[n]?.granted) {
      if (option) own.grantedSkill = option.id
      else delete own.grantedSkill
    } else setOption('skilled', n - skills.filter((a) => a.granted).length, option?.id ?? null)
  } else if (key === 'resist') setOption('resistance', 0, option?.length ? option.map((o) => o.id) : null)
  else if (key === 'save') setOption('damage-avoidance', 0, option?.id ?? null)
  else if (key === 'speed') setOption('fast-movement', 0, option?.id ?? null)
  return { familiar: { ...own, abilities: list } }
}
const grantsOf = (build, record) => grants(build).find((g) => (g.entry.id === PET_FEAT) === (record.key !== 'familiar')) || grants(build)[0] || null

/** The activities the character's feats give the familiar, as the card lists them. */
const activities = (build, level) => build.entries.filter((e) => e.level <= level && FEAT_ACTIVITIES[e.entry.id])
  .map((e) => build.book.get(FEAT_ACTIVITIES[e.entry.id])).filter(Boolean).map((a) => [a.name, plain(a.description)])

/** The abilities as the card lists them: Skilled once, with every skill it was taken for. */
function listed(build, st, level) {
  const skilled = st.all.filter((a) => a.slug === 'skilled')
  return st.all.filter((a) => a.slug !== 'skilled' || a === skilled[0]).map((a) => {
    const [name, text] = described(build, a, st, level)
    return a.slug === 'skilled' ? [skilledText(build.book.get(full(a.slug))?.name || 'Skilled', skilled.map((x) => x.option)), text] : [name, text]
  })
}

/** An ability as the card lists it: its name with its option, and its text. */
function described(build, { slug, option }, st, level) {
  const entry = build.book.get(full(slug))
  if (!entry) return [capital(slug.replace(/-/g, ' ')), '']
  const chosen = Array.isArray(option) ? option.join(', ') : option
  let text = plain(entry.description)
  if (slug === 'resistance' && option?.length) {
    const amount = st.all.some((a) => a.slug === 'major-resistance') ? level : Math.max(1, Math.floor(level / 2))
    text = `Resistance ${amount} to ${option.join(' and ')}.`
  }
  return [chosen ? `${entry.name} (${capital(chosen)})` : entry.name, text]
}

function card({ build, record, level, grant, master }) {
  // A pet that is still planned is chosen ahead, as it will be at the level that gives it.
  const at = Math.max(level, grant?.level ?? 1)
  const st = abilityState(build, record, at, grant)
  const { about, own, spec } = st
  const unknown = !!own.specific && !spec
  const form = about.by.includes('feat:corgi-mount') ? 'Corgi' : own.form
  const abilities = [
    ...(st.patron ? [[st.patron.name, st.patron.text]] : []),
    ...listed(build, st, level),
    ...(spec?.unique || []),
    ...(about.pet ? [] : activities(build, level)),
  ]
  const picked = st.all.flatMap(({ slug, option }) => {
    const name = build.book.get(full(slug))?.name
    const said = [option].flat().filter(Boolean).map(capital).join(', ')
    return name ? [{ name, option: said || null, fixed: st.fixedOptions[slug] !== undefined }] : []
  })
  return {
    label: about.pet ? 'Pet' : 'Familiar',
    picked, shape: fixedFormOf(about) || spec ? null : own.form || null, aquatic: !!own.aquatic && !about.pet,
    choices: choices(build, record, at, grant, st),
    sub: own.specific?.name || form || '',
    note: unknown ? `${own.specific.name}: its own abilities aren't included` : null,
    credit: spec ? `${spec.title}, ${spec.source} (${spec.license})` : null,
    abilities, mods: {}, headline: 'skill:stealth', repairOnly: st.all.some((a) => a.slug === 'construct'),
    ...numbers({ build, level, st, master, attribute: castingAttribute(build, level, about) }),
  }
}

export default {
  kind: 'familiar', key: 'familiar', label: 'Familiar',
  refs: Object.keys(SPECIFIC).map(specificId),
  grants, card, choose,
}
