// Each spellcasting source's DC, attack and slots per day. Slots are stats so that they take a custom modifier.
import { castersOf, perDay } from '../../casting/casters.js'

export default function spellcasting({ build, actor, level, attribute, proficiency }) {
  const { rank } = actor.data.system.proficiencies.spellcasting
  const from = actor.rankFrom['system.proficiencies.spellcasting.rank']
  return castersOf(build, level).flatMap((caster) => {
    // An archetype's feats raise the proficiency of its own spells only; a higher rank from elsewhere counts for them too.
    const raised = (caster.rank || 0) > rank
    const best = raised ? caster.rank : rank
    const own = [attribute(caster.ability), ...proficiency(best, raised ? caster.rankFrom : from)]
    const shared = [`${caster.ability}-based`, 'all']
    const day = perDay(caster, level)
    const of = (roll) => (caster.tradition ? [`${caster.tradition}-${roll}`] : [])
    // A rank the table doesn't give can still be given by a custom modifier.
    const prefix = `spell-slots:${caster.key}:`
    const ranks = [...new Set([...Object.keys(day.slots), ...build.character.modifiers.filter((m) => m.stat.startsWith(prefix)).map((m) => m.stat.slice(prefix.length))].map(Number))].sort((a, b) => a - b)
    return [
      { key: `spell-dc:${caster.key}`, label: `${caster.name} spell DC`, rank: best, attribute: caster.ability, selectors: ['spell-dc', ...of('spell-dc'), ...shared], base: [{ label: 'Base', value: 10, type: 'base' }, ...own] },
      { key: `spell-attack:${caster.key}`, label: `${caster.name} spell attack`, rank: best, attribute: caster.ability, selectors: ['spell-attack', 'spell-attack-roll', ...of('spell-attack'), 'attack-roll', ...shared], base: own },
      ...ranks.map((r) => ({
        key: `${prefix}${r}`, label: `${caster.name} rank ${r} slots`, selectors: [], min: 0,
        base: [
          day.slots[r] && { label: `${caster.table.name}, level ${level}`, value: day.slots[r], type: 'base' },
          day.curriculum[r] && { label: `${caster.school.name} curriculum slot`, value: day.curriculum[r], type: 'untyped' },
        ],
      })),
    ]
  })
}
