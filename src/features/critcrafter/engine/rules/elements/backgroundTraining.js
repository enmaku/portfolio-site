// The skills and skill feat of a second background (Free Heart). Our own element, written by the hand-authored corrections:
// its boosts and its other rules are not gained.
import { inject, injection } from '../inject.js'
import { PHASE } from '../../build/levels.js'
import { valueOf } from '../../character.js'
import { loreId } from '../../text/labels.js'

export default {
  walk({ build, inst, rule }) {
    const background = build.book.get(inject(rule.uuid, injection(build, inst)))
    for (const it of Object.values(background?.system.items || {})) {
      const feat = build.book.get(it.uuid)
      if (!feat) continue
      const home = `granted:${inst.home}:${feat.id.split(':')[1]}`
      build.add(feat, { home, parent: inst, phase: PHASE.feats, selections: valueOf(build.character, home)?.selections })
    }
  },
  apply({ actor, inst, rule, injection: ctx }) {
    const trained = actor.book.get(inject(rule.uuid, ctx))?.system.trainedSkills
    for (const id of [...(trained?.value || []), ...(trained?.lore || []).map(loreId)]) actor.raise(`system.skills.${id}.rank`, 1, inst, true)
  },
}
