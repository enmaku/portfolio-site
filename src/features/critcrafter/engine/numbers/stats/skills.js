// The sixteen skills and every Lore the character has, with the worn armor's check penalty.
import { checkPenaltyTo } from '../../gear/armor.js'
import { isLore, skillAttribute, skillName } from '../../text/labels.js'

export default function skills({ actor, armor, attribute, proficiency }) {
  return Object.entries(actor.skills).map(([id, rank]) => {
    const a = actor.data.system.skills[id]?.attribute || skillAttribute(id)
    const penalty = checkPenaltyTo(armor, id, a)
    return { key: `skill:${id}`, label: skillName(id), rank, attribute: a, from: actor.rankFrom[`system.skills.${id}.rank`] || null, selectors: [id, `${id}-check`, ...(isLore(id) ? [`${id.slice(5).toLowerCase().replaceAll(' ', '-')}-lore`, 'lore', 'lore-skill-check'] : []), 'skill-check', `${a}-based`, `${a}-skill-check`, 'all', 'check'], options: ['check:type:skill-check', `check:statistic:${id}`], base: [attribute(a), ...proficiency(rank, actor.rankFrom[`system.skills.${id}.rank`]), penalty && { slug: 'armor-check-penalty', label: `${armor.name} (check penalty, not for attacks)`, value: penalty, type: 'untyped' }] }
  })
}
