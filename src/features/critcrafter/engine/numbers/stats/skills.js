// The sixteen skills and every Lore the character has, with the worn armor's check penalty.
import { abpLine, skillPotency } from '../../abp.js'
import { checkPenaltyTo } from '../../gear/armor.js'
import { isLore, skillAttribute, skillName } from '../../text/labels.js'

export default function skills({ build, level, actor, armor, attribute, proficiency }) {
  const potency = actor.abp ? skillPotency(build.character, level) : {}
  return Object.entries(actor.skills).map(([id, rank]) => {
    const a = actor.data.system.skills[id]?.attribute || skillAttribute(id)
    const penalty = checkPenaltyTo(armor, id, a)
    const runes = armor?.runes || []
    const rune = runes.filter((r) => r.skill?.[0] === id).map((r) => ({ label: `${r.name} rune (${armor.name})`, value: r.skill[1], type: actor.abp ? 'potency' : 'item' }))
    // Slick: only to Escape and to Squeeze, so never part of the number.
    const escape = id === 'acrobatics' ? runes.filter((r) => r.escape).map((r) => ({ label: `+${r.escape} item bonus to Escape and Squeeze (${r.name} rune)`, value: 0, type: 'untyped' })) : []
    return { key: `skill:${id}`, label: skillName(id), rank, attribute: a, from: actor.rankFrom[`system.skills.${id}.rank`] || null, selectors: [id, `${id}-check`, ...(isLore(id) ? [`${id.slice(5).toLowerCase().replaceAll(' ', '-')}-lore`, 'lore', 'lore-skill-check'] : []), 'skill-check', `${a}-based`, `${a}-skill-check`, 'all', 'check'], options: ['check:type:skill-check', `check:statistic:${id}`], base: [attribute(a), ...proficiency(rank, actor.rankFrom[`system.skills.${id}.rank`]), penalty && { slug: 'armor-check-penalty', label: `${armor.name} (check penalty, not for attacks)`, value: penalty, type: 'untyped' }, abpLine('Skill', potency[id]), ...rune], moment: escape }
  })
}
