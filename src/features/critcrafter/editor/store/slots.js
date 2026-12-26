// The engine's plan slots as the screens know them: { id, level, kind, cat, label, value, text, status, problems, grantedBy, … }.
// `value` holds names, never ids: an entry's name, skill and language names, an option's name; boosts by group.
import { skillName } from '../../engine/index.js'
import { spellSteps } from './toy/spellSteps.js'
import { markOf } from './toy/importMarks.js'

const KIND = { boosts: 'boost', languages: 'langs', choice: 'sub', potency: 'sub', apex: 'sub' }
/** The screens' name for a variant rule's feat slots. */
export const VARIANT_CAT = { freeArchetype: 'free-archetype', ancestryParagon: 'ancestry-paragon' }
const categoryOf = (s) => VARIANT_CAT[s.variant] || (s.kind === 'feat' ? `${s.category || 'bonus'}-feat` : s.category || null)

export function slotViews(view) {
  const ids = new Set(view.plan.map((s) => s.id))
  const slots = view.plan.map((s) => {
    const kind = KIND[s.kind] || s.kind
    const mark = markOf(s)
    return {
      id: s.id, level: s.level, kind, cat: categoryOf(s), label: s.label, from: s.from || null,
      value: valueOf(s, kind), ref: s.value?.id || null, text: s.text, status: s.status === 'unresolved' ? 'unmet' : s.status, problems: s.leansOn ? [leaning(view.slot(s.leansOn))] : s.problems,
      grantedBy: s.owner || (s.orphan || ids.has(s.grantedBy) ? s.grantedBy : null), orphan: !!s.orphan, unresolved: s.status === 'unresolved', offBy: s.dormant ? s.variant : null, variant: s.variant || null,
      unsupported: s.status === 'unsupported' ? s.text : null, imported: !!mark, guessed: mark === 'guessed',
    }
  })
  return spellSteps(slots)
}

// A pick that is fine by itself, but only because of a flagged one.
const leaning = (on) => ({ ok: null, text: `Leans on ${on.text} (level ${on.level})`, why: 'that pick is flagged' })

function valueOf(s, kind) {
  if (kind === 'boost') return s.value || {}
  if (kind === 'langs') return (s.value || []).map((x) => x.name || x.custom)
  if (kind === 'skills') return (s.value || []).map(skillName)
  return s.text || null
}
