// Land Speed: the ancestry's, or a better one an entry gives, less what armor and a heavy shield take. No penalty takes it below 5 feet (Player Core, "Encumbered").
import { applies } from '../actor.js'
import { evaluate } from '../../rules/formula.js'

export default function speed({ build, actor, armor, shield }) {
  const ancestry = build.entries.find((e) => e.entry.category === 'ancestry')?.entry
  const own = ancestry && { label: ancestry.name, value: actor.speed, type: 'base' }
  const given = actor.facts.filter((f) => f.kind === 'speed' && f.type === 'land' && applies(actor, f, []) === true)
    .map((f) => ({ label: f.from, value: Math.floor(evaluate(f.value, f.lookup) ?? 0), type: 'base' }))
  const best = [own, ...given].filter(Boolean).reduce((a, b) => (a && a.value >= b.value ? a : b), null)
  return { key: 'speed', label: 'Speed', selectors: ['speed', 'land-speed', 'all-speeds'], min: best ? 5 : 0, base: [best, ...penalties(armor, shield)] }
}

export const penalties = (armor, shield) => [armor, shield].map((x, i) => x?.speedPenalty && { slug: i ? 'shield-speed-penalty' : 'armor-speed-penalty', label: x.name, value: x.speedPenalty, type: 'untyped' })
