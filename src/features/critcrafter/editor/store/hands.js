// Held, worn and raised, as the engine decides them (engine/gear): two hands, one body armor, one shield.
import { state, shown } from './state.js'
import { view, apply } from './session.js'

export { MAX_HANDS } from '../../engine/index.js'
export const isWeapon = (g) => g.kind === 'weapon'
// #668: a wand or other held item (no weapon stats) takes a hand too; it is held from the Weapons tab's "Other held items".
export const isHeldItem = (g) => g.kind === 'held'
export const handsInUse = () => view.value?.hands.used ?? 0

/** Apply a change of what is in use, saying what had to be put away and what temporary HP it gave. */
export function act(action) {
  const { putAway, tempHp } = apply(action)
  if (tempHp) state.notice = `${tempHp.amount} temporary HP from ${tempHp.name}`
  if (putAway) state.notice = `Hands full: put away ${putAway.map(({ uid, lowered }) => shown(state.gear.find((g) => g.uid === uid)) + (lowered ? ' (lowered)' : '')).join(', ')}`
}
export const toggleGrip = (g) => act({ type: 'setGrip', uid: g.uid, hands: g.grip === 1 ? 2 : 1 })
export const toggleEquip = (g) => act({ type: 'equip', uid: g.uid, on: !g.on })
export const toggleRaise = (g) => act({ type: 'raise', uid: g.uid, on: !g.raised })
