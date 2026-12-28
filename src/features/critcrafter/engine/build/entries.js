// Bringing an entry into play: its roll options, the choices inside it and what it grants, in the order of its rule elements.
import { optionOf } from '../rulebook.js'
import { WALK } from '../rules/elements/index.js'
import { overlapSlot, grantedOverlapSlot } from './overlap.js'
import { languageSlot } from './sources/languages.js'

/**
 * @param {import('./build.js').Build} build
 * @param {object} entry a bundle entry
 * @param {{ home: string, selections?: object, preset?: object, parent?: object, phase?: number }} spec `home` is the slot id its own
 *   choices are kept under; `preset` answers some of them (a background that names Assurance's skill).
 */
export function addEntry(build, entry, { home, selections, preset, parent = null, phase, form }) {
  overlapSlot(build, entry, home, phase)
  const inst = { entry, home, parent, level: build.level, phase, preset, selections: selections || {}, selected: {}, labels: {}, ...(form ? { form } : {}) }
  build.entries.push(inst)
  // What a second weapon configuration has is had only while it is the one in use (see build/sources/dualForm.js).
  if (!form) build.gain(optionOf(entry), inst)
  build.changed()
  for (const rule of entry.system.rules || []) {
    const walk = WALK[rule.key]
    if (walk) walk({ build, inst, rule })
  }
  grantedOverlapSlot(build, inst)
  languageSlot(build, inst)
  return inst
}
