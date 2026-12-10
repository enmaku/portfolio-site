/**
 * Pure view logic for the Pets tab. No sheet maths: it orders, hides, labels and formats numbers
 * the sheet function already computed, and recombines familiar AC with the live armor AC.
 */
import { rankLadder, signed } from './screenModel.js'
import { liveAc } from '../table/tableState.js'

/** The character's current armor AC as a Stat, without any raised shield (what a familiar uses). */
export function familiarLiveAc(sheet, tableState) {
  return liveAc(sheet, { ...tableState, shieldRaised: false })
}

const KIND_ORDER = ['eidolon', 'construct', 'animalCompanion', 'follower', 'swarm', 'horde', 'familiar']
const KIND_LABEL = {
  eidolon: 'Eidolon',
  construct: 'Construct companion',
  animalCompanion: 'Animal companion',
  follower: 'Follower',
  swarm: 'Swarm',
  horde: 'Horde',
  familiar: 'Familiar',
}
const TAG_LABEL = {
  familiar: 'Familiar',
  master: 'Master',
  companion: 'Companion',
  evolution: 'Evolution',
  construct: 'Construct',
}
const SAVES = [
  ['fortitude', 'Fortitude'],
  ['reflex', 'Reflex'],
  ['will', 'Will'],
]

/** Pets in display order (stable within a kind). @param {any[]} pets */
export function orderPets(pets) {
  const rank = (p) => {
    const i = KIND_ORDER.indexOf(p.kind)
    return i < 0 ? KIND_ORDER.length : i
  }
  return pets
    .map((p, i) => [p, i])
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([p]) => p)
}

/** The "Pet" dropdown: hidden for one pet; option text is "title · subtitle". @param {any[]} pets */
export function petPicker(pets) {
  return {
    show: pets.length > 1,
    options: pets.map((p) => ({ value: p.key, label: p.subtitle ? `${p.title} · ${p.subtitle}` : p.title })),
  }
}

/** First speed, with "+" when the pet has more movement types. @param {{ type: string, feet: number }[]} speeds */
export function speedText(speeds) {
  if (!speeds?.length) return '—'
  return `${speeds[0].feet} ft${speeds.length > 1 ? '+' : ''}`
}

const hasNumbers = (p) =>
  p.hp !== null || p.perception !== null || p.presets.length > 0 || SAVES.some(([id]) => p.saves[id] !== null)

/**
 * Topper for one pet. `ctx.liveAc` is the character's current armor AC without the shield, a Stat.
 * `ctx.track` is the pet's table state (`petTrack`). `hp.mode`: 'shared' (eidolon: opens the
 * character's HP), 'pet' (own HP: `current`/`max`/`temp`, `healLabel`, `target` is its max stat),
 * 'none' (no numbers: a dash, not tappable).
 * @param {any} pet
 * @param {{ liveAc: any }} ctx
 */
export function petTopper(pet, { liveAc, track = null }) {
  let hp
  if (pet.sharedHp) hp = { mode: 'shared', caption: 'shared' }
  else if (pet.hp) {
    hp = {
      mode: 'pet',
      current: track?.hp ?? pet.hp.value,
      max: pet.hp.value,
      temp: track?.tempHp ?? 0,
      healLabel: (track?.repair ?? pet.repairOnly) ? 'Repair' : 'Heal',
      target: { label: 'HP max', stat: pet.hp, signed: false },
    }
  }
  else hp = { mode: 'none', text: '—' }

  let acStat = pet.ac
  if (pet.acFromMaster) acStat = liveAc ?? null
  else if (pet.kind === 'eidolon') acStat = pet.presets[0]?.ac ?? null

  return {
    title: pet.title,
    caption: pet.subtitle ? `${KIND_LABEL[pet.kind]} · ${pet.subtitle}` : KIND_LABEL[pet.kind],
    hp,
    ac: acStat ? { label: 'AC', stat: acStat, signed: false } : null,
    perception: pet.perception ? { label: 'Perception', stat: pet.perception, signed: true } : null,
    speed: speedText(pet.speeds),
  }
}

/** Segments the pet shows: no-number cards (follower, swarm, horde) only have Abilities. @param {any} pet */
export function petSegments(pet) {
  const segs = []
  if (!pet) return segs
  if (hasNumbers(pet)) segs.push({ id: 'stats', label: 'Stats' }, { id: 'attacks', label: 'Attacks' })
  if (pet.abilities.length > 0 || pet.equipment.length > 0) segs.push({ id: 'abilities', label: 'Abilities' })
  return segs
}

const modCell = (m) => ({ id: m.id, label: m.id.toUpperCase(), mod: signed(m.mod) })

/** Stats segment: saves, ability mods, caption, closed Skills, eidolon presets, note, credit. @param {any} pet */
export function petStatsView(pet) {
  const caption = [pet.size, pet.senses.join(', ')].filter(Boolean).join(' · ')
  return {
    saves: SAVES.filter(([id]) => pet.saves[id]).map(([id, label]) => ({ id, label, stat: pet.saves[id], signed: true })),
    abilities: pet.abilityMods.map(modCell),
    caption,
    skills: pet.skills.map((s) => ({
      key: s.key,
      label: s.name,
      ladder: s.rank ? rankLadder(s.rank) : null,
      stat: s.bonus,
      signed: true,
    })),
    presets: pet.presets.map((p) => ({
      label: p.label,
      mods: p.abilityMods.map(modCell),
      ac: { label: `AC (${p.label})`, stat: p.ac, signed: false },
      reflex: { label: `Reflex (${p.label})`, stat: p.reflex, signed: true },
      attacks: p.attacks.map((a) => ({ label: a.label, bonus: { label: `${a.label} (${p.label})`, stat: a.bonus, signed: true } })),
    })),
    note: pet.note,
    credit: pet.credit ? `${pet.credit.source} · ${pet.credit.license}` : null,
  }
}

/** Attacks segment rows, or an empty-state line. @param {any} pet */
export function petAttacksView(pet) {
  const rows = pet.attacks.map((a) => ({
    key: a.key,
    name: a.name,
    damage: a.damage,
    traits: a.traits,
    bonus: a.bonus ? { label: `${a.name} attack`, stat: a.bonus, signed: true } : null,
  }))
  if (rows.length > 0) return { rows, empty: null }
  return { rows, empty: pet.kind === 'eidolon' ? 'Strike bonuses are shown per preset on the Stats segment' : 'No attacks' }
}

/** Abilities segment: cards with a source tag label, then plain-text equipment. @param {any} pet */
export function petAbilitiesView(pet) {
  return {
    cards: pet.abilities.map((entry) => ({ entry, tagLabel: TAG_LABEL[entry.tag] ?? null })),
    equipment: pet.equipment.map((e) => (e.qty > 1 ? `${e.name} ×${e.qty}` : e.name)),
  }
}

/**
 * The "Your choices" list for a pet (spec #653): one row per question the function sent, in its order.
 * No rules here: an answer is shown as the label of the chosen option(s), a finished pick-N as a green check.
 * @param {any} pet
 */
export function petChoiceRows(pet) {
  return (pet?.questions ?? []).map((q) => {
    const answered = q.answer != null
    const labelOf = (v) => q.options.find((o) => o.value === v)?.label ?? String(v)
    let text = null
    if (answered) text = Array.isArray(q.answer) ? q.answer.map(labelOf).join(', ') : labelOf(q.answer)
    return { id: q.id, label: q.label, answered, text, check: answered && q.type === 'pickN' }
  })
}

/** True when any question has an answer (shows "Clear answers for this pet"). @param {any} pet */
export const petHasAnswers = (pet) => (pet?.questions ?? []).some((q) => q.answer != null)

/** The value a pick-N draft holds after tapping `value`: toggles, never past `pick`. @param {string[]} draft */
export function toggleDraft(draft, value, pick) {
  if (draft.includes(value)) return draft.filter((v) => v !== value)
  return draft.length < pick ? [...draft, value] : draft
}
