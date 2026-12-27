// What an apparition gives its animist (table:apparitions): its two apparition skills while attuned, and, for the day's
// primary apparition, its vessel spell. Foundry gives the vessel spell (as a focus spell) to every apparition and the skills
// in text only; the rules give the vessel spell to the primary apparition alone (Animist, "Apparition Attunement"), which the
// attunement source keeps under flags.system.apparition.primary. Apparition skills are trained, expert at 8th level and
// master at 16th (Animist Apparitions, "Apparition Skills"). An apparition a dedication bonded gives the same ranks and no
// vessel spell: "you don't gain any other abilities".
import { addFact } from '../fact.js'
import { getPath, setPath } from '../paths.js'
import { fromDedication } from '../../prerequisites/dedication.js'

const TABLE = 'table:apparitions'

export default {
  // Skill ranks first, as ActiveEffectLike: the numbers read them, and each level's increases come after.
  priority: () => 50,
  apply({ actor, inst, rule }) {
    const table = actor.book.get(rule.table || TABLE)
    const row = table?.apparitions?.find((a) => a.from === inst.entry.id)
    if (!row) return
    const bonded = fromDedication(inst)
    const rank = (table.ranks || []).filter((s) => actor.level >= s.level).at(-1)?.rank || 1
    for (const id of row.skills || []) {
      const path = `system.skills.${id}.rank`
      const had = getPath(actor.data, path) || 0
      if (had >= rank) continue
      setPath(actor.data, path, rank)
      actor.noteRank(path, rank, had, { inst, fixed: true })
    }
    // The archetype's bonded apparition grants no focus spell ("you don't gain any other abilities").
    const primary = actor.data.flags?.system?.apparition?.primary
    if (row.vessel && !bonded && primary === inst.entry.id) addFact({ actor, inst, rule }, { kind: 'focus', as: 'animist', spell: row.vessel })
  },
}
