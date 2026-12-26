// { type: 'swapRunes', uid, a, b }: two property runes change places. The order says which are active.
import { withRunes } from '../gear/etching.js'
import { shownName } from '../gear/inventory.js'

export default function swapRunes(character, { uid, a, b }, view) {
  const g = view.gear.find((x) => x.uid === uid)
  const names = view.runesOn(uid)?.property.map((r) => r.name)
  if (a === b || !g?.runes?.property?.[a] || !g.runes.property[b]) return { character }
  const next = withRunes(character, uid, (r) => ({ ...r, property: r.property.map((p, i, all) => (i === a ? all[b] : i === b ? all[a] : p)) }))
  return { character: next, label: `${names[a]} active instead of ${names[b]} on ${shownName(g)}` }
}
