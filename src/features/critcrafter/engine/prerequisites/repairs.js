// One-click repairs for a pick's unmet prerequisites (or for an entry not picked yet). An offered change has been tried out: it
// meets the prerequisite and breaks nothing else. Where the user has to choose, the repair opens the step instead.
import { SKILLS, skillName } from '../text/labels.js'
import { optionOf } from '../rulebook.js'
import { test } from '../rules/predicate.js'
import { standingAt } from './standing.js'
import { failing } from './check.js'
import { prerequisiteOf } from './parse.js'

const BAD = new Set(['unmet', 'unchecked', 'shaky'])
const MOST = 2 // changes offered for one prerequisite
const where = (s) => `${s.label} (L${s.level})`

/**
 * @param {import('../view.js').View} view
 * @param {(...actions) => import('../view.js').View} draft
 * @returns {{ text: string, label: string, actions?: object[], open?: string, danger?: boolean }[]} `text`: the prerequisite it is for;
 *   `actions`: what to apply; `open`: the slot to show instead
 */
export function repairsFor(view, draft, slotId, entryId) {
  const slot = view.slot(slotId)
  if (!slot) return []
  if (slot.orphan) return [{ text: slot.problems[0].text, label: 'Remove this choice', danger: true, actions: [{ type: 'remove', slots: [slotId] }] }]
  const id = entryId || slot.value?.id
  const entry = id && view.book.get(id)
  if (!entry?.system.prerequisites || !['feat', 'pick'].includes(slot.kind)) return []
  const { build } = view
  const standing = standingAt(build, slot.level, [slotId])
  const picked = slot.value?.id === id
  const pick = picked ? [] : [{ type: 'choose', slot: slotId, value: id }]
  const flagged = new Set(draft(...pick).plan.filter((s) => BAD.has(s.status)).map((s) => s.id))

  /** The plan after these actions, if the prerequisite then holds and nothing else has broken or gone. */
  const works = (text, actions) => {
    const after = draft(...pick, ...actions)
    if (after.slot(slotId)?.problems.some((p) => p.text === text && p.ok === false)) return false
    return after.plan.every((s) => flagged.has(s.id) || !BAD.has(s.status))
  }

  return entry.system.prerequisites.value.flatMap(({ value: text }) => {
    const { predicate } = prerequisiteOf(view.book, text)
    if (test(predicate, standing) !== false) return []
    const out = []
    let changes = 0
    const add = (repair) => { if (!out.some((r) => r.label === repair.label)) out.push({ text, ...repair }) }
    const offer = (label, actions) => { if (changes < MOST && works(text, actions)) { add({ label, actions }); changes++ } }
    const open = failing(predicate, standing)
    for (const part of open) {
      if (typeof part === 'string') swap(part, offer)
      else if (part.gte?.[0].startsWith('attribute:')) {
        const boosts = view.plan.filter((s) => s.kind === 'boosts' && s.level <= slot.level).at(-1)
        if (boosts) add({ label: `Edit level ${boosts.level} boosts`, open: boosts.id })
      } else {
        const skill = part.gte?.[0].match(/^skill:(.+):rank$/)?.[1]
        // "Trained in at least one skill" has no one skill to suggest.
        if (skill && skill !== 'lore' && open.length <= 5) raise(skill, part.gte[1], add, offer)
      }
    }
    return out
  })

  function swap(option, offer) {
    if (!picked) return
    const later = view.plan.find((s) => s.level > slot.level && s.kind === slot.kind && s.category === slot.category && s.value?.id && view.book.get(s.value.id) && optionOf(view.book.get(s.value.id)) === option)
    if (later) offer(`Swap with ${where(later)}`, [{ type: 'choose', slot: slotId, value: later.value }, { type: 'choose', slot: later.id, value: slot.value }])
  }

  function raise(skill, rank, add, offer) {
    const now = standing.number(`skill:${skill}:rank`)
    const trained = view.slot('skills:class')
    if (!now && rank === 1 && SKILLS[skill] && trained) add({ label: `Open ${where(trained)} to train ${skillName(skill)}`, open: trained.id })
    if (rank - now !== 1) return
    const increases = view.plan.filter((s) => s.kind === 'skill' && s.level <= slot.level && s.value !== skill && (view.build.bySlot.get(s.id).among?.includes(skill) ?? true))
    for (const s of [...increases.filter((x) => !x.value), ...increases.filter((x) => x.value)]) {
      offer(`Change ${where(s)}${s.value ? ` from ${skillName(s.value)}` : ''} to ${skillName(skill)}`, [{ type: 'choose', slot: s.id, value: skill }])
    }
  }
}
