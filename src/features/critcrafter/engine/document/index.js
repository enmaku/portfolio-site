// The saved character: reading and writing are the session's (openSession({ document }), session.write). These work on a document as it lies.
import { choicesHash } from './hash.js'

export { DocumentError, SCHEMA_VERSION } from './read.js'

/** Whether a document's numbers belong to its choices and its bundle. */
export const isFresh = ({ choices, computed, rules }) => !!computed && computed.bundle === rules.bundle && computed.choicesHash === choicesHash(choices)

/** Another character with the same choices. */
export const copyOf = (document, { id, name, now }) => ({ ...structuredClone(document), id, meta: { ...document.meta, name, createdAt: now, updatedAt: now } })

/** What a list of characters shows: { name, level, class, ancestry, heritage }, names, '' for what isn't chosen. */
export function summaryOf({ meta, choices }) {
  const named = (id) => choices.slots.find((s) => s.id === id)?.value.name || ''
  return { name: meta.name, level: choices.level, class: named('class'), ancestry: named('ancestry'), heritage: named('heritage') }
}
