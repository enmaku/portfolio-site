// Followers, swarms and hordes come from archetypes outside the content boundary (Captain, Swarmkeeper, Necrologist): the
// bundle has no entry for their feats, which arrive by import as Unsupported entries. The pets still have rules here, so
// they are read from the plan by the feat's name.
import { isAsleep, isOrphan } from '../plan.js'

const slug = (name) => name.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The feats in the plan that the bundle has no entry for, in level order: [{ slug, name, level, entry: { id, name }, home }]. */
export function outsideFeats(build) {
  return Object.entries(build.character.slots)
    .flatMap(([home, stored]) => {
      const v = stored.value
      if (!v?.name || (v.id && build.book.get(v.id)) || (v.unsupported && v.unsupported.kind !== 'feat')) return []
      if (isAsleep(build, home) || isOrphan(build, home, stored)) return []
      const s = v.id ? v.id.slice(v.id.indexOf(':') + 1) : slug(v.name)
      return [{ slug: s, name: v.name, level: stored.level, entry: { id: `feat:${s}`, name: v.name }, home }]
    })
    .sort((a, b) => a.level - b.level || a.home.localeCompare(b.home))
}

/** The slugs of those held at this level. */
export const heldFeats = (build, level) => new Set(outsideFeats(build).filter((f) => f.level <= level).map((f) => f.slug))
