// What the rules say about familiars and pets (Player Core, "Familiars"; the Pet general feat; Player Core 2, "Specific Familiars").
// The abilities themselves are bundle entries (`familiarAbility:`); what they do to a number is here.

/** Entries that give a familiar. The Pet feat they also grant is that familiar, not a second creature. */
export const FAMILIAR_SOURCES = new Set([
  'classFeature:familiar-witch', 'feat:familiar', 'feat:alchemical-familiar', 'feat:animal-accomplice', 'feat:bonded-companion',
  'feat:bug-friends', 'feat:corgi-mount', 'feat:crocodiles-twin', 'feat:elemental-familiar-kineticist', 'feat:familiar-master-dedication',
  'feat:glyph-familiar', 'feat:hyena-familiar', 'feat:leshy-familiar', 'feat:rat-familiar', 'feat:spirit-familiar-animist', 'feat:undead-familiar',
])
export const PET_FEAT = 'feat:pet'

/** Feats that give the familiar an activity of its own: the bundle entry that says what it does. */
export const FEAT_ACTIVITIES = {
  'feat:spirit-familiar-witch': 'action:shed-spirit', 'feat:stitched-familiar': 'action:stitching-strike',
  'feat:patrons-presence': 'action:patrons-presence', 'feat:patrons-claim': 'action:patrons-claim',
}

const ability = (slug) => `familiarAbility:${slug}`
/** The abilities the Pet feat offers its pet. A familiar may take any. */
export const PET_ABILITIES = new Set(['amphibious', 'burrower', 'climber', 'darkvision', 'echolocation', 'fast-movement', 'flier', 'manual-dexterity', 'scent', 'tough'].map(ability))
/** Master abilities, as the sheet function tags them (functions/critcrafter/pets/familiarData.js). */
export const MASTER_ABILITIES = new Set(['cantrip-connection', 'familiar-focus', 'focused-rejuvenation', 'lifelink', 'share-senses', 'spell-battery', 'spell-delivery'].map(ability))
export const SPEEDS = { flier: ['fly', 25], climber: ['climb', 25], burrower: ['burrow', 5], amphibious: ['swim', 25] }
export const SENSES = { darkvision: 'darkvision', scent: 'scent (imprecise) 30 feet', echolocation: 'echolocation (precise) 20 feet' }
export const DAMAGE_TYPES = ['acid', 'cold', 'electricity', 'fire', 'poison', 'sonic']
export const FORMS = ['Cat', 'Raven', 'Toad', 'Bat', 'Snake', 'Owl', 'Rat']

/** What an ability asks of the others (each ability's published text). */
export const NEEDS = {
  construct: ['tough'], 'item-delivery': ['manual-dexterity'], toolbearer: ['manual-dexterity'], 'masters-form': ['manual-dexterity', 'speech'],
  kinspeech: ['speech'], 'second-opinion': ['skilled'], 'major-resistance': ['resistance'], 'plant-form': ['plant'],
}
export const MIN_LEVEL = { kinspeech: 6, 'major-resistance': 8 }
/** The spell rank whose slots the character needs. */
export const SLOT_RANK = { 'spell-battery': 4, spellcasting: 6, 'verdant-burst': 2 }
export const LESHY_SECRETS = ['grasping-tendrils', 'purify-air', 'verdant-burst']
/** The traits that replace "animal". An undead familiar can't take one (Undead Familiar). */
export const KIND_TRAITS = ['construct', 'dragon', 'plant', 'fungus']

/** Abilities a feat gives on top of the daily number (each feat's text). */
export const FREE = {
  'feat:alchemical-familiar': ['construct'],
  'feat:glyph-familiar': ['construct', 'flier', 'tough'],
  'feat:friend-of-the-sea': ['darkvision', 'tough'],
  'feat:elver-pet': ['fast-movement', 'damage-avoidance'],
}
/** One of these free, the player's pick. */
export const FREE_CHOICE = { 'feat:leshy-familiar': { label: 'Leshy trait', of: ['plant', 'fungus'] } }

/** The attribute a class casts with (each class's spellcasting or focus spells); Psychic casts with either. */
export const CASTING = {
  animist: ['wis'], bard: ['cha'], champion: ['cha'], cleric: ['wis'], druid: ['wis'], magus: ['int'], monk: ['wis'], oracle: ['cha'],
  psychic: ['int', 'cha'], ranger: ['wis'], sorcerer: ['cha'], summoner: ['cha'], witch: ['int'], wizard: ['int'],
}
/** Classes whose only spells are focus spells: they count once the character has a focus pool. */
export const FOCUS_ONLY = new Set(['champion', 'monk', 'ranger'])

/**
 * Numbers of specific familiars from books outside the content boundary, for one that came with a character
 * (functions/critcrafter/pets/familiarData.js; research/pet-rules-survey, 2.2). They aren't offered.
 */
export const KEPT_SPECIFIC = {
  'spirit guide': { hp: 10 },
  'talking head': { land: 15 },
  gennayn: { diplomacy: true },
}
