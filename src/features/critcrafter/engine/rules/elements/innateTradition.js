// Changes the tradition of the innate spells an ancestry's entries give (Wellspring Gnome, Makari Lizardfolk, Bone Magic).
// `trait` is the ancestry; `from` limits it to one tradition, `prerequisite` to feats that require that feat.
import { inject } from '../inject.js'
import { addFact } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const { rule, injection } = ctx
    const to = inject(rule.to, injection)
    if (to) addFact(ctx, { kind: 'innateTradition', trait: rule.trait, from_: rule.from || null, prerequisite: rule.prerequisite || null, to })
  },
}
