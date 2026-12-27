// The DC and attack of each spellcasting source, of each source of focus spells and of each tradition of innate spells,
// the slots per day and the focus pool. Slots and the pool are stats so that they take a custom modifier.
import { castersOf, perDay } from '../../casting/casters.js'
import { itemCasting } from '../../casting/items.js'
import { focusOf, POOL_MAX } from '../../casting/focus.js'
import { INNATE_ATTRIBUTE, innateRank, isInnate } from '../../casting/innate.js'
import { innateOf } from '../facts.js'
import { applies } from '../actor.js'

export default function spellcasting({ build, actor, level, attribute, proficiency }) {
  const { rank } = actor.data.system.proficiencies.spellcasting
  const from = actor.rankFrom['system.proficiencies.spellcasting.rank']
  /** The DC and attack of whatever casts with one tradition, attribute and rank. */
  const casting = ({ key, name, tradition, ability, rank, from }) => {
    const own = [attribute(ability), ...proficiency(rank, from)]
    const shared = [`${ability}-based`, 'all']
    const of = (kind) => (tradition ? [`${tradition}-${kind}`] : [])
    return [
      { key: `spell-dc:${key}`, label: `${name} spell DC`, rank, attribute: ability, selectors: ['spell-dc', ...of('spell-dc'), ...shared], base: [{ label: 'Base', value: 10, type: 'base' }, ...own] },
      { key: `spell-attack:${key}`, label: `${name} spell attack`, rank, attribute: ability, selectors: ['spell-attack', 'spell-attack-roll', ...of('spell-attack'), 'attack-roll', ...shared], base: own },
    ]
  }
  return [...casters(), ...charges(), ...focus(), ...innate()]

  /** The charges of each staff and source of the player's own, and the one use a day of each wand. */
  function charges() {
    return itemCasting(build, level).sources.flatMap((s) => (s.kind === 'wands'
      ? s.spells.map((w) => ({ key: `charges:${w.key}`, label: `${w.item} uses`, selectors: [], min: 0, base: [{ label: 'Once a day', value: 1, type: 'base' }] }))
      : [{ key: `charges:${s.key}`, label: `${s.name} ${s.type === 'uses' ? 'uses' : 'charges'}`, selectors: [], min: 0, base: [{ ...s.base, type: 'base' }, ...expended(s)] }]))
  }

  function expended(s) {
    const extra = s.expend && build.character.table.casting?.[s.key]?.extra
    return extra ? [{ label: 'Spells expended today', value: extra, type: 'untyped' }] : []
  }

  function focus() {
    const { spells, sources } = focusOf(actor, build.inPlay(level))
    const points = spells.filter((s) => !s.cantrip)
    const extra = actor.data.system.resources.focus.max
    const held = points.length + extra
    return [
      ...Object.entries(sources).flatMap(([as, s]) => casting({ key: `focus:${as}`, name: `${s.name} focus`, tradition: s.tradition, ability: s.attribute, rank: s.rank, from: s.rankFrom })),
      held > 0 && {
        key: 'focus-pool', label: 'Focus pool', selectors: [], min: 0,
        base: [
          ...points.map((s) => ({ label: s.name, value: 1, type: 'untyped' })),
          extra && { label: 'Added by features', value: extra, type: 'untyped' },
          held > POOL_MAX && { label: `No more than ${POOL_MAX}`, value: POOL_MAX - held, type: 'untyped' },
        ],
      },
    ]
  }

  function innate() {
    const rows = innateOf(actor, actor.facts.filter((f) => f.kind === 'innate' && applies(actor, f, []) === true)).filter(isInnate)
    return [...new Set(rows.map((r) => r.tradition).filter(Boolean))].flatMap((tradition) => casting({
      key: `innate:${tradition}`, name: `Innate ${tradition}`, tradition, ability: INNATE_ATTRIBUTE, rank: innateRank(actor), from: rank >= innateRank(actor) ? from : 'innate spells',
    }))
  }

  function casters() { return castersOf(build, level).flatMap((caster) => {
    const day = perDay(caster, level)
    // A rank the table doesn't give can still be given by a custom modifier.
    const prefix = `spell-slots:${caster.key}:`
    const ranks = [...new Set([...Object.keys(day.slots), ...build.character.modifiers.filter((m) => m.stat.startsWith(prefix)).map((m) => m.stat.slice(prefix.length))].map(Number))].sort((a, b) => a - b)
    // An archetype's feats raise the proficiency of its own spells only; a higher rank from elsewhere counts for them too.
    const raised = (caster.rank || 0) > rank
    return [
      ...casting({ key: caster.key, name: caster.name, tradition: caster.tradition, ability: caster.ability, rank: raised ? caster.rank : rank, from: raised ? caster.rankFrom : from }),
      ...ranks.map((r) => ({
        key: `${prefix}${r}`, label: `${caster.name} rank ${r} slots`, selectors: [], min: 0,
        base: [
          day.slots[r] && { label: caster.kind === 'custom' ? caster.table.name : `${caster.table.name}, level ${level}`, value: day.slots[r] - (day.more[r]?.count || 0), type: 'base' },
          day.more[r] && { label: day.more[r].name, value: day.more[r].count, type: 'untyped' },
          day.curriculum[r] && { label: caster.font ? `${caster.font.name} slots` : `${caster.school ? `${caster.school.name} curriculum` : 'Apparition Magic'} slot`, value: day.curriculum[r], type: 'untyped' },
        ],
      })),
    ]
  }) }
}
