// { type: 'moveItem', uid, to }: where an item is. `to` is a container's uid, 'not-carried', null for carried and put away, or 'in-use' to hold
// or wear it. Put into a container or left behind, it is no longer held, worn or invested: an invested item is never inside a container.
import { NOT_CARRIED, shownName } from '../gear/inventory.js'
import { handle } from '../gear/loadout.js'
import equip from './equip.js'

export default function moveItem(character, { uid, to }, view) {
  const found = handle(character, view, uid)
  if (!found) return { character }
  const { load, item, name } = found
  if (to === 'in-use') return item.held || item.worn ? { character } : equip(character, { uid, on: true }, view)
  const box = to && to !== NOT_CARRIED ? load.find(to) : null
  if (box) {
    // A container can't go into itself or anything it holds.
    for (let at = box, seen = new Set(); at && !seen.has(at.uid); at = load.find(at.in)) { if (at.uid === uid) return { character }; seen.add(at.uid) }
    if (!box.container) return { character }
  } else if (to !== null && to !== NOT_CARRIED) return { character }
  // Something is always worn: armor isn't taken off just by carrying it.
  if (to === null && item.kind === 'armor' && item.worn) return { character }
  if (item.held) load.release(item)
  // Somewhere else is organising, which is saved. Only out of the hands, or taken off, is play, as `equip` is.
  if (to === item.in) load.set(uid, { worn: false, invested: false })
  else load.keep(uid, { in: to, held: 0, worn: false, invested: false })
  const dest = box ? shownName(box) : to ? 'Not carried' : 'Carried'
  return load.done(`Moved ${name} to ${dest}${item.invested ? ' (no longer invested)' : ''}`)
}
