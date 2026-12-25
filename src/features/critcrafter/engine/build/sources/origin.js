// Ancestry, heritage, background and class, and the class's features level by level.
import { PHASE } from '../levels.js'
import { refOf } from '../../character.js'

const ORIGINS = [['ancestry', 'Ancestry'], ['heritage', 'Heritage'], ['background', 'Background'], ['class', 'Class']]
const picked = (build, id) => { const ref = refOf(build.character, id); return { ref, entry: ref && build.book.get(ref.id) } }

export default function origin(build) {
  const phase = PHASE.origin
  if (build.level === 1) {
    const chosen = ORIGINS.map(([id, label]) => ({ id, label, ...picked(build, id) }))
    // An entry's rules may ask about any of the four, whatever their order.
    for (const { id, entry } of chosen) if (entry) build.options.add(`${id}:${entry.id.split(':')[1]}`)
    for (const { id, label, ref, entry } of chosen) {
      build.addSlot({ id, kind: 'pick', category: id, phase, label })
      if (entry) build.add(entry, { home: id, selections: ref.selections, phase })
      if (entry && id === 'class') features(build, entry, phase)
      else if (entry) items(build, entry, id, phase)
    }
  } else {
    const { entry } = picked(build, 'class')
    if (entry) features(build, entry, phase)
  }
}

/** What an ancestry or background hands out with itself (an ancestry feature, a feat). */
function items(build, entry, home, phase) {
  const parent = build.entries.findLast((e) => e.entry === entry)
  for (const it of Object.values(entry.system.items || {})) {
    const given = build.book.get(it.uuid)
    if (!given) { build.unmodelled.push({ entry, key: `item ${it.uuid || it.name}` }); continue }
    const at = `granted:${home}:${given.id.split(':')[1]}`
    build.add(given, { home: at, parent, selections: refOf(build.character, at)?.selections, phase: given.category === 'feat' ? PHASE.feats : phase })
  }
}

/** Class features of this level, in the class's own order. */
function features(build, cls, phase) {
  const parent = build.entries.find((e) => e.entry === cls)
  const list = Object.values(cls.system.items || {}).filter((it) => it.level === build.level).sort((a, b) => a.name.localeCompare(b.name))
  for (const it of list) {
    const entry = build.book.get(it.uuid)
    if (!entry) { build.unmodelled.push({ entry: cls, key: `item ${it.uuid || it.name}` }); continue }
    const home = `class:${entry.id.split(':')[1]}`
    build.add(entry, { home, parent, selections: refOf(build.character, home)?.selections, phase })
  }
}
