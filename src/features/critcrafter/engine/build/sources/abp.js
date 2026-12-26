// Automatic Bonus Progression's choices: the skills that get skill potency, and the attribute apex (GM Core p. 83). With the
// rule off there are no slots; what was chosen is kept and comes back with it.
import { PHASE } from '../levels.js'
import { valueOf } from '../../character.js'
import { APEX_SLOT, SKILL_POTENCY } from '../../abp.js'

const FROM = 'Automatic bonus progression'

export default function abp(build) {
  if (!build.character.variants.abp) return
  for (const { id, level, to } of SKILL_POTENCY) {
    if (level === build.level) build.addSlot({ id, kind: 'potency', phase: PHASE.variants, label: `Skill potency +${to}`, from: FROM, to })
  }
  if (build.level !== 17) return
  build.addSlot({ id: APEX_SLOT, kind: 'apex', phase: PHASE.boosts, label: 'Attribute apex', from: FROM })
  // The attribute counts from here on, like a boost.
  if (valueOf(build.character, APEX_SLOT)) build.changed()
}
