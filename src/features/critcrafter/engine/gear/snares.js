// The DC of a snare as a Snarecrafter sets it (#1036): the higher of their class DC and the one the snare prints.
const DEDICATION = 'feat:snarecrafter-dedication'
/** The DC of the saving throw in the snare's text; an Escape DC is not one. */
const SAVE_DC = /DC (\d+) (?:basic )?(?:Fortitude|Reflex|Will)/

/** The DC to announce when the gear `g` is set, or null: not a snare, one with no saving throw, or no Snarecrafter. */
export function snareDc(g, inPlay, classDc) {
  if (g?.entry?.system.category !== 'snare' || !inPlay.some((e) => e.entry.id === DEDICATION)) return null
  const printed = SAVE_DC.exec(g.entry.description)
  return printed && Math.max(Number(printed[1]), classDc)
}
