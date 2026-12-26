// A change to other entries: their traits, tags, description, damage die and so on. Applied where an entry is read: see numbers/alter.js.
import { isAlterable } from '../../numbers/alter.js'

export default {
  apply({ actor, rule, inst }) {
    if (!isAlterable(rule)) { actor.skip(inst, `ItemAlteration ${rule.property}`); return }
    ;(actor.alterations ??= []).push({ ...rule, inst })
  },
}
