// { type: 'equip', uid, on }: hold a weapon or other held item, wear armor or a worn item, take up a shield, or stop. Saved as the character's loadout.
import { handle } from '../gear/loadout.js'

export default function equip(character, { uid, on }, view) {
  const found = handle(character, view, uid)
  if (!found) return { character }
  const { load, item, name } = found
  const { kind } = item
  if (kind === 'armor') {
    // Something is always worn: armor comes off by putting on another.
    if (!on) return { character }
    for (const g of load.gear) if (g.kind === 'armor' && g.worn && g.uid !== uid) load.set(g.uid, { worn: false, invested: false })
    // Runed armor is put on to be used: it is invested with it (GM Core p. 224).
    load.set(uid, { worn: true, in: null, ...(item.investable ? { invested: true } : {}) })
    return load.done(`Wore ${name}`)
  }
  if (kind === 'shield') {
    if (on) for (const g of load.gear) if (g.kind === 'shield' && g.uid !== uid) load.set(g.uid, { held: 0, worn: false })
    load.set(uid, { ...(item.buckler ? { worn: on } : { held: on ? 1 : 0 }), ...(on ? { in: null } : {}) })
    if (on) load.fit(uid)
    return load.done(`${on ? 'Equipped' : 'Put away'} ${name}`)
  }
  if (item.wearable) {
    if (on === item.worn) return { character }
    load.set(uid, on ? { worn: true, in: null } : { worn: false, invested: false })
    return load.done(`${on ? 'Put on' : 'Took off'} ${name}`)
  }
  if (kind !== 'weapon' && kind !== 'held') return { character }
  if (!on) { load.release(item); return load.done(`Put away ${name}`) }
  load.set(uid, { held: item.grip, in: null })
  load.fit(uid)
  return load.done(`Held ${name}`)
}
