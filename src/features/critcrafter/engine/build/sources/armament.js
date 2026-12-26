// The champion's blessed armament, chosen with each day's preparations (Player Core 2): which weapon or handwraps, and which rune.
// Daily picks, so their slots are there at the character's level only.
import { PHASE } from '../levels.js'
import { valueOf } from '../../character.js'
import { ARMAMENT_ITEM, ARMAMENT_RUNE, armamentRunes, canBeArmament } from '../../gear/blessings.js'
import { runeName, usageProblem } from '../../gear/runes.js'
import { shownName } from '../../gear/inventory.js'

export default function armament(build) {
  if (build.level !== build.character.level) return
  const inst = build.entries.find((e) => e.entry.id === 'classFeature:blessed-armament')
  if (!inst) return
  const level = build.level
  const slot = (id, flag, label, options) => build.addSlot({ id, kind: 'choice', phase: PHASE.feats, label, daily: 1, inst, flag, from: inst.entry.name, options })
  slot(ARMAMENT_ITEM, 'armamentItem', 'Blessed armament: weapon', () => build.gear.filter(canBeArmament).map((g) => ({ id: g.uid, value: g.uid, label: shownName(g) })))
  slot(ARMAMENT_RUNE, 'armamentRune', 'Blessed armament: rune', () => {
    const item = build.gear.find((g) => g.uid === valueOf(build.character, ARMAMENT_ITEM))
    const has = new Set(build.inPlay(level).map((e) => e.entry.id))
    return armamentRunes(has, build.at(level).traits).flatMap((id) => {
      const rune = build.book.get(id)
      return rune ? [{ id, value: id, label: runeName(rune), why: item?.entry ? usageProblem(item.entry, rune) : '' }] : []
    })
  })
}
