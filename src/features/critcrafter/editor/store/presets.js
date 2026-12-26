// Opening a character: a blank one, a saved one, or a sample (samples.js: the toy imports and viewer links), with the toy parts that go
// with it.
import { state } from './state.js'
import { openCharacter, apply, stock, view, writeDocument, toySnapshot, toyRestore, tableState, keepSession, resumeSession } from './session.js'
import { lv } from './plan.js'
import { SAMPLES, WITHOUT_BACKGROUND_BOOSTS, GUESSED } from './samples.js'
import { setMarks, marksNow, restoreMarks } from './toy/importMarks.js'
import { starterInventory } from '../gear/gear.js'
import { openSpells, spellsNow, restoreSpells } from '../spells/spells.js'
import { rules } from '../rules/rules.js'

/**
 * Open a character with an empty undo stack. Needs the rules (rules.ready).
 * @param {'new'|'levelup'|'import'} preset a blank character or a sample
 * @param {string|null} name replaces the sample's name
 * @param {{ reviewing?: boolean }} [options] reviewing: a Pathbuilder import whose report is still open (importing/imp.js)
 */
export function openPreset(preset, name = null, { reviewing = false } = {}) {
  const imported = preset === 'import'
  const inventory = toyParts(preset)
  const actions = [...SAMPLES[preset], stock(inventory.items, inventory.money), ...(reviewing ? WITHOUT_BACKGROUND_BOOSTS : []), ...(name === null ? [] : [{ type: 'setDetails', name }])]
  openCharacter(rules.bundle.value, { actions })
  if (imported) { setMarks(view.value.plan, reviewing ? GUESSED : []); openCharacter(rules.bundle.value, { actions }) }
}

/**
 * Open a saved character. Throws the engine's DocumentError when it can't be.
 * Table state is the engine's, kept as `play`. The toy parts (runes, pets, spells, conditions) aren't in the document either: until their
 * tickets move them into it, or into `play`, they are kept as `toy` beside it, so that a character reopens as it was left.
 */
export function openSaved({ document, table }) {
  toyParts('new')
  const toy = table?.toy
  if (toy) { toyRestore(toy.state); restoreSpells(toy.spells); restoreMarks(toy.marks); state.variantsFromImport = toy.variantsFromImport }
  // The document's items are the engine's. A row kept here by uid only adds the toy parts, so without any, no row may be left over.
  else Object.assign(state, { gear: [], money: { ...document.choices.inventory?.money } })
  openCharacter(rules.bundle.value, { document, table: table?.play })
}
/** What to store for the open character: { document, table }. `as`: { id, name, now }, see the engine's session.write. */
export const writeSaved = (as) => ({ document: writeDocument(as), table: tableNow() })
/** The table state of the open character, to store beside its document. */
export const tableNow = () => ({ play: tableState(), toy: { state: toySnapshot(), spells: spellsNow(), marks: marksNow(), variantsFromImport: [...state.variantsFromImport] } })

/** The open character with its undo history, to put away while another is on screen. */
export const keepOpen = () => ({ session: keepSession(), toy: toySnapshot(), spells: spellsNow(), marks: marksNow(), variantsFromImport: [...state.variantsFromImport] })
/** Put a character from keepOpen back on screen. */
export function reopenKept(kept) {
  toyParts('new')
  toyRestore(kept.toy); restoreSpells(kept.spells); restoreMarks(kept.marks); state.variantsFromImport = kept.variantsFromImport
  resumeSession(kept.session)
}

function toyParts(preset) {
  const imported = preset === 'import'
  const inventory = starterInventory(preset)
  Object.assign(state, {
    gear: inventory.items, money: inventory.money, abp: false, pets: petPreset(preset), ch: { ...learnedPreset(preset), details: {} },
    variantsFromImport: imported ? ['freeArchetype', 'ancestryParagon'] : [], conds: { self: [], companion: [], eidolon: [], familiar: [] },
    picking: null, petChoice: null, inspect: null, reading: null, offer: null,
  })
  Object.assign(lv, { broke: null, fresh: null })
  openSpells(preset)
  setMarks([])
  return inventory
}

/** Name the open character (a first save asks for it). */
export function renameCharacter(name) { if (view.value) apply({ type: 'setDetails', name }) }

// Toy: the spells each sample learned, by level (toy/learned.js).
function learnedPreset(preset) {
  if (preset === 'new') return { learned: {}, extraBook: [] }
  const learned = { 1: ['Shield', 'Electric Arc', 'Detect Magic', 'Prestidigitation', 'Telekinetic Projectile', 'Magic Missile', 'Grease', 'Sure Strike', 'Fear', 'Mage Armor'], 2: ['Feather', 'Burning Hands'], 3: ['Mirror Image', 'Invisibility'], 4: ['Web', 'Dispel Magic'] }
  if (preset === 'import') learned[5] = ['Fireball', 'Haste']
  return { learned, extraBook: ['Slow'] } // copied from a scroll, outside level-up (Learn a Spell)
}

// #663: the pets this toy character owns, by preset. Who grants each pet is fixed toy text (in the real editor: the feat or
// class feature that grants it). The imported character's companion and familiar arrive marked imported.
function petPreset(name) {
  if (name === 'new') return {}
  const imp = name === 'import'
  return {
    companion: { name: 'Ashfang', animal: 'Wolf', incredible: imp ? 'Nimble' : null, spec: null, imported: imp, barding: false },
    familiar: { name: 'Whiskers', form: 'Cat', abilities: ['Darkvision', 'Skilled', 'Cantrip Connection'], skilled: imp ? null : 'Stealth', fastSpeed: null, resist: [], imported: imp },
    eidolon: { name: '', type: 'Dragon', preset: 'Brazen', boosts: { 5: imp ? ['Str', 'Dex', 'Con', 'Wis'] : null, 10: null, 15: null, 20: null }, evolutions: ['Glider Form'], imported: imp },
    ...(imp ? { follower: { name: 'Brannoc', type: null, unsupported: 'Captain Dedication (Battlecry!)', tier: 'Novice' } } : {}),
  }
}
