// { type: 'pet', pet, choice, value }: make one of a pet's choices, or clear it with null. `pet` is its key, `choice` a key of its
// `choices` (view.pets), `value` an option's id, or the text of its name.
import { chooseFor } from '../pets/index.js'

export default function pet(character, { pet: key, choice, value = null }, view) {
  const found = view.pets.find((p) => p.key === key)
  if (!found) throw new Error(`No pet "${key}"`)
  const done = chooseFor(view.build, found, choice, value, character.level)
  if (!done) return { character, label: '' }
  const at = character.pets.findIndex((p) => p.key === key)
  const pets = at < 0 ? [...character.pets, done.record] : character.pets.map((p, i) => (i === at ? done.record : p))
  return { character: { ...character, pets: JSON.parse(JSON.stringify(pets)) }, label: done.label }
}
