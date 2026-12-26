// The Weapons tab's Strikes: the engine's `strike:<uid>` and `strike-damage:<uid>` stats as one row each, damage under the attack.
// Toy on top: weapon runes and automatic bonus progression (#735), and enfeebled on the damage (the condition ticket).
import { state, shown } from './state.js'
import { view } from './session.js'
import { itemInfo } from '../gear/catalog.js'
import { damageText } from '../../engine/index.js'
import { propStatus, statusNote, fundName } from '../runes/runeRules.js'
import { target, line, situational } from './rows.js'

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

/** `abp`: the automatic bonuses at this level, or null. `active`: the character's conditions in effect. */
export function strikes({ add, byKey, sheet, abp, active }) {
  const enfeebled = active.find((c) => c.id === 'enfeebled' && !c.suppressedBy)?.value || 0
  return sheet.strikes.map((s) => {
    // An unarmed attack an entry gives isn't an item: no runes, nothing to hold.
    const item = s.granted ? { uid: s.uid, on: true } : state.gear.find((g) => g.uid === s.uid)
    const name = s.granted ? s.name : shown(item)
    const attack = sheet.stats[s.attack]
    const damage = s.damage && sheet.stats[s.damage]
    const potency = abp ? abp.atk : item.runes?.pot || 0
    const row = add(s.attack, `${name} Strike`, [...attack.lines.map(line), ...(potency ? [{ label: abp ? 'Attack potency (automatic bonus progression)' : `+${potency} weapon potency rune`, v: potency }] : [])],
      { rank: attack.rank * 2, situational: [...attack.situational, ...(damage?.situational || []).map((l) => ({ ...l, label: `Damage, ${l.label}` }))].map(situational) },
      target('check', attack.attribute, 'attack', s.melee ? 'melee' : 'ranged'))
    const runes = s.granted ? [] : propStatus(item, state)
    row.dmg = '—'
    if (damage) {
      const off = damage.attribute === 'str' ? enfeebled : 0
      Object.assign(row, damageOf({ item, name, damage, runes, abp, enfeebled: off }), { dmgKey: s.damage })
      // Its flat damage as a number of its own, for the custom modifier dialog. Not in `rows`: it shows inside the Strike's row.
      byKey[s.damage] = { key: s.damage, label: `${name} damage`, value: damage.value - off, who: 'self' }
    }
    return { item, name, granted: !!s.granted, situational: !!s.situational, key: s.attack, atk: row.value, dmg: row.dmg, rank: RANK[attack.rank], traits: s.granted ? s.traits : itemInfo(item.id).weapon.traits }
  })
}

/** #673: the damage's own block in the Breakdown: the dice and where they come from, the flat lines, then each rune's dice; dormant and outranked runes are struck through. */
function damageOf({ item, name, damage, runes, abp, enfeebled }) {
  const striking = abp ? abp.dice - 1 : item.runes?.str || 0
  const { faces, type } = damage.damage
  const number = damage.damage.number + (faces ? striking : 0)
  const from = !striking ? 'Weapon die' : abp ? 'Devastating attacks (automatic bonus progression)' : `${fundName('weapon', 'str', striking)} rune`
  const extra = [...damage.damage.extra, ...runes.filter((x) => x.status === 'active' && x.def?.dmg).map((x) => fromRune(x.def.dmg))]
  return {
    dmg: damageText({ number, faces, bonus: damage.value - enfeebled, type, extra }),
    dmgLines: [
      ...(number ? [{ text: `${number}d${faces}`, label: from }] : []),
      ...damage.lines.map((l) => ({ text: signed(l.value), label: l.label, struck: l.struck, note: l.note, ...(l.custom ? { override: true } : {}) })),
      ...(enfeebled ? [{ text: `-${enfeebled}`, label: `Enfeebled ${enfeebled}` }] : []),
      ...damage.damage.extra.map((x) => ({ text: `+${damageText(x)}`, label: x.from || name })),
      ...runes.filter((x) => x.def?.dmg || x.status !== 'active').map((x) => ({ text: x.def?.dmg ? '+' + x.def.dmg : '—', label: `${x.name} rune`, struck: x.status !== 'active', note: statusNote(x) })),
    ],
  }
}
/** "1d6 fire", as the toy runes write their damage. */
function fromRune(text) {
  const [, number, faces, type] = text.match(/^(\d+)d(\d+) (.+)$/)
  return { number: Number(number), faces: Number(faces), bonus: 0, type }
}
