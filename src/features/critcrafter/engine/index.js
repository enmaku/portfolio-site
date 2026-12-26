// The character engine. The only file the interface and the tests import. Pure: no Vue, network, storage or clock.
import { rulebookOf } from './rulebook.js'
import { blankCharacter } from './character.js'
import { Session } from './session.js'
import { readDocument } from './document/read.js'
import { readTable } from './table.js'
import { readPathbuilder } from './pathbuilder/read.js'

export { DocumentError, isFresh, copyOf, summaryOf } from './document/index.js'
export { STAT_KEY, isStatKey, parseStatKey, petStat } from './statKeys.js'
export { readDocument }
export { damageText } from './text/damage.js'
export { MAX_HANDS, newUid } from './gear/inventory.js'
export { isStackable, isSpecific } from './gear/items.js'
export { costOf, itemValue, salePrice } from './gear/value.js'
export { copperOf, spend } from './gear/money.js'
export { FUNDAMENTAL, REINFORCING, ENERGY, RUNESTONE, effectOf, runeHost, isFundamental, runeName, runeRef, shieldNumbers, usageProblem } from './gear/runes.js'
export { abpAt } from './abp.js'
export { LEVELS } from './build/levels.js'
export { CONDITIONS, BY_CONDITION, conditionLabel, setCondition, removeCondition, resolveConditions, conditioned, hpOffer } from './conditions/index.js'
export { skillName, skillId, ATTRIBUTES, ATTRIBUTE_LABEL } from './text/labels.js'

/**
 * Open a character on a loaded rules bundle, with an empty history: a blank one, a saved `document`, or what `actions` make of either.
 * Or a `pathbuilder` export (`{ success, build }`): `session.importReport` then says what was guessed or left out (pathbuilder/read.js).
 * `table` is the table state kept beside the document (`session.table`).
 * Throws a DocumentError (its `reason` says why) for a document that can't be opened. `session.write` gives the document to save.
 */
export function openSession({ bundle, document, pathbuilder, table, actions = [] }) {
  const book = rulebookOf(bundle)
  if (pathbuilder) {
    const { character, report } = readPathbuilder(pathbuilder, book)
    const session = new Session(book, character)
    session.importReport = report
    return session
  }
  const { character, envelope } = document === undefined ? { character: blankCharacter(), envelope: {} } : readDocument(document)
  if (table) character.table = readTable(table)
  if (!actions.length) return new Session(book, character, envelope)
  return new Session(book, new Session(book, character).draft(...actions).character, envelope)
}
