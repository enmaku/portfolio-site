import { PHASE } from './levels.js'
import { refOf } from '../character.js'

/** What an ancestry or background hands out with itself (an ancestry feature, a feat). */
export function handOut(build, entry, home, phase) {
  const parent = build.entries.findLast((e) => e.entry === entry)
  for (const it of Object.values(entry.system.items || {})) {
    const given = build.book.get(it.uuid)
    if (!given) { build.unmodelled.push({ entry, key: `item ${it.uuid || it.name}` }); continue }
    const at = `granted:${home}:${given.id.split(':')[1]}`
    build.add(given, { home: at, parent, selections: refOf(build.character, at)?.selections, phase: given.category === 'feat' ? PHASE.feats : phase })
  }
}
