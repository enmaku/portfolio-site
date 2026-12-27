// Table state shared by spellcasting sources: the count a player sets, and writing one caster's record.

/** A whole count of uses from 0 to max. */
export const within = (used, max) => Math.max(0, Math.min(Math.trunc(used) || 0, max))

/** The character with one caster's table state changed; `change` gets what it had and returns its new value, or null to remove it. */
export function changeCasting(character, key, change) {
  const casting = { ...character.table.casting }
  const value = change(casting[key])
  if (value == null) delete casting[key]
  else casting[key] = value
  return { ...character, table: { ...character.table, casting } }
}
