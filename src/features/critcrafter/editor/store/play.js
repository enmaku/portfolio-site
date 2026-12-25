// Table state: hit points and rests.
import { state } from './state.js'
import { engine } from './engine.js'
import { spellsRest } from '../spells/spells.js'

// HP tracking, mirroring the mobile viewer: damage hits temp first, temp HP does not stack (highest wins), rests apply immediately.
export const maxHp = () => engine.value.byKey.hp.value
export const curHp = () => (state.hpCur == null ? maxHp() : Math.min(state.hpCur, maxHp()))
export function hpDamage(n) { let r = n; const t = Math.min(state.hpTemp, r); state.hpTemp -= t; r -= t; state.hpCur = Math.max(0, curHp() - r) }
export function hpHeal(n) { state.hpCur = Math.min(maxHp(), curHp() + n) }
export function hpSetTemp(n) { state.hpTemp = Math.max(state.hpTemp, n) }
export const RESTS = [
  { kind: 'refocus', label: 'Refocus', icon: 'self_improvement', text: 'Spend 10 minutes: regain 1 focus point.' },
  { kind: '8h', label: '8 h', icon: 'bedtime', text: 'Regain Con modifier (minimum 1) × level HP, refill spell slots and focus, clear temp HP.' },
  { kind: '24h', label: '24 h', icon: 'hotel', text: 'Regain twice that HP, refill spell slots and focus, clear temp HP.' },
  { kind: 'extended', label: 'Extended', icon: 'night_shelter', text: 'A week of downtime: full HP, refill spell slots and focus, clear temp HP.' },
]
export function doRest(kind) {
  spellsRest(kind)
  const per = Math.max(1, engine.value.mods.Con) * state.level
  if (kind === '8h') { hpHeal(per); state.hpTemp = 0 }
  else if (kind === '24h') { hpHeal(2 * per); state.hpTemp = 0 }
  else if (kind === 'extended') { state.hpCur = maxHp(); state.hpTemp = 0 }
}
