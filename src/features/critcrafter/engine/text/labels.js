// Words for the ids and codes in the rules data. The bundle carries Foundry's localisation keys but not their texts, so
// a label is derived from the key or the value itself.

export const ATTRIBUTES = ['str', 'dex', 'con', 'int', 'wis', 'cha']
export const ATTRIBUTE_LABEL = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }
export const ATTRIBUTE_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
export const RANKS = ['Untrained', 'Trained', 'Expert', 'Master', 'Legendary']

/** The sixteen skills and their attributes (Player Core, Skills). */
export const SKILLS = {
  acrobatics: 'dex', arcana: 'int', athletics: 'str', crafting: 'int', deception: 'cha', diplomacy: 'cha', intimidation: 'cha', medicine: 'wis',
  nature: 'wis', occultism: 'int', performance: 'cha', religion: 'wis', society: 'int', stealth: 'dex', survival: 'wis', thievery: 'dex',
}

export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)
/** Every word starts with a capital, the other letters as written: "ancient mwangi expanse" -> "Ancient Mwangi Expanse". */
export const titleCase = (s) => String(s).replace(/(^|\s)([a-z])/g, (_, gap, c) => gap + c.toUpperCase())
/** "dragonBloodline" or "arcane-school" as words: "Dragon bloodline". */
export const words = (s) => capital(String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase())
export const signed = (n) => (n >= 0 ? `+${n}` : `${n}`)

/** "lore:Warfare" is the id of Warfare Lore, a skill like the sixteen others. */
export const loreId = (name) => `lore:${name.trim().replace(/\s+lore$/i, '').replaceAll('.', '')}`
export const isLore = (id) => id.startsWith('lore:')
export const skillName = (id) => (isLore(id) ? `${id.slice(5)} Lore` : capital(id))
export const skillAttribute = (id) => SKILLS[id] || 'int'

// Texts of Foundry's localisation (static/lang/en.json at the bundle's commit) for keys that don't say it themselves.
const TEXTS = {
  'PF2E.AbilityStr': 'Strength', 'PF2E.AbilityDex': 'Dexterity', 'PF2E.NoneOption': 'None', 'PF2E.WeaponTypeUnarmed': 'Unarmed Attack',
  'PF2E.ActorSizeTiny': 'Tiny', 'PF2E.ActorSizeSmall': 'Small', 'PF2E.ActorSizeMedium': 'Medium', 'PF2E.ActorSizeLarge': 'Large',
  'PF2E.Actor.Character.Proficiency.Defense.LightShort': 'Light', 'PF2E.Actor.Character.Proficiency.Defense.MediumShort': 'Medium', 'PF2E.Actor.Character.Proficiency.Defense.HeavyShort': 'Heavy',
  'PF2E.Actor.Creature.Sense.Type.LowLightVision': 'Low-Light Vision', 'PF2E.ProficiencyLevel1': 'Trained', 'PF2E.ProficiencyLevel2': 'Expert',
  'PF2E.PreciousMaterialAdamantine': 'Adamantine', 'PF2E.PreciousMaterialColdIron': 'Cold Iron', 'PF2E.PreciousMaterialSilver': 'Silver',
  'PF2E.TraitVersatileB': 'Versatile B', 'PF2E.TraitVersatileP': 'Versatile P', 'PF2E.TraitVersatileS': 'Versatile S',
  'PF2E.SpecificRule.Equipment.LionsShield.LionsHeadLabel': "Lion's head",
}
const VAGUE = /^(label|title|name|grant|prompt)$/i
/** An option's label: a real text as it is, a localisation key by its last telling part, or else the value. */
export function optionLabel(label, value) {
  if (TEXTS[label]) return TEXTS[label]
  if (label && !/^[A-Z][\w]*(\.[\w-]+)+$/.test(label)) return label
  const parts = (label || '').split('.').slice(1).filter((p) => !VAGUE.test(p))
  const last = parts.pop()?.replace(/^(Trait|Saves|WeaponType)(?=[A-Z])/, '').replace(/Label$/, '')
  return words(last || (typeof value === 'string' ? value : value?.slug || value?.strikeLabel || 'option'))
}
/** The skill id a name stands for: "Athletics" -> "athletics", "Warfare Lore" -> "lore:Warfare". */
export const skillId = (name) => (/ lore$/i.test(name) ? loreId(name) : name.toLowerCase())
