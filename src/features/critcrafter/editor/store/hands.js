// Held, equipped and raised, as the mobile viewer has it: two hands, one body armor, one shield.
import { state, shown } from './state.js'
import { ITEM } from '../gear/gearData.js'

export const MAX_HANDS = 2
// #668: a staff with weapon stats is held like a weapon.
export const isWeapon = (g) => g.kind === 'weapon' || g.kind === 'staff'
// #668: a wand or other held item (no weapon stats) takes a hand too; it is held from the Weapons tab's "Other held items".
export const isHeldItem = (g) => !isWeapon(g) && (g.kind === 'wand' || ITEM[g.id]?.cat === 'Held items' || (/held/.test(ITEM[g.id]?.usage || '') && !/worn/.test(ITEM[g.id]?.usage || '')))
const heldWeapons = () => state.gear.filter((g) => (isWeapon(g) || isHeldItem(g)) && g.on)
const shieldNow = () => state.gear.find((g) => g.kind === 'shield' && g.on)
export const shieldHands = (g) => (!g || !g.on ? 0 : g.buckler ? (g.raised ? 1 : 0) : 1)
export const handsInUse = () => heldWeapons().reduce((n, g) => n + (g.grip ?? 1), 0) + shieldHands(shieldNow())
const released = (names) => { if (names.length) state.notice = `Hands full: put away ${names.join(', ')}` }
function enforceHands(g) {
  const dropped = []
  for (const w of heldWeapons().filter((x) => x !== g)) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(shown(w)) }
  const sh = shieldNow()
  if (handsInUse() > MAX_HANDS && sh) { if (sh.buckler) sh.raised = false; else { sh.on = false; sh.raised = false } dropped.push(shown(sh) + (sh.buckler ? ' (lowered)' : '')) }
  released(dropped)
}
function fitShield() {
  const dropped = []
  for (const w of heldWeapons()) { if (handsInUse() <= MAX_HANDS) break; w.on = false; dropped.push(shown(w)) }
  released(dropped)
}
export function toggleGrip(g) { g.grip = g.grip === 1 ? 2 : 1; if (g.on) enforceHands(g) }
export function toggleEquip(g) {
  if (isWeapon(g) || isHeldItem(g)) { g.on = !g.on; if (g.on) { g.in = null; enforceHands(g) } return } // drawing takes it out of its container or the stash
  if (g.kind === 'armor' && !g.on) state.gear.filter((a) => a.kind === 'armor').forEach((a) => (a.on = false))
  if (g.kind === 'shield') { const was = g.on; state.gear.filter((a) => a.kind === 'shield').forEach((a) => { a.on = false; a.raised = false }); g.on = !was; if (g.on) fitShield(); return }
  if (g.kind === 'armor' && g.on) return // always wearing something: clothing is the fallback
  g.on = !g.on
}
export function toggleRaise(g) { if (!g.on) return; g.raised = !g.raised; if (g.raised) fitShield() }
