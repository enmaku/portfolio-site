// The export lists every language known, without saying which step gave it: the free ones fill the steps in order.
import { countOf, knownLanguages } from '../build/kinds/languages.js'

export function readLanguages(reading) {
  let wanted = (reading.build.languages || []).filter((name) => name && name !== 'None selected')
  const steps = reading.view.build.slots.filter((s) => s.kind === 'languages' && !s.dormant && s.level <= reading.c.level)
  for (const { id } of steps) {
    const view = reading.view
    const slot = view.build.bySlot.get(id)
    const has = new Set(knownLanguages(view.build, slot.level, slot).map((l) => l.name.toLowerCase()))
    wanted = wanted.filter((name) => !has.has(name.toLowerCase()))
    const value = wanted.splice(0, Math.max(0, countOf(view.build, slot)))
    if (!value.length) continue
    reading.choose(id, value, view)
    // Which level a language came at isn't recorded.
    if (steps.length > 1) reading.marks[id] = 'guessed'
  }
}
