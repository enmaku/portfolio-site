// { type: 'mark', label, items? }: a history entry for a change the engine has no rule for yet (table state, spells, pets, and moving, buying or
// selling gear, kept by editor/store). `items` is the inventory after it. Delete it with the last of them.
import { asStored } from '../gear/inventory.js'

export default (character, { label, items }) => ({ character: { ...(items ? asStored(character, items) : character), marks: (character.marks || 0) + 1 }, label })
