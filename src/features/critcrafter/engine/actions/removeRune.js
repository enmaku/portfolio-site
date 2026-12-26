// { type: 'removeRune', uid, slot, index? }: take a rune off an item and keep nothing. The book has no such process: it is for mistakes.
import { fundamentalName } from '../gear/runes.js'
import { withRunes, settleArmor } from '../gear/etching.js'
import { shownName } from '../gear/inventory.js'

export default function removeRune(character, { uid, slot, index }, view) {
  const g = view.gear.find((x) => x.uid === uid)
  const runes = view.runesOn(uid)
  const stored = slot === 'property' ? g?.runes?.property?.[index] : g?.runes?.[slot]
  if (!runes || !stored) return { character }
  const name = slot === 'property' ? runes.property[index].name : fundamentalName(view.book, runes.host, slot, stored)
  const next = withRunes(character, uid, (r) => (slot === 'property' ? { ...r, property: r.property.filter((_, i) => i !== index) } : { ...r, [slot]: 0 }))
  return { character: settleArmor(next, view, uid), label: `Removed ${name} from ${shownName(g)}` }
}
