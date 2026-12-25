// Toy: the spells a wizard learns at each level (#669), kept in state.ch.learned. Toy counts: Player Core gives a wizard 10 cantrips
// and 5 rank-1 spells at level 1, but the toy catalogue only has 8 arcane cantrips, so it asks for 5.
import { watch } from 'vue'
import { state } from '../state.js'
import { commit } from '../session.js'
import { CATALOG, sp } from '../../spells/spells.js'

const isWizard = () => state.slots.find((s) => s.id === 'class')?.ref === 'class:wizard'
/** How many spells a level adds to the spellbook, and the highest rank it may take. */
export function spellsWanted(L) {
  if (!isWizard()) return null
  return L === 1 ? { cantrips: 5, spells: 5, cap: 1 } : { cantrips: 0, spells: 2, cap: Math.ceil(L / 2) }
}
export const learnedAt = (L) => state.ch?.learned[L] || []
export function learnStatus(L) {
  const w = spellsWanted(L); if (!w) return null
  const got = learnedAt(L).map((n) => CATALOG.find((c) => c.n === n)).filter(Boolean)
  const c = got.filter((x) => x.r === 0).length; const s = got.filter((x) => x.r > 0).length
  return { ...w, c, s, done: c >= w.cantrips && s >= w.spells, over: got.filter((x) => x.r > w.cap).map((x) => x.n), text: got.map((x) => x.n).join(', ') }
}
export const learnText = (L) => learnStatus(L)?.text || ''
export function setLearned(L, names) { commit(`Spellbook (L${L}): ${names.join(', ') || 'cleared'}`); state.ch.learned[L] = [...names] }

// The wizard's spellbook on the Spells tab follows what was learned (rank 1 and up) plus anything added outside level-up.
function syncBook() {
  const wiz = sp.casters.find((c) => c.key === 'wiz')
  if (!wiz || !state.ch) return
  const all = Object.entries(state.ch.learned).filter(([L]) => +L <= state.level).flatMap(([, v]) => v)
  const info = (n) => CATALOG.find((c) => c.n === n)
  wiz.book = [...new Set([...all.filter((n) => info(n)?.r > 0), ...state.ch.extraBook])].sort((a, b) => (info(a)?.r || 0) - (info(b)?.r || 0))
  const cantrips = all.filter((n) => info(n)?.r === 0)
  if (cantrips.length) wiz.cantrips = cantrips
}
// Started by the editor root: a top-level watch would run while the store is still loading (circular imports).
export function startBookSync() { return watch(() => [JSON.stringify(state.ch?.learned), state.level], syncBook, { immediate: true }) }
