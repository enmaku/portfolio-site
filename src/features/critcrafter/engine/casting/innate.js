// Innate spells as the sheet lists them, and what is left of their uses. They are cast with Charisma, trained and from 12th
// level expert, or with the character's own spellcasting proficiency where that is higher (Player Core pg. 298, "Innate Spells").
export const INNATE_ATTRIBUTE = 'cha'
export const innateRank = (actor) => Math.max(actor.level >= 12 ? 2 : 1, actor.data.system.proficiencies.spellcasting.rank)

/** Rows with `casting: 'class'` are no innate spells: they join the class's casting. */
export const isInnate = (row) => row.casting !== 'class'

/**
 * `rows` (numbers/facts.js) with { key, max }: the uses they are counted under and how many there are, null for at will.
 * Spells of one pool share their uses, and each entry that gives to the pool adds its own (the tengu's fans).
 */
export function withUses(rows) {
  const pools = {}
  for (const r of rows) if (r.pool && r.uses) (pools[r.pool] ??= {})[r.entry] = r.uses
  return rows.map((r) => ({
    ...r, key: r.pool ? `pool:${r.pool}` : `${r.entry}|${r.spell}`,
    max: r.uses === null ? null : r.pool ? Object.values(pools[r.pool]).reduce((a, b) => a + b, 0) : r.uses,
  }))
}
