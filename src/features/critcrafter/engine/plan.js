// The plan: every slot with its answer and its status, in the order the choices are made.
import { KINDS } from './build/kinds/index.js'
import { answerOf, splitChoice } from './character.js'
import { isInside } from './homes.js'
import { omit } from './omit.js'
import { leansOn } from './prerequisites/check.js'
import { words } from './text/labels.js'

/**
 * status: 'todo' nothing (or not enough) chosen · 'ok' · 'unmet' something is against the rules · 'unchecked' a prerequisite the
 * engine can't check · 'shaky' fine by itself, but its prerequisite is a flagged pick (`leansOn`) · 'acked' the user accepted either ·
 * 'unresolved' the rules bundle doesn't have the entry · 'dormant' its variant rule is off · 'orphan-empty' · 'unsupported'
 * @typedef {{ id: string, level: number, kind: string, category?: string, label: string, value: any, text: string, status: string,
 *   owner: string|null, problems: { code: string, ok: false|null, text: string, why: string }[], grantedBy?: string, variant?: string, dormant?: boolean, orphan?: boolean, leansOn?: string, imported?: any }} PlanSlot
 */
export function planOf(build) {
  const { character } = build
  const out = build.slots.map((slot) => view(build, slot))
  // A filled feat slot nothing grants any more stays, flagged, until the user removes it.
  for (const [id, stored] of Object.entries(character.slots)) {
    if (!isOrphan(build, id, stored)) continue
    if (isAsleep(build, id)) {
      out.splice(out.findIndex((s) => s.id === stored.grantedBy) + 1 || out.length, 0, {
        id, level: stored.level, kind: stored.kind, category: stored.category || null, label: orphanLabel(build, id, stored), grantedBy: stored.grantedBy, imported: stored.imported,
        value: stored.value, text: KINDS.feat.text({ build, value: stored.value }), dormant: true, problems: [], status: 'dormant',
      })
      continue
    }
    const at = out.findIndex((s) => s.level > stored.level)
    const by = stored.grantedBy
    const problem = { code: 'no-longer-granted', ok: false, text: 'Slot no longer granted', why: by ? `what granted it (${granterName(build, character, by)}) doesn't give it now` : "the character's class or level plan doesn't have it now", remove: true }
    out.splice(at < 0 ? out.length : at, 0, {
      id, level: stored.level, kind: stored.kind, category: stored.category || null, label: orphanLabel(build, id, stored), grantedBy: by, imported: stored.imported,
      value: stored.value, text: KINDS.feat.text({ build, value: stored.value }), orphan: true, problems: [problem], status: accepted(build.character, id, [problem]) ? 'acked' : 'unmet',
    })
  }
  for (const [id, stored] of Object.entries(character.slots)) {
    if (!isExtra(build, id, stored)) continue
    const { name, unsupported: { category } } = stored.value
    const at = out.findIndex((s) => s.level > stored.level)
    out.splice(at < 0 ? out.length : at, 0, {
      id, level: stored.level, kind: 'feat', category: stored.category || null, label: category || 'Entry', imported: stored.imported,
      value: stored.value, text: name, extra: true, problems: [], status: 'unsupported',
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
export const isOrphan = (build, id, stored) => stored.kind === 'feat' && !!stored.value && !stored.value.unsupported && !build.bySlot.has(id)
/** An Unsupported entry an import brought that no slot of the plan holds (a second class, an awarded feat). It stays until it is deleted. */
export const isExtra = (build, id, stored) => !!stored.value?.unsupported && !build.bySlot.has(id)
/** The name of the slot an orphaned pick sat in: a daily slot keeps its own (the character's level is below it, not its class). */
function orphanLabel(build, id, stored) {
  const daily = id.startsWith('daily:') && build.book.featSlots.find((r) => r.daily && id === `daily:${r.from.split(':')[1]}`)
  return daily ? daily.label || 'Daily feat' : stored.category ? `${words(stored.category)} feat` : 'Feat'
}
/** Problems by code, as a slot's record keeps the accepted ones. Those of a choice inside an entry are kept with the entry, by its flag. */
export const codesOf = (id, problems) => { const inner = splitChoice(id); return problems.map((p) => (inner ? `#${inner.flag}:` : '') + p.code) }
function accepted(character, id, problems) {
  const kept = character.slots[splitChoice(id)?.home || id]?.acknowledged || []
  return codesOf(id, problems).every((code) => kept.includes(code))
}

/** The slot a step belongs under: the one whose pick carries it, also through what that pick grants. */
function ownerOf(build, slot) {
  for (let inst = slot.inst; inst; inst = inst.parent) if (build.bySlot.has(inst.home)) return inst.home
  return null
}

const GRANTERS = ['classFeature', 'feat', 'action', 'ancestryFeature', 'heritage', 'ancestry', 'background']
/** What granted a slot, named in words: its pick's answer, its slot's label, or the entry its id names. */
function granterName(build, character, id) {
  const picked = KINDS.pick.text({ build, value: answerOf(character, id) })
  if (picked) return picked
  const slot = build.bySlot.get(id)
  if (slot?.label) return slot.label
  const slug = id.split(':').pop()
  return GRANTERS.map((category) => build.book.get(`${category}:${slug}`)).find(Boolean)?.name || words(slug)
}

function view(build, slot) {
  const value = answerOf(build.character, slot.id)
  const stored = build.character.slots[slot.id]
  const kind = KINDS[slot.kind]
  const ctx = { build, slot, value }
  const out = { ...omit(slot, 'options', 'inst', 'phase', 'caster'), owner: ownerOf(build, slot), value, text: kind.text(ctx), problems: [], imported: stored?.imported, status: 'ok' }
  if (value?.unsupported) out.status = 'unsupported'
  else if (slot.dormant) out.status = 'dormant'
  else if (!kind.filled(ctx)) out.status = 'todo'
  if (out.status !== 'ok' && out.status !== 'todo') return out
  out.problems = value === undefined ? [] : kind.problems?.(ctx) || []
  if (!out.problems.length) return out
  if (out.problems.some((p) => p.code === 'unresolved')) out.status = 'unresolved'
  else if (accepted(build.character, slot.id, out.problems)) out.status = out.status === 'todo' ? 'todo' : 'acked'
  else out.status = out.problems.some((p) => p.ok === false) ? 'unmet' : out.status === 'todo' ? 'todo' : 'unchecked'
  return out
}
