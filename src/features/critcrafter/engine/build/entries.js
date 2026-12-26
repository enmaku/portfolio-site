// Bringing an entry into play: its roll options, the choices inside it and what it grants, in the order of its rule elements.
import { WALK } from '../rules/elements/index.js'
import { languageSlot } from './sources/languages.js'

/**
 * @param {import('./build.js').Build} build
 * @param {object} entry a bundle entry
 * @param {{ home: string, selections?: object, preset?: object, parent?: object, phase?: number }} spec `home` is the slot id its own
 *   choices are kept under; `preset` answers some of them (a background that names Assurance's skill).
 */
export function addEntry(build, entry, { home, selections, preset, parent = null, phase }) {
  const inst = { entry, home, parent, level: build.level, phase, preset, selections: selections || {}, selected: {}, labels: {} }
  build.entries.push(inst)
  const slug = entry.id.split(':')[1]
  build.options.add(`${{ classFeature: 'feature', ancestryFeature: 'feature' }[entry.category] || entry.category}:${slug}`)
  build.changed()
  for (const rule of entry.system.rules || []) {
    const walk = WALK[rule.key]
    if (walk) walk({ build, inst, rule })
  }
  languageSlot(build, inst)
  return inst
}
