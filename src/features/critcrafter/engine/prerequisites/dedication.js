// The two rules of dedication feats that no entry lists among its prerequisites (Player Core, "Archetypes", pg. 215):
// "Once you take a dedication feat, you can't select a different dedication feat until you complete your dedication by taking
// two other feats from your current archetype", and "You can't select a multiclass archetype's dedication feat if you are
// already a member of that class".
import { prerequisiteOf } from './parse.js'

/** Feats whose text gives a dedication "even if" the current archetype is unfinished. */
const WAIVE = new Set(['feat:multitalented', 'feat:social-purview'])
const NEEDED = 2

const traitsOf = (e) => e.system.traits?.value || []
export const isDedication = (e) => e.category === 'feat' && traitsOf(e).includes('dedication')

/** A class feature a dedication gave (a school, a bloodline): "you don't gain any other abilities" from it, its focus spells among them. */
export function fromDedication(inst) {
  if (inst.entry.category !== 'classFeature') return false
  for (let p = inst.parent; p; p = p.parent) if (isDedication(p.entry)) return true
  return false
}

const families = new WeakMap()
/** The dedications (ids) a feat is from: itself, or those its prerequisites lead back to. */
function familyOf(book, entry, seen = new Set()) {
  if (isDedication(entry)) return [entry.id]
  if (!families.has(book)) families.set(book, new Map())
  const known = families.get(book)
  if (known.has(entry.id)) return known.get(entry.id)
  if (seen.has(entry.id)) return []
  seen.add(entry.id)
  const named = []
  const walk = (p) => {
    if (typeof p === 'string') { if (p.startsWith('feat:')) named.push(p) } else if (p) for (const x of p.or || p.and || []) walk(x)
  }
  for (const { value } of entry.system.prerequisites?.value || []) walk(prerequisiteOf(book, value).predicate)
  const found = [...new Set(named.flatMap((id) => {
    const from = book.get(id)
    return from && traitsOf(from).includes('archetype') ? familyOf(book, from, seen) : []
  }))]
  known.set(entry.id, found)
  return found
}

/** Is an entry had before the pick of this slot: an earlier level, or an earlier slot of the same one. */
function before(build, e, slot) {
  if (e.level !== slot.level) return e.level < slot.level
  const home = build.bySlot.get(e.home)
  return !home || home.phase < slot.phase || (home.phase === slot.phase && home.id < slot.id)
}

/** Whether the slot was opened by a feat that lets the rule be passed over. */
const waived = (build, slot) => build.entries.some((e) => WAIVE.has(e.entry.id) && (slot.id === `granted:${e.home}` || slot.id.startsWith(`granted:${e.home}:`)))

/** Checks in the shape of checkPrerequisites's, only those that fail. */
export function checkDedication(build, entry, slot) {
  if (!isDedication(entry)) return []
  const out = []
  const inPlay = build.inPlay(slot.level).filter((e) => e.home !== slot.id)
  if (traitsOf(entry).includes('multiclass')) {
    const own = inPlay.find((e) => e.entry.category === 'class' && entry.id === `feat:${e.entry.id.slice('class:'.length)}-dedication`)
    if (own) out.push({ code: 'own-class', ok: false, text: 'Not your own class', why: `you are already a ${own.entry.name}` })
  }
  if (waived(build, slot)) return out
  const others = inPlay.filter((e) => e.entry.id !== entry.id && isDedication(e.entry) && before(build, e, slot))
  for (const other of others) {
    const taken = new Set(inPlay.filter((e) => e.entry.category === 'feat' && e.entry.id !== other.entry.id && familyOf(build.book, e.entry).includes(other.entry.id)).map((e) => e.entry.id)).size
    if (taken < NEEDED) out.push({ code: `dedication-unfinished:${other.entry.id}`, ok: false, text: `Finish ${other.entry.name} first`, why: `${taken} of ${NEEDED} other feats from that archetype by level ${slot.level}` })
  }
  return out
}
