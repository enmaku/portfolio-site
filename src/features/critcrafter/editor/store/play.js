// Play: hit points and rests. The engine keeps them as table state (../../engine/table.js); the rules are its own.
import { sp, spellsRest } from '../spells/spells.js'
import { view, apply, play } from './session.js'
import { state } from './state.js'
import { engine } from './engine.js'

export const maxHp = () => engine.value.byKey.hp?.value || 0
/** { current, max, temp } of the character, or of the pet `who` under its `max`. */
export const playHp = ({ who, max = maxHp() } = {}) => view.value?.hp({ who, max }) || { current: 0, max: 0, temp: 0 }
export const curHp = () => playHp().current
export const tempHp = () => playHp().temp
/** `mode` 'damage', 'heal' or 'temp': see the engine's hp action. */
export const changeHp = (mode, amount, { who, max = maxHp(), label, via, kinds } = {}) => apply({ type: 'hp', mode, amount, who, max, label, via, kinds })

/** { hp, max, bt, hardness, broken } of a carried shield: broken at or below its Broken Threshold. */
export function shieldHp(uid) {
  const { maxHp: max, bt, hardness } = view.value.shield(uid)
  const hp = Math.max(0, max - (state.gear.find((g) => g.uid === uid)?.shieldDamage || 0))
  return { hp, max, bt, hardness, broken: hp <= bt }
}
/** `mode` 'damage' or 'repair', by the exact HP change: see the engine's shieldHp action. */
export const changeShieldHp = (uid, mode, amount) => apply({ type: 'shieldHp', uid, mode, amount, max: view.value.shield(uid).maxHp })

export const RESTS = [
  { kind: 'refocus', label: 'Refocus', icon: 'self_improvement' },
  { kind: '8h', label: '8 h', icon: 'bedtime' },
  { kind: '24h', label: '24 h', icon: 'hotel' },
  { kind: 'extended', label: 'Extended', icon: 'night_shelter' },
]
/**
 * Take a rest, as one history entry. `pets`: [{ who, max, con }] for those with their own HP.
 * Returns { changes, pets, conditions }: what the rest changed, in words (the engine's rest action).
 */
export function doRest(kind, { pets = [] } = {}) {
  const used = JSON.stringify(sp.used)
  const slots = [...Object.keys(sp.used).filter((k) => sp.used[k]), ...(view.value?.casting || []).filter((c) => Object.keys(c.used).length)]
  const focus = view.value?.sheet.focus.used || 0
  const charges = (view.value?.itemSources || []).some((s) => (s.kind === 'wands' ? s.spells.some((w) => w.used) : s.used))
  const innate = view.value?.sheet.innate.filter((r) => r.used && (kind === 'extended' || r.per !== 'week')) || []
  const max = maxHp()
  const done = play(() => {
    spellsRest(kind)
    return { type: 'rest', kind, max, pets }
  }, { used })
  const refilled = kind === 'refocus'
    ? (focus ? ['1 focus point regained'] : [])
    : [...(slots.length ? ['spell slots refilled'] : []), ...(focus ? ['focus refilled'] : []), ...(charges ? ['charges refilled'] : []), ...(innate.length ? ['innate spells refilled'] : [])]
  return { changes: [...done.changes, ...refilled], pets: done.pets, conditions: done.conditions }
}
