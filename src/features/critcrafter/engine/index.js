// The character engine. The only file the interface and the tests import. Pure: no Vue, network, storage or clock.
import { rulebookOf } from './rulebook.js'
import { blankCharacter } from './character.js'
import { Session } from './session.js'

export { damageText } from './text/damage.js'
export { MAX_HANDS, newUid } from './gear/inventory.js'
export { isStackable } from './gear/items.js'
export { LEVELS } from './build/levels.js'
export { skillName, skillId, ATTRIBUTES, ATTRIBUTE_LABEL } from './text/labels.js'

/**
 * Open a character on a loaded rules bundle: a blank one, or the one that `actions` make of it, with an empty history.
 * (Opening a saved document is #720's: it belongs here, as `document`.)
 */
export function openSession({ bundle, actions = [] }) {
  const book = rulebookOf(bundle)
  if (!actions.length) return new Session(book, blankCharacter())
  return new Session(book, new Session(book, blankCharacter()).draft(...actions).character)
}
