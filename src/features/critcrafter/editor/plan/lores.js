// A typed Lore's name: "clockwork" is "Clockwork Lore". One that is known already is that one, whatever its capitals.
export function loreName(typed, known = []) {
  const text = typed.trim().replace(/\s+lore$/i, '')
  if (!text) return ''
  const name = `${text[0].toUpperCase()}${text.slice(1)} Lore`
  return known.find((x) => x.toLowerCase() === name.toLowerCase()) || name
}
