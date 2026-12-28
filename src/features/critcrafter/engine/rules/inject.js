// "{item|flags.system.rulesSelections.skill}" and "{actor|system.details.class.trait}" inside rule elements.
import { getPath } from './paths.js'

const GRANTER = 'parent:granter:slug:'
const REF = /\{(item|actor|choice)\|([^}]+)\}/g

function answer(root, path, { inst, actor, choice }) {
  if (root === 'choice') return choice?.[path]
  if (root === 'actor') return getPath(actor, path)
  if (path.startsWith('flags.system.rulesSelections.')) return getPath(inst.selected, path.slice('flags.system.rulesSelections.'.length))
  if (path.startsWith('flags.system.rulesSelectionLabels.')) return inst.labels?.[path.split('.').pop()]
  if (path.startsWith('flags.system.itemGrants.')) return getPath(inst.itemGrants, path.slice('flags.system.itemGrants.'.length))
  if (path === 'name') return inst.entry.name
  if (inst.uid && (path === 'id' || path === '_id')) return inst.uid // an item's own Strike
  if (path === 'id' || path === '_id' || path === 'slug') return inst.entry.id.split(':')[1]
  return getPath(inst.entry, path)
}

/** The value with its references filled in, or undefined while one of them has no answer yet (an open choice). */
export function inject(value, ctx) {
  if (typeof value === 'string') {
    if (!value.includes('{')) return value
    let open = false
    const whole = value.match(/^\{(item|actor|choice)\|([^}]+)\}$/)
    if (whole) return answer(whole[1], whole[2], ctx) ?? undefined
    const text = value.replace(REF, (_, root, path) => {
      const v = answer(root, path, ctx)
      if (v === undefined || v === null) open = true
      return String(v)
    })
    return open ? undefined : text
  }
  if (Array.isArray(value)) {
    const list = value.map((x) => inject(x, ctx))
    return list.includes(undefined) ? undefined : list
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) { out[k] = inject(v, ctx); if (out[k] === undefined) return undefined }
    return out
  }
  return value
}

/** A predicate about unanswered things isn't a failure: a statement whose reference is empty just never matches. */
export function injectPredicate(predicate, ctx) {
  if (!predicate) return predicate
  const one = (s) => {
    const text = inject(s, ctx) ?? 'unanswered'
    // Which entry gave this one is known here and nowhere else: an empty "and" holds, an empty "or" doesn't.
    const granter = ctx.inst && typeof text === 'string' && text.startsWith(GRANTER) ? text.slice(GRANTER.length) : null
    if (granter === null) return text
    return ctx.inst.parent?.entry.id.split(':')[1] === granter ? { and: [] } : { or: [] }
  }
  const fill = (s) => (typeof s === 'string' ? one(s) : typeof s === 'number' ? s : Array.isArray(s) ? s.map(fill) : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, fill(v)])))
  return fill([predicate].flat())
}

/** What "{item|…}" and "{actor|…}" refer to for an entry while the build is walked. */
export const injection = (build, inst, choice) => ({ inst, choice, actor: build.at(build.level).data })
