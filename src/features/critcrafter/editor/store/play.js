// Play: hit points and rests. The engine keeps them as table state (../../engine/table.js); the rules are its own.
import { sp, spellsRest } from '../spells/spells.js'
import { view, apply, play } from './session.js'
import { engine } from './engine.js'

// The maximum is the screens' own: conditions change it, and they aren't the engine's yet (#732).
export const maxHp = () => engine.value.byKey.hp?.value || 0
/** { current, max, temp } of the character, or of the pet `who` under its `max`. */
export const playHp = ({ who, max = maxHp() } = {}) => view.value?.hp({ who, max }) || { current: 0, max: 0, temp: 0 }
export const curHp = () => playHp().current
export const tempHp = () => playHp().temp
/** `mode` 'damage', 'heal' or 'temp': see the engine's hp action. */
export const changeHp = (mode, amount, { who, max = maxHp(), label } = {}) => apply({ type: 'hp', mode, amount, who, max, label })

export const RESTS = [
  { kind: 'refocus', label: 'Refocus', icon: 'self_improvement' },
  { kind: '8h', label: '8 h', icon: 'bedtime' },
  { kind: '24h', label: '24 h', icon: 'hotel' },
  { kind: 'extended', label: 'Extended', icon: 'night_shelter' },
]
const NIGHTS = { '8h': 1, '24h': 2, extended: Infinity }
/** Whether this rest leaves the creature at full HP. */
export const fillsUp = (kind, { current, max }, con) => kind === 'extended' || current + (NIGHTS[kind] || 0) * Math.max(1, con) * engine.value.L >= max

/**
 * Take a rest, as one history entry. `alongside` changes what the engine doesn't hold yet (conditions) and returns the maxima after it:
 * { max, pets: { who: max } }. `pets`: [{ who, max, con }]. Returns { changes, pets }: what the rest changed, in words.
 */
export function doRest(kind, { pets = [], alongside }) {
  const used = JSON.stringify(sp.used)
  const slots = [...Object.keys(sp.used).filter((k) => k !== 'focus' && sp.used[k]), ...(view.value?.casting || []).filter((c) => Object.keys(c.used).length)]
  const focus = sp.used.focus || 0
  const max = maxHp()
  const done = play(() => {
    spellsRest(kind)
    const after = alongside()
    return { type: 'rest', kind, max, maxAfter: after.max, pets: pets.map((p) => ({ ...p, maxAfter: after.pets[p.who] })) }
  }, { used })
  const refilled = kind === 'refocus'
    ? (focus ? ['1 focus point regained'] : [])
    : [...(slots.length ? ['spell slots refilled'] : []), ...(focus ? ['focus refilled'] : [])]
  return { changes: [...done.changes, ...refilled], pets: done.pets }
}
