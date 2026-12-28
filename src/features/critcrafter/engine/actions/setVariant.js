// { type: 'setVariant', key, on, name? }: a variant rule of this character. `on` may be a value where a rule has one.
import { words } from '../text/labels.js'

export default function setVariant(character, { key, on, name = words(key) }) {
  const variants = { ...character.variants, [key]: on }
  if (on === false) delete variants[key]
  // Weightless coins means nothing without Bulk.
  if (key === 'noBulkTracking' && on) delete variants.weightlessCoins
  return { character: { ...character, variants }, label: `${name} ${on === false ? 'off' : on === true ? 'on' : on}` }
}
