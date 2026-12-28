// The character engine. The only file the interface and the tests import. Pure: no Vue, network, storage or clock.
import { rulebookOf } from './rulebook.js'
import { blankCharacter } from './character.js'
import { Session } from './session.js'
import { readDocument } from './document/read.js'
import { readTable } from './table.js'
import { isOutdated, moveDocument, upgradeReport } from './document/upgrade.js'
import { readPathbuilder } from './pathbuilder/read.js'

export { DocumentError, SCHEMA_VERSION, isFresh, copyOf, summaryOf } from './document/index.js'
export { STAT_KEY, isStatKey, parseStatKey, petStat } from './statKeys.js'
export { readDocument }
export { bundleVersion } from './document/upgrade.js'
export { damageText } from './text/damage.js'
export { attackText } from './pets/index.js'
export { applyPetAnswers } from './pathbuilder/petAnswers.js'
export { PET_REFS } from './pets/index.js'
export { MAX_HANDS, newUid } from './gear/inventory.js'
export { isStackable, isSpecific } from './gear/items.js'
export { costOf, itemValue, salePrice } from './gear/value.js'
export { copperOf, spend } from './gear/money.js'
export { FUNDAMENTAL, REINFORCING, ENERGY, RUNESTONE, effectOf, runeHost, isFundamental, runeName, runeRef, shieldNumbers, strikingText, usageProblem } from './gear/runes.js'
export { abpAt } from './abp.js'
export { LEVELS } from './build/levels.js'
export { incomingDamage } from './pets/damage.js'
export { CONDITIONS, BY_CONDITION, conditionLabel, setCondition, removeCondition, resolveConditions, conditioned, hpOffer, immuneTo, isDamageAmount } from './conditions/index.js'
export { skillName, skillId, ATTRIBUTES, ATTRIBUTE_LABEL } from './text/labels.js'

/** What the import couldn't carry over, in the document's plain terms. */
const differencesOf = ({ left, unplaced, differs }) => [
  ...left.map((x) => ({ what: x.slot || x.name, note: `${x.name}: ${x.why}` })),
  ...unplaced.map((x) => ({ what: x.name, note: `Level ${x.level} ${x.type}: no slot for it` })),
  ...differs.map((x) => ({ what: `skill:${x.skill.toLowerCase()}`, note: `Pathbuilder has rank ${x.pathbuilder}, the rules give ${x.rules}` })),
]

/**
 * Open a character on a loaded rules bundle, with an empty history: a blank one, a saved `document`, or what `actions` make of either.
 * Or a `pathbuilder` export (`{ success, build }`): `session.importReport` then says what was guessed or left out (pathbuilder/read.js).
 * With `now` (ISO 8601) the document it writes says it came by an import.
 * `table` is the table state kept beside the document (`session.table`).
 * Throws a DocumentError (its `reason` says why) for a document that can't be opened. `session.write` gives the document to save.
 * A document saved on an older bundle is opened on this one, and `session.upgrade` says what that changed (document/upgrade.js).
 */
export function openSession({ bundle, document, pathbuilder, now, table, actions = [] }) {
  const book = rulebookOf(bundle)
  if (pathbuilder) {
    const { character, report } = readPathbuilder(pathbuilder, book)
    const session = new Session(book, character, now ? { import: { source: 'pathbuilder', importedAt: now, differences: differencesOf(report) } } : {})
    session.importReport = report
    return session
  }
  const moved = isOutdated(document, book) ? moveDocument(document, book) : null
  const { character, envelope } = document === undefined ? { character: blankCharacter(), envelope: {} } : readDocument(moved ? moved.document : document)
  if (table) character.table = readTable(table)
  if (!actions.length) {
    const session = new Session(book, character, envelope)
    if (moved) session.upgrade = upgradeReport(document, moved.renamed, session, document.meta.updatedAt || document.meta.createdAt)
    return session
  }
  return new Session(book, new Session(book, character).draft(...actions).character, envelope)
}
