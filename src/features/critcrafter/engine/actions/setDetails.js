// { type: 'setDetails', name?, details? }: the name and descriptive texts. No number depends on them.
export default function setDetails(character, { name = character.name, details = character.details }) {
  const kept = Object.fromEntries(Object.entries(details).filter(([, v]) => v))
  return { character: { ...character, name: name.trim(), details: kept }, label: 'Character details' }
}
