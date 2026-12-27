// What the rules say about animal companions beyond the animals themselves (functions/critcrafter/data/pets/animal-companions.json).
// Player Core, "Animal Companions"; the advancement and specialization numbers are those the sheet function applies
// (docs/critcrafter/fixtures/pet-goldens.md, section 1), each held to it by companion.test.js.

/** Feats that give a companion. `extra`: one more companion beside it (Player Core 2, "Additional Companion"). */
export const GRANTS = {
  'feat:animal-companion': {},
  'feat:animal-companion-ranger': {},
  'feat:faithful-steed': {},
  'feat:commanders-companion': {},
  'feat:beastmaster-dedication': {},
  'feat:cavalier-dedication': {},
  'feat:additional-companion': { extra: true },
}
/** Feats that make it a mature companion. */
export const MATURE = new Set([
  'feat:mature-animal-companion-druid', 'feat:mature-animal-companion-ranger', 'feat:mature-beastmaster-companion',
  'feat:loyal-warhorse', 'feat:impressive-mount', 'feat:battle-tested-companion',
])
/** Feats that make it an incredible companion, of a type chosen then. Each implies mature. */
export const INCREDIBLE_FEATS = new Set([
  'feat:incredible-companion-druid', 'feat:incredible-companion-ranger', 'feat:incredible-beastmaster-companion',
  'feat:incredible-mount', 'feat:imposing-destrier', 'feat:battle-hardened-companion',
])
/** Feats that offer only some incredible types (Battlecry!, "Battle-Hardened Companion": "now a nimble or savage animal companion"). */
export const INCREDIBLE_ONLY = { 'feat:battle-hardened-companion': ['nimble', 'savage'], 'feat:imposing-destrier': ['nimble', 'savage'] }
/** Feats that give one specialization each. `also`: a specialization only this feat offers. */
export const SPECIALIZED = {
  'feat:specialized-companion-druid': {},
  'feat:specialized-companion-ranger': {},
  'feat:specialized-beastmaster-companion': {},
  'feat:specialized-mount': {},
  'feat:auspicious-mount': { also: 'auspice' },
  'feat:peerless-mascot-companion': { also: 'peerless-mascot' },
}
export const MAX_SPECIALIZATIONS = 3

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']
export const MATURE_SKILLS = ['intimidation', 'stealth', 'survival']
export const MINDLESS_SKILLS = ['acrobatics', 'athletics']

export const MATURE_TEXT = 'Str, Dex, Con and Wis +1, expert in saves and Perception, trained in Intimidation, Stealth and Survival (expert where it already was), two damage dice, and one size larger if Medium or smaller. Nothing to choose.'

const genie = (name, skill, more) => ({ name: `Genie-Touched (${name})`, inc: { wis: 2, str: 1, dex: 1, con: 1 }, skills: { [skill]: 4 }, extra: 3, grow: false, genie: name.toLowerCase(), ...more })
export const INCREDIBLE = {
  nimble: { name: 'Nimble', inc: { dex: 2, str: 1, con: 1, wis: 1 }, skills: { acrobatics: 4 }, extra: 2, grow: false, text: 'Dex +2; Str, Con and Wis +1. Expert in Acrobatics. +2 damage, its attacks are magical, and it learns its advanced maneuver.' },
  savage: { name: 'Savage', inc: { str: 2, dex: 1, con: 1, wis: 1 }, skills: { athletics: 4 }, extra: 3, grow: true, text: 'Str +2; Dex, Con and Wis +1. Expert in Athletics. +3 damage, its attacks are magical, one size larger, and it learns its advanced maneuver.' },
  indomitable: { name: 'Indomitable', inc: { con: 2, str: 1, dex: 1, wis: 1 }, skills: { athletics: 4 }, barding: 4, extra: 3, grow: true, text: 'Con +2; Str, Dex and Wis +1. Expert in Athletics and barding. +3 damage, its attacks are magical, one size larger, and it learns its advanced maneuver.' },
  'genie-touched-djinni': genie('Djinni', 'acrobatics', { trait: 'air', resist: 'acid', text: 'Wis +2; Str, Dex and Con +1. Expert in Acrobatics. +3 damage, magical air Strikes, resistance 5 to acid.' }),
  'genie-touched-efreeti': genie('Efreeti', 'acrobatics', { trait: 'fire', fire: true, text: 'Wis +2; Str, Dex and Con +1. Expert in Acrobatics. +3 fire damage, magical fire Strikes, resistance 5.' }),
  'genie-touched-marid': genie('Marid', 'athletics', { trait: 'water', text: 'Wis +2; Str, Dex and Con +1. Expert in Athletics. +3 damage, magical water Strikes, resistance 5.' }),
  'genie-touched-shaitan': genie('Shaitan', 'athletics', { trait: 'earth', text: 'Wis +2; Str, Dex and Con +1. Expert in Athletics. +3 damage, magical earth Strikes, resistance 5.' }),
}

/** `genie`: only that genie-touched type takes it. `speed`: only a companion with that Speed. `feat`: only its own feat offers it. */
export const SPECIALIZATIONS = {
  ambusher: { name: 'Ambusher', text: 'Dexterity +1; Stealth increases a rank; unarmored defense becomes expert.' },
  bully: { name: 'Bully', text: 'Strength +1, Charisma +3; Athletics and Intimidation increase a rank.' },
  daredevil: { name: 'Daredevil', text: 'Dexterity +1; Acrobatics becomes master; unarmored defense becomes expert.' },
  racer: { name: 'Racer', text: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its land Speed.' },
  'racer-swimming': { name: 'Racer (Swimming)', speed: 'swim', text: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its swim Speed.' },
  'racer-flying': { name: 'Racer (Flying)', speed: 'fly', text: 'Constitution +1; Fortitude becomes legendary; +10 status bonus to its fly Speed.' },
  tracker: { name: 'Tracker', text: 'Wisdom +1; Survival increases a rank.' },
  wrecker: { name: 'Wrecker', text: 'Strength +1; Athletics becomes master.' },
  'deep-diver': { name: 'Deep Diver', genie: 'marid', text: 'Constitution +1; swim Speed 30 feet; Athletics becomes master; barding proficiency becomes expert.' },
  'steadfast-strider': { name: 'Steadfast Strider', genie: 'shaitan', text: 'Strength +1; barding proficiency becomes expert.' },
  'wildfire-scorcher': { name: 'Wildfire Scorcher', genie: 'efreeti', text: 'Dexterity +1; Reflex becomes legendary; unarmored defense becomes expert; fire resistance equal to its level.' },
  'wind-chaser': { name: 'Wind Chaser - Land', genie: 'djinni', text: 'Dexterity +1; Acrobatics becomes master; Reflex becomes legendary; unarmored defense becomes expert; +20 status bonus to Speed.' },
  'wind-chaser-flying': { name: 'Wind Chaser - Flying', genie: 'djinni', speed: 'fly', text: 'Dexterity +1; Acrobatics becomes master; Reflex becomes legendary; unarmored defense becomes expert; +20 status bonus to fly Speed.' },
  auspice: { name: 'Auspice', feat: true, text: 'Intelligence +2, Wisdom +1; Religion becomes expert; more maximum Hit Points; fly Speed equal to its land Speed. A celestial or fiend companion also gets 5 more Hit Points and weakness 5.' },
  'peerless-mascot': { name: 'Peerless Mascot', feat: true, text: 'Intelligence +2, Wisdom +1; Warfare Lore (expert); more maximum Hit Points; climb and swim Speeds equal to its best Speed.' },
}

/** The barding a companion can wear: bundle entries, or none. */
export const BARDING = ['equipment:light-barding', 'equipment:heavy-barding-small-or-medium', 'equipment:heavy-barding-large']

/** Feats and features that change a companion's numbers or say something on its card. */
export const CHANGES = {
  'feat:fell-rider': { skills: { intimidation: 2 } },
  'feat:chorus-companion': { performance: true },
  'feat:stealthy-companion': { stealthy: true },
  'feat:chiardmar-steed': { speed: 5, animal: 'horse' },
  // Player Core 2, "Faithful Steed": the mount and its Strikes have your holy or unholy trait.
  'feat:faithful-steed': { sanctified: true },
  'classFeature:blessed-swiftness': { ridden: 'Blessed Swiftness' },
}
