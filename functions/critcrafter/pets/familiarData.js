'use strict'
// Committed familiar constants (SPEC "Familiar"): ability-name tags, the abilities that change Speed or
// senses, and the specific-familiar table. Names are compared through nameKey.

/** Abilities a familiar gets from its master (tag `master`). Pathbuilder shows Share Senses and Tattoo Transformation as Master abilities (capture #510). */
const MASTER_ABILITIES = [
  'Cantrip Connection', 'Extra Reagents', 'Familiar Focus', 'Focused Rejuvenation', 'Lifelink', 'Share Senses',
  'Spell Battery', 'Spell Delivery', 'Tattoo Transformation',
]

/** Recognised familiar abilities (tag `familiar`). Any other name is untagged. */
const FAMILIAR_ABILITIES = [
  'Accompanist', 'Amphibious', 'Animated', 'Burrower', 'Climber', 'Damage Avoidance', 'Darkvision', 'Echolocation', 'Elemental',
  'Fast Movement', 'Flier', 'Greater Resistance', 'Independent', 'Kinspeech', 'Lab Assistant', 'Manual Dexterity', 'Resistance',
  'Scent', 'Skilled', 'Speech', 'Tough', 'Touch Telepathy', 'Tremorsense', 'Valet', 'Wavesense',
]

/** Abilities whose choices Pathbuilder does not export: shown as text with a note. */
const CHOICE_ABILITIES = ['Skilled', 'Fast Movement', 'Resistance', 'Greater Resistance']

/** Speed-granting abilities: type and feet. */
const SPEED_ABILITIES = {
  flier: { type: 'fly', feet: 25 },
  climber: { type: 'climb', feet: 25 },
  burrower: { type: 'burrow', feet: 5 },
  amphibious: { type: 'swim', feet: 25 },
}

/** Sense-granting abilities. */
const SENSE_ABILITIES = {
  darkvision: 'darkvision',
  scent: 'scent (imprecise) 30 feet',
}

/** Specific familiars with their own numbers, keyed by nameKey of the exported `specific`. */
const SPECIFIC_FAMILIARS = {
  spellslime: { ac: { label: 'Base (Ooze Defense)', amount: 10 } },
  'spirit guide': { hpBonus: { label: 'Spirit Guide', amount: 10 } },
  'aeon wyrd': { land: null },
  'talking head': { land: 15 },
  gennayn: { diplomacyFromAttribute: true },
  'corgi mount': { size: 'Small' },
}

module.exports = { MASTER_ABILITIES, FAMILIAR_ABILITIES, CHOICE_ABILITIES, SPEED_ABILITIES, SENSE_ABILITIES, SPECIFIC_FAMILIARS }
