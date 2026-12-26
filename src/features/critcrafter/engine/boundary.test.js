// Every entry of the published rules that carries a numeric rule element, put on a character one at a time: none may break the
// sheet, and what the engine can't apply is reported by entry id.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, having, HUMAN_FIGHTER } from './testing.js'
import { NUMERIC_KEYS } from './rules/elements/numeric.js'

test('every entry’s numeric rule elements apply or are reported', async () => {
  const s = give(choose(await open(), HUMAN_FIGHTER), { d: 'equipment:dagger', a: 'equipment:leather-armor' })
  const unhandled = []
  for (const list of ['feat', 'classFeature', 'ancestryFeature', 'heritage', 'background', 'ancestry', 'class', 'equipment', 'familiarAbility', 'action', 'condition']) {
    for (const entry of s.view.book.list(list)) {
      if (!entry.system.rules?.some((r) => NUMERIC_KEYS.includes(r.key))) continue
      const { sheet } = having(s, [entry.id]).view
      for (const x of sheet.unmodelled) if (x.id === entry.id && NUMERIC_KEYS.includes(x.key.split(' ')[0])) unhandled.push(`${x.id} ${x.key}`)
      for (const stat of Object.values(sheet.stats)) assert.ok(Number.isFinite(stat.value), `${entry.id}: ${stat.key}`)
    }
  }
  assert.deepEqual(unhandled, [
    'feat:intensify-investiture AdjustModifier', // names no modifier to change
    'classFeature:powerful-alchemy AdjustModifier', // an alchemical item's DC, which the sheet doesn't list
    'equipment:crown-of-witchcraft FlatModifier', // the wearer's patron skill, unknown to a fighter
    'equipment:crown-of-witchcraft-greater FlatModifier',
  ])
})
