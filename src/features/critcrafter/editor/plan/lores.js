// A typed Lore's name: "warfare" is "Warfare Lore". One that is known already is that one, whatever its capitals.
export function loreName(typed, known = []) {
  const text = typed.trim().replace(/\s+lore$/i, '')
  if (!text) return ''
  const name = `${text} Lore`
  return known.find((x) => x.toLowerCase() === name.toLowerCase()) || name
}
