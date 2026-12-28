// { type: 'setGrip', uid, hands }: hold a two-hand weapon in one hand or two. One that is put away remembers it.
import { handle } from '../gear/loadout.js'

export default function setGrip(character, { uid, hands }, view) {
  const found = handle(character, view, uid)
  if (!found?.item.canRegrip || ![1, 2].includes(hands) || hands === found.item.grip) return { character }
  const { load, item, name } = found
  if (item.held) { load.set(uid, { held: hands }); load.fit(uid) }
  else load.table({ grips: { ...character.table.grips, [uid]: hands } })
  return load.done(`${name} in ${hands === 1 ? 'one hand' : 'two hands'}`)
}
