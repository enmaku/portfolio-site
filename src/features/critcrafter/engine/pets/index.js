// The character's pets: which there are, their choices, and their numbers. Pets are typed records in `choices.pets`
// (the character format's `pet`); one the rules give has no record until something is chosen for it.
//
// A kind of pet is a module in KINDS:
//   kind        the record's `kind`, which also names the block that holds its choices
//   key         what its pets are called: "companion", then "companion-2"
//   label       the kind in words
//   refs        ids its choices use that aren't bundle entries
//   grants(build)                      one per pet the rules give: { level, entry, home }
//   card({ build, record, key, level, grant, master }) { choices, sub, stats (defs for finish.js) | null, ...what the card shows };
//                                      `master()` is the character's own stats, `label` overrides the kind's
//   choose(block, choice, option, ctx)  the block with a choice made, `option` null to clear it, a list for a `multi` choice
// `sharedHp` and `damageRules` on a card: it has no HP of its own, and damage to it is
// its character's after these (damage.js). An attack with `dc` is a save against its DC, not a roll to hit.
import animalCompanion from './companion/index.js'
import familiar from './familiar/index.js'
import construct from './construct/index.js'
import eidolon from './eidolon/index.js'
import follower from './follower/index.js'
import swarm from './swarm/index.js'
import horde from './horde/index.js'
import { finishStats } from './finish.js'
import { damageText } from '../text/damage.js'

export const KINDS = [animalCompanion, familiar, construct, eidolon, follower, swarm, horde]
const byKind = Object.fromEntries(KINDS.map((k) => [k.kind, k]))
export const PET_REFS = new Set(KINDS.flatMap((k) => k.refs))

/** The records and grants of one kind, matched in order. A record the rules gave waits, unshown, while nothing gives it. */
function matched(kind, build, level) {
  const records = build.character.pets.filter((p) => p.kind === kind.kind)
  const grants = kind.grants(build)
  const taken = new Set(records.map((r) => r.key))
  const freeKey = () => {
    for (let n = 1; ; n++) {
      const key = n === 1 ? kind.key : `${kind.key}-${n}`
      if (!taken.has(key)) { taken.add(key); return key }
    }
  }
  const out = []
  for (let i = 0; i < Math.max(records.length, grants.length); i++) {
    const record = records[i]
    const grant = grants[i]
    // Given at a later level: nothing to show yet, but its choices can be made ahead.
    if (!grant && record.grantedBy) continue
    out.push({ key: record?.key || freeKey(), record: record || null, grant: grant || null })
  }
  return out.map((p) => ({ ...p, planned: !!p.grant && p.grant.level > level }))
}

/** "2d8+3 piercing + 6 fire plus 1d4 poison" */
export const attackText = ({ rider, ...damage }, bonus) => `${damageText({ ...damage, bonus })}${rider ? ` plus ${rider}` : ''}`

const statusOf = (c, level) => {
  if (c.level > level) return 'planned'
  if (c.kind === 'info' || c.kind === 'name' || c.optional) return 'ok'
  return c.value && !c.short ? 'ok' : 'todo'
}

/**
 * @returns {{ pets: object[], stats: object }} `pets`: { key, kind, label, name, grantedBy, imported, planned, choices, sub, stats, ... };
 *   each pet's `stats` maps a stat id to its stat key, and `stats` holds them all by key. A pet the character doesn't have yet
 *   at this level is `planned`: only its choices are there.
 */
export function petsOf(build, level, master) {
  const pets = []
  const stats = {}
  for (const kind of KINDS) {
    for (const { key, record, grant, planned } of matched(kind, build, level)) {
      const card = kind.card({ build, record, key, level, grant, master })
      const from = grant?.level ?? 1
      const choices = [{ key: 'name', level: from, label: 'Name', kind: 'name', value: record?.name || null }, ...card.choices]
        .map((c) => ({ pet: key, imported: !!record?.imported && !!c.value, ...c, status: statusOf(c, level) }))
      let ids = null
      let more = {}
      if (card.stats && !planned) {
        const own = finishStats(card.stats, { key, character: build.character, level })
        Object.assign(stats, own)
        const full = (id) => `pet:${key}:${id}`
        ids = Object.fromEntries(card.stats.map((d) => [d.id, full(d.id)]))
        more = {
          attacks: card.attacks.map((a) => ({ ...a, attack: full(a.attack), damage: full(a.damage), text: attackText(a.dice, own[full(a.damage)].value) })),
          speeds: card.speeds.map((x) => ({ type: x.type, stat: full(x.stat) })),
        }
      }
      pets.push({ ...card, key, kind: kind.kind, label: card.label || kind.label, name: record?.name || '', grantedBy: record?.grantedBy || grant?.home || null, imported: !!record?.imported, planned, choices, attacks: [], speeds: [], ...more, stats: ids })
    }
  }
  return { pets, stats }
}

/** The record with one choice made, and the choice in words. `value`: an option's id, a text for the name, or null. */
export function chooseFor(build, pet, choiceKey, value, level) {
  const kind = byKind[pet.kind]
  const choice = pet.choices.find((c) => c.key === choiceKey)
  if (!choice || choice.kind === 'info') throw new Error(`${pet.key}: no choice "${choiceKey}"`)
  const had = build.character.pets.find((p) => p.key === pet.key)
  if (!had && (value === null || value === '')) return null
  const record = had ? { ...had } : { key: pet.key, kind: kind.kind, ...(pet.grantedBy ? { grantedBy: pet.grantedBy } : {}), [kind.kind]: {} }
  let text
  if (choice.kind === 'name') {
    text = String(value || '').trim()
    if (text) record.name = text
    else delete record.name
  } else if (choice.kind === 'text') {
    text = String(value || '').trim()
    Object.assign(record, kind.choose(record, choiceKey, text, { build, level }))
  } else {
    const find = (id) => {
      const found = choice.options.find((o) => o.id === id)
      if (!found) throw new Error(`${pet.key} ${choiceKey}: no option "${id}"`)
      return found
    }
    const option = value === null ? null : Array.isArray(value) ? value.map(find) : find(value)
    text = Array.isArray(option) ? option.map((o) => o.name).join(', ') : option?.name || ''
    Object.assign(record, kind.choose(record, choiceKey, option, { build, level }))
  }
  delete record.imported
  return { record, label: `${record.name || kind.label}: ${choice.label} ${text || 'cleared'}` }
}
