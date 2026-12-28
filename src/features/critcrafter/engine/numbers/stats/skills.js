// The sixteen skills and every Lore the character has, with the worn armor's check penalty.
import { abpLine, skillPotency } from '../../abp.js'
import { checkPenaltyTo } from '../../gear/armor.js'
import { isLore, skillAttribute, skillName } from '../../text/labels.js'

export default function skills({ build, level, actor, armor, attribute, proficiency }) {
  const potency = actor.abp ? skillPotency(build.character, level) : {}
  return Object.entries(actor.skills).map(([id, own]) => {
    // Another skill's rank and attribute in place of its own, when that is better (a chirurgeon's Crafting for Medicine).
    const stand = actor.data.flags.system.skillSubstitutions?.[id]
    const bonus = (rank, key) => actor.attributes[key].modifier + proficiency(rank).reduce((t, l) => t + l.value, 0)
    const ownKey = actor.data.system.skills[id]?.attribute || skillAttribute(id)
    const better = stand && bonus(actor.skills[stand], skillAttribute(stand)) >= bonus(own, ownKey)
    const used = better ? stand : id
    const rank = stand ? Math.max(own, actor.skills[stand]) : own
    const a = better ? skillAttribute(stand) : ownKey
    const source = actor.rankFrom[`system.skills.${used}.rank`]
    const penalty = checkPenaltyTo(armor, id, a)
    const runes = armor?.runes || []
    const rune = runes.filter((r) => r.skill?.[0] === id).map((r) => ({ label: `${r.name} rune (${armor.name})`, value: r.skill[1], type: actor.abp ? 'potency' : 'item' }))
    // Slick: only to Escape and to Squeeze, so never part of the number.
    const escape = id === 'acrobatics' ? runes.filter((r) => r.escape).map((r) => ({ label: `+${r.escape} item bonus to Escape and Squeeze (${r.name} rune)`, value: 0, type: 'untyped' })) : []
    return { key: `skill:${id}`, label: skillName(id), rank, attribute: a, from: source || null, selectors: [id, `${id}-check`, ...(isLore(id) ? [`${id.slice(5).toLowerCase().replaceAll(' ', '-')}-lore`, 'lore', 'lore-skill-check'] : []), 'skill-check', `${a}-based`, `${a}-skill-check`, 'all', 'check'], options: ['check:type:skill-check', `check:statistic:${id}`], base: [attribute(a), ...proficiency(better ? actor.skills[stand] : own, better ? `${skillName(stand)} in place of ${skillName(id)}` : source), penalty && { slug: 'armor-check-penalty', label: `${armor.name} (check penalty, not for attacks)`, value: penalty, type: 'untyped' }, abpLine('Skill', potency[id]), ...rune], moment: escape }
  })
}
