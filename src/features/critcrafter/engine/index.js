// The character engine. The only file the interface and the tests import. Pure: no Vue, network, storage or clock.
import { rulebookOf } from './rulebook.js'
import { blankCharacter } from './character.js'
import { Session } from './session.js'

/** Open a character on a loaded rules bundle. */
export function openSession({ bundle }) {
  return new Session(rulebookOf(bundle), blankCharacter())
}
