// Reading a saved character: a critcrafter-character document (public/critcrafter/schema/character/v1.json) as the engine holds it.
// Only what would break the engine is checked. Fields it doesn't know are ignored; `extensions` and `import` are carried along.
import { blankCharacter } from '../character.js'
import { ATTRIBUTES } from '../text/labels.js'
import { MAX_LEVEL } from '../build/levels.js'
import { pick } from '../omit.js'

export const FORMAT = 'critcrafter-character'
export const SCHEMA_VERSION = 1

/** Why a document can't be opened. `reason`: 'not-a-character', 'newer-version' (of the format) or 'damaged'. */
export class DocumentError extends Error {
  constructor(reason, detail) { super(`${reason}: ${detail}`); this.name = 'DocumentError'; this.reason = reason }
}
const need = (ok, detail) => { if (!ok) throw new DocumentError('damaged', detail) }
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const isText = (v) => typeof v === 'string'
const isRef = (v) => isObject(v) && isText(v.name) && (isText(v.id) || isObject(v.unsupported)) && (v.selections === undefined || isObject(v.selections))

// What a slot's value has to look like, by kind.
const FITS = {
  pick: isRef, feat: isRef, granted: isRef,
  boosts: (v) => isObject(v) && Object.entries(v).every(([k, x]) => k === 'alternateAncestryBoosts' || Array.isArray(x) && x.every((a) => ATTRIBUTES.includes(a))),
  skills: (v) => Array.isArray(v) && v.every(isText),
  skill: isText,
  languages: (v) => Array.isArray(v) && v.every((x) => isObject(x) && isText(x.custom ?? x.name)),
}
const SLOT_FIELDS = ['level', 'kind', 'value', 'category', 'grantedBy', 'acknowledged', 'imported']

function slotsOf(list) {
  need(Array.isArray(list), 'choices.slots')
  const slots = {}
  for (const s of list) {
    need(isObject(s) && isText(s.id) && isText(s.kind) && Number.isInteger(s.level) && s.value !== undefined, `slot ${s?.id}`)
    need(!(s.id in slots), `slot ${s.id} twice`)
    need(!FITS[s.kind] || FITS[s.kind](s.value), `the value of slot ${s.id}`)
    need(s.acknowledged === undefined || Array.isArray(s.acknowledged), `slot ${s.id}`)
    slots[s.id] = pick(s, ...SLOT_FIELDS)
  }
  return slots
}

/** @returns {{ character: object, envelope: { id, createdAt, extensions?, import? } }} */
export function readDocument(document) {
  if (!isObject(document) || document.format !== FORMAT) throw new DocumentError('not-a-character', String(document?.format))
  need(Number.isInteger(document.schemaVersion) && document.schemaVersion > 0, 'schemaVersion')
  if (document.schemaVersion > SCHEMA_VERSION) throw new DocumentError('newer-version', String(document.schemaVersion))
  const { id, meta, details = {}, choices } = structuredClone(document)
  need(isText(id), 'id')
  need(isObject(meta) && isText(meta.name), 'meta')
  need(isObject(details), 'details')
  need(isObject(choices), 'choices')
  const blank = blankCharacter()
  const { level, variants = {}, modifiers = [], spellcasting = blank.spellcasting, inventory = blank.inventory, pets = [], baselines = [] } = choices
  need(Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL, 'choices.level')
  need(isObject(variants), 'choices.variants')
  need(Array.isArray(modifiers) && modifiers.every((m) => isObject(m) && isText(m.stat) && Number.isInteger(m.amount)), 'choices.modifiers')
  need(isObject(spellcasting) && Array.isArray(spellcasting.sources), 'choices.spellcasting')
  need(isObject(inventory) && Array.isArray(inventory.items) && isObject(inventory.money), 'choices.inventory')
  need(inventory.items.every((it) => isObject(it) && isText(it.uid) && isObject(it.item) && isText(it.item.name)), 'choices.inventory.items')
  need(Array.isArray(pets), 'choices.pets')
  need(Array.isArray(baselines), 'choices.baselines')
  return {
    character: {
      ...blank, name: meta.name, details: Object.fromEntries(Object.entries(details).filter(([, v]) => isText(v) && v)), level, variants, slots: slotsOf(choices.slots),
      modifiers: modifiers.map((m) => pick(m, 'stat', 'amount', 'note', 'label')), spellcasting, inventory, pets, baselines,
    },
    envelope: structuredClone(pick({ id, createdAt: meta.createdAt, extensions: document.extensions, import: document.import }, 'id', 'createdAt', 'extensions', 'import')),
  }
}
