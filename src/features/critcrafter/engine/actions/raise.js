// { type: 'raise', uid, on }: raise an equipped shield, or lower it. Table state: no saved character holds it.
import { isEquipped } from '../gear/inventory.js'
import { handle } from '../gear/loadout.js'

export default function raise(character, { uid, on }, view) {
  const found = handle(character, view, uid)
  if (!found || found.item.kind !== 'shield' || !isEquipped(found.item) || on === found.item.raised) return { character }
  const { load, name } = found
  load.table({ raised: on ? uid : null })
  if (on) load.fit(uid)
  return load.done(`${on ? 'Raised' : 'Lowered'} ${name}`)
}
