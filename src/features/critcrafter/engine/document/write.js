// Writing a character as a critcrafter-character document. The caller brings the id and the time: the engine has neither.
import { choicesHash } from './hash.js'
import { FORMAT, SCHEMA_VERSION } from './read.js'

export const ENGINE = { name: 'critcrafter-engine', version: '0.1.0' }
const RANK = ['U', 'T', 'E', 'M', 'L']
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** The character's choices, in the format's fixed order, so that the same choices give the same hash. */
export function choicesOf(character) {
  const { level, variants, slots, spellcasting, inventory, pets, modifiers, baselines } = character
  return {
    level, variants,
    slots: Object.entries(slots).map(([id, stored]) => ({ id, ...stored })).sort((a, b) => a.level - b.level || order(a.id, b.id)),
    spellcasting, inventory, pets, modifiers: [...modifiers].sort((a, b) => order(a.stat, b.stat)), baselines,
  }
}

/** @param {import('../view.js').View} view @param {{ id, createdAt?, extensions?, import? }} envelope @param {string} now ISO 8601 */
export function writeDocument(view, envelope, now) {
  const { character, book } = view
  const choices = choicesOf(character)
  // A copy of its own: nothing the caller does to it reaches the character, and it holds JSON only.
  return JSON.parse(JSON.stringify({
    format: FORMAT, schemaVersion: SCHEMA_VERSION, id: envelope.id, rules: { bundle: book.bundle },
    meta: { name: character.name, createdAt: envelope.createdAt || now, updatedAt: now, generator: { app: 'CritCrafter', version: ENGINE.version } },
    details: character.details, choices, import: envelope.import,
    computed: { derived: true, generatedAt: now, engine: ENGINE, bundle: book.bundle, choicesHash: choicesHash(choices), sheet: snapshot(view) },
    extensions: envelope.extensions,
  }))
}

const letters = (ranks) => Object.fromEntries(Object.entries(ranks).map(([k, r]) => [k, RANK[r]]))

/** Resistances and weaknesses as numbers of their own ("resistance:fire"). */
const defencesOf = ({ defences }) => [['resistance', defences.resistances], ['weakness', defences.weaknesses]].flatMap(([kind, list]) => list.map((x) => [`${kind}:${x.type}`, {
  label: `${x.label} ${kind}`, value: x.value, lines: [{ label: x.from, value: x.value, type: 'untyped' }],
}]))

/** The sheet as numbers with their lines, for readers without the engine. A stat of the engine is in it without further work here. */
function snapshot({ sheet, character }) {
  const named = (id) => character.slots[id]?.value.name
  return {
    level: sheet.level, ancestry: named('ancestry'), heritage: named('heritage'), background: named('background'), class: named('class'), size: sheet.size || undefined,
    traits: sheet.traits, senses: sheet.senses.map((s) => (s.range ? `${s.label} ${s.range} ft` : s.label)), languages: sheet.languages.map((l) => l.name || l.custom), keyAttribute: sheet.keyAttribute || undefined,
    attributes: Object.fromEntries(Object.entries(sheet.attributes).map(([k, a]) => [k, a.modifier])),
    proficiencies: { attacks: letters(sheet.proficiencies.attacks), defenses: letters(sheet.proficiencies.defenses) },
    stats: Object.fromEntries([...Object.entries(sheet.stats), ...defencesOf(sheet)].map(([key, s]) => [key, {
      label: s.label, value: s.value, ...(s.rank === undefined ? {} : { rank: RANK[s.rank] }), attribute: s.attribute || undefined, dice: s.dice,
      breakdown: s.lines.filter((l) => !l.struck).map((l) => ({ label: l.label, amount: l.value, type: l.type })),
    }])),
  }
}
