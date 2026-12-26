// A spell a heritage or feat lets the character cast (our own element, written into the entries by the hand-authored
// corrections; Foundry only tags the spell). `rank` left out is the spell's own, or half the level rounded up for a cantrip.
// `uses` left out is at will. `casting: 'class'` is a spell added to the class's casting instead of an innate one.
import { inject } from '../inject.js'
import { addFact, number } from '../fact.js'

export default {
  priority: () => 100,
  apply(ctx) {
    const { rule, injection } = ctx
    const spell = inject(rule.uuid, injection)
    if (!spell) return // the choice's own step asks for it
    addFact(ctx, {
      kind: 'innate', spell: spell.includes(':') ? spell : `spell:${spell}`,
      rank: rule.rank === undefined ? null : number(rule.rank, ctx),
      tradition: inject(rule.tradition, injection) ?? null,
      uses: rule.uses ?? null, per: rule.uses === undefined ? null : rule.per || 'day',
      casting: rule.casting || 'innate', pool: rule.pool || null,
    })
  },
}
