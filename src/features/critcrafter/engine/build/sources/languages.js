// Languages: the ancestry's own, its extra ones plus the Intelligence modifier, and more when Intelligence or a feat adds.
import { PHASE } from '../levels.js'
import { intelligence } from './skills.js'

export const extraLanguages = (build, level) => (level < 1 ? 0 : intelligence(build, level) + (build.at(level).data.system.build.languages.max || 0))

export default function languages(build) {
  const { level } = build
  if (level === 1) build.addSlot({ id: 'languages:start', kind: 'languages', phase: PHASE.languages, label: 'Languages' })
  else if (extraLanguages(build, level) > extraLanguages(build, level - 1)) build.addSlot({ id: `languages:int-${level}`, kind: 'languages', phase: PHASE.languages, label: 'New language' })
}
