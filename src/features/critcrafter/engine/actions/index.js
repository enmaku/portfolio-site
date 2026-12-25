// The named actions. An action's file gives (character, action, view) => { character, label }, and may leave out what didn't
// change: a result equal to what was there adds nothing to the history. To add one: write its file, add it here.
import acknowledge from './acknowledge.js'
import choose from './choose.js'
import mark from './mark.js'
import remove from './remove.js'
import setDetails from './setDetails.js'
import setLevel from './setLevel.js'
import setModifier from './setModifier.js'
import setVariant from './setVariant.js'

export const ACTIONS = { choose, remove, acknowledge, setLevel, setDetails, setModifier, setVariant, mark }
