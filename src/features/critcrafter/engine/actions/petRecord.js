// { type: 'petRecord', key, record, label? }: put a pet's whole record, or remove it with null. For what has no choices of its own in
// the engine: an import, and the kinds of pet the engine has no rules for yet.
export default function petRecord(character, { key, record = null, label }) {
  const at = character.pets.findIndex((p) => p.key === key)
  const rest = character.pets.filter((p) => p.key !== key)
  const pets = !record ? rest : at < 0 ? [...rest, record] : character.pets.map((p, i) => (i === at ? record : p))
  return { character: { ...character, pets: JSON.parse(JSON.stringify(pets)) }, label: label || `${record?.name || key} ${record ? 'changed' : 'removed'}` }
}
