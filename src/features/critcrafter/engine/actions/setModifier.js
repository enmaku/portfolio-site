// { type: 'setModifier', stat, amount, note?, label? }: the one custom modifier of a stat; 0 removes it. `name` words the history.
import { isStatKey } from '../statKeys.js'

export default function setModifier(character, { stat, amount, note, label, name = stat }) {
  if (!isStatKey(stat)) throw new Error(`"${stat}" is not a stat key`)
  // Whole numbers only: the saved format has no others.
  amount = Math.trunc(Number(amount)) || 0
  const modifiers = character.modifiers.filter((m) => m.stat !== stat)
  if (amount) modifiers.push({ stat, amount, ...(note ? { note } : {}), ...(label ? { label } : {}) })
  return { character: { ...character, modifiers }, label: amount ? `${name} modifier ${amount > 0 ? '+' : ''}${amount}` : `${name} modifier removed` }
}
