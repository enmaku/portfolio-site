// Dual-Form Weapon (Guns & Gears (Remastered) pg. 26): "Select a new set of weapon modifications for this new configuration." One pick
// for each modification the innovator has, from the list that gives it, judged by the second weapon. The entries picked carry `form`:
// they are in force only while the weapon is in that configuration (gear/innovation.js).
import { choiceId } from '../../character.js'
import { Options } from '../../rules/predicate.js'
import { DUAL_FORM, secondFormOptions } from '../../gear/innovation.js'
import { PHASE } from '../levels.js'

// What gives a modification, and the flag of its choice.
const SETS = [
  ['classFeature:weapon-innovation', 'initialModification', 'Initial modification'],
  ['feat:manifold-modifications', 'modification', 'Manifold modification'],
  ['classFeature:breakthrough-innovation', 'breakthroughModification', 'Breakthrough modification'],
  ['classFeature:revolutionary-innovation', 'revolutionaryModification', 'Revolutionary modification'],
]

export default function dualForm(build) {
  const dual = build.entries.find((e) => e.entry.id === DUAL_FORM)
  const weapon = dual && build.book.get(dual.selected.secondConfiguration)
  if (!weapon) return
  const options = () => new Options(secondFormOptions(build.options.set, build.gained, build.book, weapon), (t) => build.number(t), build.options.known)
  for (const [id, flag, label] of SETS) {
    const trigger = build.entries.find((e) => e.entry.id === id)
    const key = `second:${flag}`
    if (!trigger || dual.selected[key] !== undefined) continue
    dual.selected[key] = null
    const rule = trigger.entry.system.rules.find((r) => r.key === 'ChoiceSet' && r.flag === flag)
    const list = rule.choices.map((c) => ({ value: c.value, predicate: c.predicate, entry: build.book.get(c.value) }))
      .filter((o) => o.entry?.system.traits?.otherTags?.includes('weapon-innovation-modification'))
      .map((o) => ({ ...o, label: o.entry.name }))
    const slot = choiceId(dual.home, key)
    const value = dual.selections[key]
    build.addSlot({
      id: slot, level: build.level, inst: dual, flag: key, kind: 'choice', phase: PHASE.feats, grantedBy: dual.home, from: dual.entry.name,
      label: `Second form: ${label.toLowerCase()}`, options: () => [...new Map(list.map((o) => [o.value, o])).values()],
      // Another of the set's picks can't be taken again.
      formOptions: () => { const have = options(); return value ? have.without(`feature:${value.split(':')[1]}`) : have },
    })
    const entry = list.find((o) => o.value === value)?.entry
    if (!entry) continue
    dual.selected[key] = value
    dual.labels[key] = entry.name
    // Its own choices (a trait, a die) are about the second weapon.
    const first = build.options
    build.options = options()
    build.options.add(`feature:${entry.id.split(':')[1]}`)
    build.gained.push({ option: `feature:${entry.id.split(':')[1]}`, inst: { form: 2, level: build.level, entry } })
    const inst = build.add(entry, { home: `granted:${dual.home}:${entry.id.split(':')[1]}`, parent: dual, phase: PHASE.feats, form: 2 })
    inst.formOptions = options
    build.options = first
  }
}
