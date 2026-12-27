// Attribute boosts: { [group key]: [attributes], alternateAncestryBoosts? }. Groups: build/boostGroups.js.
import { ATTRIBUTES, ATTRIBUTE_LABEL } from '../../text/labels.js'
import { boostGroups, taken } from '../boostGroups.js'

const groupsOf = ({ build, slot, value }) => boostGroups(build, slot, value || {}).map((g, _, all) => ({ ...g, taken: taken(g, value || {}, all) }))

export default {
  store(value) {
    const out = {}
    for (const [k, v] of Object.entries(value || {})) {
      if (k === 'alternateAncestryBoosts') { if (v) out[k] = true } else if (Array.isArray(v) && v.length) out[k] = v.filter((a) => ATTRIBUTES.includes(a))
    }
    return Object.keys(out).length ? out : undefined
  },
  text(ctx) {
    const all = groupsOf(ctx).flatMap((g) => [...g.fixed, ...g.taken])
    return ATTRIBUTES.map((a) => [a, all.filter((x) => x === a).length]).filter(([, n]) => n).map(([a, n]) => ATTRIBUTE_LABEL[a] + (n > 1 ? ` ×${n}` : '')).join(', ')
  },
  filled: (ctx) => groupsOf(ctx).every((g) => g.taken.length === g.count && (g.kept || !g.missing)),
  choice(ctx) {
    const attributes = ctx.build.at(ctx.slot.level).attributes
    return { groups: groupsOf(ctx), attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, attributes[a].modifier])) }
  },
}
