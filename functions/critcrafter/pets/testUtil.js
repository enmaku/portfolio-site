'use strict'
// Test helper for the pet tests: a build goes through the sheet assembly against a synthetic corpus.
const { memoryStore } = require('../test/memoryStore')
const { syntheticCorpus } = require('../test/syntheticCorpus')
const { nameKey } = require('../nameKey')
const { createResolver } = require('../resolve')
const { buildSheetFor } = require('../assemble')
const { assertValidSheet, assertSumInvariant } = require('../test/schemaHelpers')

const NOW = () => new Date('2026-01-02T03:04:05.000Z')

/** `extraDocs` replace synthetic docs with the same id; `omit` drops synthetic docs by name (a corpus miss). */
async function sheetFor(build, extraDocs = [], { omit = [], petAnswers } = {}) {
  const extraIds = new Set(extraDocs.map((d) => d.id))
  const omitted = new Set(omit.map(nameKey))
  const docs = [...syntheticCorpus([build]).filter((d) => !extraIds.has(d.id) && !omitted.has(d.data.nameKey)), ...extraDocs]
  const sheet = await buildSheetFor(build, { resolver: createResolver({ store: memoryStore(docs) }), now: NOW, petAnswers })
  assertValidSheet(sheet)
  assertSumInvariant(sheet)
  return sheet
}

const PET_WARNING_CODES = [
  'eidolon_unrecognized', 'pet_animal_unknown', 'pet_advancement_unsupported', 'eidolon_type_unsupported', 'pet_type_unexpected',
  'pet_unparsed', 'barding_unknown', 'construct_mod_unknown', 'pet_feat_unassigned', 'pet_answers_stale', 'pet_answer_invalid',
]
const petWarnings = (sheet) => sheet.warnings.filter((w) => PET_WARNING_CODES.includes(w.code))

module.exports = { sheetFor, petWarnings, PET_WARNING_CODES }
