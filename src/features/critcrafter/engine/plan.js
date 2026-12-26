// The plan: every slot with its answer and its status, in the order the choices are made.
import { KINDS } from './build/kinds/index.js'
import { answerOf } from './character.js'
import { isInside } from './homes.js'
import { omit } from './omit.js'
import { leansOn } from './prerequisites/check.js'

/**
 * status: 'todo' nothing (or not enough) chosen · 'ok' · 'unmet' something is against the rules · 'unchecked' a prerequisite the
 * engine can't check · 'shaky' fine by itself, but its prerequisite is a flagged pick (`leansOn`) · 'acked' the user accepted either · 'dormant' its variant rule is off · 'orphan-empty' · 'unsupported'
 * @typedef {{ id: string, level: number, kind: string, category?: string, label: string, value: any, text: string, status: string,
 *   owner: string|null, problems: { ok: false|null, text: string, why: string }[], grantedBy?: string, variant?: string, dormant?: boolean, orphan?: boolean, leansOn?: string, imported?: any }} PlanSlot
 */
export function planOf(build) {
  const { character } = build
  const out = build.slots.map((slot) => view(build, slot))
  // A filled feat slot nothing grants any more stays, flagged, until the user removes it.
  for (const [id, stored] of Object.entries(character.slots)) {
    if (!isOrphan(build, id, stored)) continue
    if (isAsleep(build, id)) {
      out.splice(out.findIndex((s) => s.id === stored.grantedBy) + 1 || out.length, 0, {
        id, level: stored.level, kind: stored.kind, category: stored.category || null, label: stored.label || 'Feat', grantedBy: stored.grantedBy, imported: stored.imported,
        value: stored.value, text: KINDS.feat.text({ build, value: stored.value }), dormant: true, problems: [], status: 'dormant',
      })
      continue
    }
    const at = out.findIndex((s) => s.level > stored.level)
    const by = stored.grantedBy
    const problem = { ok: false, text: 'Slot no longer granted', why: by ? `what granted it (${KINDS.pick.text({ build, value: answerOf(character, by) }) || by}) doesn't give it now` : "the character's class or level plan doesn't have it now", remove: true }
    out.splice(at < 0 ? out.length : at, 0, {
      id, level: stored.level, kind: stored.kind, category: stored.category || null, label: stored.label || 'Feat', grantedBy: by, imported: stored.imported,
      value: stored.value, text: KINDS.feat.text({ build, value: stored.value }), orphan: true, problems: [problem], status: stored.acknowledged === keyOf([problem]) ? 'acked' : 'unmet',
    })
  }
  chain(build, out)
  return out
}

const FLAGGED = new Set(['unmet', 'unchecked', 'shaky'])
/** Picks whose prerequisites hold only through a flagged pick, or through one that leans on another in turn. */
function chain(build, plan) {
  const homes = new Set(build.entries.map((e) => e.home))
  const picks = plan.filter((s) => s.value?.id && s.status === 'ok' && build.book.get(s.value.id)?.system.prerequisites?.value?.length)
  for (let changed = true; changed;) {
    changed = false
    const flagged = plan.filter((s) => FLAGGED.has(s.status) && s.value?.id && homes.has(s.id))
    for (const s of picks) {
      const others = s.status === 'ok' ? flagged.filter((f) => f.level <= s.level).map((f) => f.id) : []
      const entry = build.book.get(s.value.id)
      if (!others.length || !leansOn(build, entry, s, others)) continue
      s.leansOn = others.find((id) => leansOn(build, entry, s, [id])) || others[0]
      s.status = 'shaky'
      changed = true
    }
  }
}

/** Whether a slot belongs to a pick whose variant rule is off: what that pick grants waits with it. */
export const isAsleep = (build, id) => build.slots.some((s) => s.dormant && isInside(id, s.id))
export const isOrphan = (build, id, stored) => stored.kind === 'feat' && !!stored.value && !build.bySlot.has(id)
export const keyOf = (problems) => problems.map((p) => `${p.text}: ${p.why}`).join('|')

/** The slot a step belongs under: the one whose pick carries it, also through what that pick grants. */
function ownerOf(build, slot) {
  for (let inst = slot.inst; inst; inst = inst.parent) if (build.bySlot.has(inst.home)) return inst.home
  return null
}

function view(build, slot) {
  const value = answerOf(build.character, slot.id)
  const stored = build.character.slots[slot.id]
  const kind = KINDS[slot.kind]
  const ctx = { build, slot, value }
  const out = { ...omit(slot, 'options', 'inst', 'phase'), owner: ownerOf(build, slot), value, text: kind.text(ctx), problems: [], imported: stored?.imported, status: 'ok' }
  if (value?.unsupported) out.status = 'unsupported'
  else if (slot.dormant) out.status = 'dormant'
  else if (!kind.filled(ctx)) out.status = 'todo'
  if (out.status !== 'ok' && out.status !== 'todo') return out
  out.problems = value === undefined ? [] : kind.problems?.(ctx) || []
  if (!out.problems.length) return out
  if (stored?.acknowledged && stored.acknowledged === keyOf(out.problems)) out.status = out.status === 'todo' ? 'todo' : 'acked'
  else out.status = out.problems.some((p) => p.ok === false) ? 'unmet' : out.status === 'todo' ? 'todo' : 'unchecked'
  return out
}
