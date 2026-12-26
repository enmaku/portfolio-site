// 10 + Dexterity up to the armor's cap + the proficiency with what is worn + the armor's item bonus, and a raised shield's
// circumstance bonus (Player Core, "Armor Class" and "Raise a Shield").
import { abpLine } from '../../abp.js'
import { itemRank } from '../itemRank.js'
import { signed } from '../../text/labels.js'

export default function armorClass({ build, actor, armor, shield, attribute, proficiency }) {
  const { rank, from } = armor ? itemRank(actor, build.book, armor.item.entry)
    : { rank: actor.data.system.proficiencies.defenses.unarmored.rank, from: actor.rankFrom['system.proficiencies.defenses.unarmored.rank'] }
  const caps = [...(armor && armor.dexCap !== null ? [{ value: armor.dexCap, label: armor.name }] : []), ...actor.dexCaps]
  const cap = caps.reduce((a, b) => (a && a.value <= b.value ? a : b), null)
  const dex = attribute('dex')
  return {
    key: 'ac', label: 'Armor Class', selectors: ['ac', 'dex-based', 'all'], rank, attribute: 'dex',
    base: [
      { label: 'Base', value: 10, type: 'base' },
      cap && dex.value > cap.value ? { ...dex, value: cap.value, label: `${dex.label} (capped at ${signed(cap.value)} by ${cap.label})` } : dex,
      ...proficiency(rank, from),
      armor?.bonus && { label: armor.name, value: armor.bonus, type: 'item' },
      // The potency rune raises the armor's item bonus, so it adds to it (GM Core p. 224).
      actor.abp ? abpLine('Defense', actor.abp.defense) : armor?.potency && { label: `+${armor.potency} armor potency rune (${armor.name})`, value: armor.potency, type: 'potency' },
      // Untyped here, as it adds on top of the potency bonus, of which only the highest counts.
      armor?.raised && { label: `${armor.raised.from} rune (${armor.name})`, value: armor.raised.value, type: 'untyped' },
      shield?.raised && { slug: 'raised-shield', label: `${shield.name} (raised)`, value: shield.bonus, type: 'circumstance' },
    ],
  }
}
