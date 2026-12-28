// Table state: what changes while playing a character, kept beside it and never in its document. It lives on the character in memory
// (`character.table`), so that play and edits share one undo history.
//   raised   uid of the raised shield, or null
//   grips    { uid: hands a weapon put away remembers }
//   use      { uid: { held?, worn?, in? } }: how an item differs in play from the saved loadout. Armor worn is build data, never here.
//   shields  { uid: damage to the shield }
//   hp       { damage, temp }: what was lost, so that the maximum can change under it
//   pets     { pet key: { damage, temp } }, for pets with their own HP
//   conditions { 'self' or pet key: [{ id, value?, detail? }] }, in the order applied (conditions/)
//   unburdened  Encumbered from Bulk was removed by hand
//   casting  { spellcasting source key: { slots: { rank: how many are spent }, charges: spent (staves, wands, the player's own),
//              extra: charges from expended spells (Staff Nexus), or { feat id: uses spent },
//              daily: { feat id: the spell chosen for the day } },
//              focus: { used: points spent }, innate: { used: { view.sheet.innate key: uses spent } } }
export const blankTable = () => ({ raised: null, grips: {}, use: {}, shields: {}, hp: { damage: 0, temp: 0 }, pets: {}, conditions: {}, unburdened: false, casting: {} })

/** Stored table state (`session.table`), or what an older one had of it. */
export const readTable = (stored) => ({ ...blankTable(), ...structuredClone(stored ?? {}) })

/** A pet's HP pool by its key; the character's own without one. */
export const poolOf = (table, who) => (who ? table.pets[who] : table.hp) || { damage: 0, temp: 0 }
export const withPool = (table, who, pool) => (who ? { ...table, pets: { ...table.pets, [who]: pool } } : { ...table, hp: pool })

/** { current, max, temp } of a pool under a maximum. */
export const hpUnder = ({ damage, temp }, max) => ({ current: Math.max(0, max - damage), max, temp })
