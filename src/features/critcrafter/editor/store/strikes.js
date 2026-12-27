// The Weapons tab's Strikes: the engine's `strike:<uid>` and `strike-damage:<uid>` stats as one row each, damage under the attack.
// Runes and automatic bonus progression are the engine's.
import { state, shown } from './state.js'
import { view } from './session.js'
import { itemInfo, traitText } from '../gear/catalog.js'
import { damageText } from '../../engine/index.js'
import { propStatus, statusNote } from '../runes/runeRules.js'
import { line, situational } from './rows.js'

const signed = (n) => (n >= 0 ? `+${n}` : `${n}`)
const RANK = ['untrained', 'trained', 'expert', 'master', 'legendary']

const CATEGORY = { simple: 'simple weapons', martial: 'martial weapons', advanced: 'advanced weapons', unarmed: 'unarmed attacks' }

/** "Simple weapons, unarmed attacks: trained. Longsword: expert.": the ranks by category, then each carried weapon that is better than its category's. */
export function proficiencyText() {
  if (!view.value) return ''
  const { sheet, gear, book } = view.value
  const ranks = sheet.proficiencies.attacks
  const groups = [4, 3, 2, 1, 0].map((r) => [Object.keys(CATEGORY).filter((k) => ranks[k] === r).map((k) => CATEGORY[k]).join(', '), RANK[r]])
  const better = sheet.strikes.filter((s) => !s.granted).flatMap(({ uid }) => {
    const { id } = gear.find((g) => g.uid === uid)
    const { rank } = view.value.rankWith(id)
    return rank > ranks[book.get(id).system.category] ? [`${book.get(id).name}: ${RANK[rank]}.`] : []
  })
  return [...groups.filter(([names]) => names).map(([names, rank]) => `${names[0].toUpperCase()}${names.slice(1)}: ${rank}.`), ...new Set(better)].join(' ')
}

export function strikes({ add, byKey, sheet }) {
  return sheet.strikes.map((s) => {
    // An unarmed attack an entry gives isn't an item: no runes, nothing to hold.
    const item = s.granted ? { uid: s.uid, on: true } : state.gear.find((g) => g.uid === s.uid)
    const name = s.granted ? s.name : shown(item)
    const attack = sheet.stats[s.attack]
    const damage = s.damage && sheet.stats[s.damage]
    // A save-based attack (the light mortar's Launch) is rolled against its DC, not an attack roll.
    const row = add(s.attack, s.dc ? `${name} Launch` : `${name} Strike`, attack.lines.map(line),
      { rank: attack.rank * 2, situational: [...attack.situational, ...(damage?.situational || []).map((l) => ({ ...l, label: `Damage, ${l.label}` }))].map(situational), ...(attack.condDelta === undefined ? {} : { condDelta: attack.condDelta }) })
    const runes = s.granted ? [] : propStatus(item)
    row.dmg = '—'
    if (damage) {
      const dealt = damageOf({ name, damage, runes })
      Object.assign(row, dealt, { dmgKey: s.damage, ...(s.save ? { dmg: `${dealt.dmg}, ${s.save}` } : {}) })
      // Its flat damage as a number of its own, for the custom modifier dialog. Not in `rows`: it shows inside the Strike's row.
      byKey[s.damage] = { key: s.damage, label: `${name} damage`, value: damage.value, who: 'self', damageWith: (bonus) => `${damageText({ ...damage.damage, bonus })}${s.save ? `, ${s.save}` : ''}` }
    }
    return { item, name, granted: !!s.granted, situational: !!s.situational, key: s.attack, atk: row.value, dmg: row.dmg, rank: RANK[attack.rank], ...(s.dc ? { dc: true } : {}), traits: s.granted ? s.traits.map(traitText) : itemInfo(item.id).weapon.traits }
  })
}

/** #673: the damage's own block in the Breakdown: the dice and where they come from, the flat lines, then each rune's dice; dormant and outranked runes are struck through. */
function damageOf({ name, damage, runes }) {
  const { number, faces, type } = damage.damage
  return {
    dmg: damageText({ number, faces, bonus: damage.value, type, extra: damage.damage.extra }),
    dmgLines: [
      ...(number ? [{ text: `${number}d${faces}`, label: damage.diceFrom }] : []),
      ...damage.lines.map((l) => ({ text: signed(l.value), label: l.label, struck: l.struck, note: l.note, ...(l.custom ? { override: true } : {}) })),
      ...damage.damage.extra.map((x) => ({ text: `+${damageText(x)}`, label: x.from || name })),
      ...runes.filter((x) => x.status !== 'active').map((x) => ({ text: '—', label: `${x.name} rune`, struck: true, note: statusNote(x), ...(x.status === 'dormant' && { dormant: true }) })),
    ],
  }
}
