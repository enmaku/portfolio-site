// Languages: the ancestry's own, its extra ones plus the Intelligence modifier, and more when Intelligence rises. An entry that
// teaches languages of the player's choice (Multilingual) asks for them in a step of its own, under it.
import { PHASE } from '../levels.js'
import { intelligence } from './skills.js'

export const extraLanguages = (build, level) => (level < 1 ? 0 : intelligence(build, level) + (build.at(level).data.system.build.languages.max || 0))

export default function languages(build) {
  const { level } = build
  if (level === 1) build.addSlot({ id: 'languages:start', kind: 'languages', phase: PHASE.languages, label: 'Languages' })
  else if (extraLanguages(build, level) > extraLanguages(build, level - 1)) build.addSlot({ id: `languages:int-${level}`, kind: 'languages', phase: PHASE.languages, label: 'New language' })
}

/** The step for the languages an entry lets the player choose. The entry is in its id: with another one the answer goes. */
export function languageSlot(build, inst) {
  const { entry, home, phase } = inst
  const count = entry.system.subfeatures?.languages?.slots
  if (count) build.addSlot({ id: `languages:${home}:${entry.id.split(':')[1]}`, kind: 'languages', phase, inst, count, grantedBy: home, from: entry.name, label: `${entry.name}: ${count > 1 ? 'languages' : 'language'}` })
}
