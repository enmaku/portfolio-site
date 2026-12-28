// Attribute boosts at 1, 5, 10, 15 and 20 (Player Core, "Leveling Up": attribute boosts).
import { PHASE } from '../levels.js'

const AT = [1, 5, 10, 15, 20]
export default function boosts(build) {
  if (!AT.includes(build.level)) return
  build.addSlot({ id: `boosts-${build.level}`, kind: 'boosts', phase: PHASE.boosts, label: `Level ${build.level} attribute boosts` })
  build.changed()
}
