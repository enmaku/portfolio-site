// PROTOTYPE, THROWAWAY (#664). What each class, background and heritage asks for. Class feat, skill feat and skill
// increase levels and the trained skills follow the Foundry pf2e class data (checked 2026-12-21); the option lists for
// class choices and the language list are typed from memory and are toy data.
export const SKILL_NAMES = ['Acrobatics', 'Arcana', 'Athletics', 'Crafting', 'Deception', 'Diplomacy', 'Intimidation', 'Medicine', 'Nature', 'Occultism', 'Performance', 'Religion', 'Society', 'Stealth', 'Survival', 'Thievery']
export const LANGUAGES = ['Draconic', 'Dwarven', 'Elven', 'Fey', 'Gnomish', 'Goblin', 'Halfling', 'Jotun', 'Orcish', 'Sakvroth', 'Aklo', 'Chthonian', 'Diabolic', 'Empyrean', 'Necril', 'Shadowtongue']

const evens = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]
const odds = [3, 5, 7, 9, 11, 13, 15, 17, 19]
const all = Array.from({ length: 20 }, (_, i) => i + 1)
const from2 = all.slice(1)
const WITH_CF1 = ['Alchemist', 'Barbarian', 'Champion', 'Exemplar', 'Fighter', 'Investigator', 'Kineticist', 'Monk', 'Ranger', 'Rogue', 'Swashbuckler']
export const classFeatLevels = (c) => (WITH_CF1.includes(c) ? [1, ...evens] : evens)
export const skillFeatLevels = (c) => (c === 'Rogue' ? all : c === 'Investigator' ? from2 : c === 'Swashbuckler' ? [2, 3, 4, 6, 7, 8, 10, 12, 14, 15, 16, 18, 20] : evens)
export const skillIncreaseLevels = (c) => (c === 'Rogue' || c === 'Investigator' ? from2 : odds)

// [fixed trained skills, how many more before the Intelligence modifier]
export const CLASS_SKILLS = { Alchemist: [['Crafting'], 3], Animist: [['Religion'], 2], Barbarian: [['Athletics'], 3], Bard: [['Occultism', 'Performance'], 4], Champion: [['Religion'], 2], Cleric: [['Religion'], 2], Druid: [['Nature'], 2], Exemplar: [['Religion'], 3], Fighter: [[], 3], Investigator: [['Society'], 4], Kineticist: [['Nature'], 3], Monk: [[], 4], Oracle: [['Religion'], 3], Ranger: [['Survival'], 4], Rogue: [['Stealth'], 7], Sorcerer: [[], 2], Summoner: [[], 3], Swashbuckler: [['Acrobatics'], 4], Witch: [[], 3], Wizard: [['Arcana'], 2] }

export const BACKGROUND_GRANTS = {
  Scholar: { choose: ['Arcana', 'Nature', 'Occultism', 'Religion'], lore: 'Academia Lore', feat: 'Assurance' },
  Acolyte: { skills: ['Religion'], lore: 'Scribing Lore', feat: 'Student of the Canon' },
  'Field Medic': { skills: ['Medicine'], lore: 'Warfare Lore', feat: 'Battle Medicine' },
}

const O = (names) => names.map((name) => ({ name, fx: 'Toy entry.' }))
export const CLASS_CHOICES = {
  Wizard: [['school', 'Arcane school', ['Ars Grammatica', 'Battle Magic', 'Civic Wizardry', 'Mentalism', 'Protean Form', 'The Boundary', 'Unified Magical Theory']], ['thesis', 'Arcane thesis', ['Experimental Spellshaping', 'Improved Familiar Attunement', 'Spell Blending', 'Spell Substitution', 'Staff Nexus']]],
  Alchemist: [['field', 'Research field', ['Bomber', 'Chirurgeon', 'Mutagenist', 'Toxicologist']]],
  Barbarian: [['instinct', 'Instinct', ['Animal', 'Dragon', 'Fury', 'Giant', 'Spirit', 'Superstition']]],
  Bard: [['muse', 'Muse', ['Enigma', 'Maestro', 'Polymath', 'Warrior']]],
  Champion: [['deity', 'Deity', ['Iomedae', 'Sarenrae', 'Shelyn', 'Torag']], ['cause', 'Cause', ['Justice', 'Liberation', 'Redemption', 'Desecration', 'Iniquity', 'Obedience']]],
  Cleric: [['deity', 'Deity', ['Desna', 'Iomedae', 'Nethys', 'Pharasma', 'Sarenrae']], ['doctrine', 'Doctrine', ['Cloistered Cleric', 'Warpriest', 'Battle Creed']]],
  Druid: [['order', 'Druidic order', ['Animal', 'Leaf', 'Storm', 'Untamed']]],
  Kineticist: [['gate', 'Kinetic gate', ['Single Gate', 'Dual Gate']]],
  Oracle: [['mystery', 'Mystery', ['Ancestors', 'Battle', 'Bones', 'Cosmos', 'Flames', 'Life', 'Lore', 'Tempest']]],
  Ranger: [['edge', "Hunter's edge", ['Flurry', 'Outwit', 'Precision']]],
  Rogue: [['racket', "Rogue's racket", ['Eldritch Trickster', 'Mastermind', 'Ruffian', 'Scoundrel', 'Thief']]],
  Sorcerer: [['bloodline', 'Bloodline', ['Aberrant', 'Angelic', 'Demonic', 'Draconic', 'Elemental', 'Fey', 'Hag', 'Imperial', 'Undead']]],
  Swashbuckler: [['style', "Swashbuckler's style", ['Battledancer', 'Braggart', 'Fencer', 'Gymnast', 'Wit']]],
  Witch: [['patron', 'Patron', ["Faith's Flamekeeper", 'The Inscribed One', 'The Resentment', 'Silence in Snow', 'Starless Shadow', 'Wilding Steward']]],
  Investigator: [['methodology', 'Methodology', ['Alchemical Sciences', 'Empiricism', 'Forensic Medicine', 'Interrogation']]],
}
export const CLASS_PICKS = Object.fromEntries(Object.entries(CLASS_CHOICES).flatMap(([c, list]) => list.map(([k, , names]) => [`${c}-${k}`, O(names)])))
