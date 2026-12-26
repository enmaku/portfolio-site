// Perception, and initiative rolled with it.
import { abpLine } from '../../abp.js'

export default function perception({ actor, attribute, proficiency }) {
  const { rank } = actor.data.system.perception
  const base = [attribute('wis'), ...proficiency(rank, actor.rankFrom['system.perception.rank']), actor.abp && abpLine('Perception', actor.abp.perception)]
  const shared = { rank, attribute: 'wis', base, options: ['check:type:perception-check', 'check:statistic:perception', 'perception'] }
  return [
    { key: 'perception', label: 'Perception', selectors: ['perception', 'wis-based', 'all', 'check'], ...shared },
    { key: 'initiative', label: 'Initiative', selectors: ['perception', 'initiative', 'wis-based', 'all', 'check'], ...shared },
  ]
}
