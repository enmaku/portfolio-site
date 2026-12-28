// Bulwark (Player Core, "Armor Traits"): +3 instead of Dexterity on Reflex saves against damaging effects.
import { abpLine } from '../../abp.js'
import { hasTrait } from '../../gear/items.js'
import { fundamentalName } from '../../gear/runes.js'

const SAVES = { fortitude: ['Fortitude', 'con'], reflex: ['Reflex', 'dex'], will: ['Will', 'wis'] }

export default function saves({ build, actor, armor, attribute, proficiency }) {
  const more = armor && hasTrait(armor.item.entry, 'bulwark') ? 3 - actor.attributes.dex.modifier : 0
  const bulwark = { slug: 'bulwark', label: 'Bulwark (+3 instead of Dex, against damaging effects)', value: more, type: 'untyped' }
  const resilient = actor.abp ? abpLine('Saving throw', actor.abp.save) : armor?.resilient && { label: `${fundamentalName(build.book, 'armor', 'resilient', armor.resilient)} rune (${armor.name})`, value: armor.resilient, type: 'item' }
  const against = (armor?.runes || []).filter((r) => r.saves).map((r) => ({ label: r.saves, value: 0, type: 'untyped' }))
  return Object.entries(SAVES).map(([id, [label, a]]) => {
    const { rank } = actor.data.system.saves[id]
    // The sheet has no save DCs, so a modifier to one (Wrestler Dedication's Fortitude and Reflex DCs) is listed as
    // situational on the save it defends (#871).
    return { key: `save:${id}`, label, rank, attribute: a, selectors: [id, `${id}-dc`, 'saving-throw', `${a}-based`, 'all', 'check'], options: ['check:type:saving-throw', `check:statistic:${id}`], moment: [id === 'reflex' && more > 0 && bulwark, ...against], base: [attribute(a), ...proficiency(rank, actor.rankFrom[`system.saves.${id}.rank`]), resilient] }
  })
}
