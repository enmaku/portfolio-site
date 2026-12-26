// The names of a character's numbers. One grammar for custom modifiers, the saved snapshot and table state, published with the
// character format (public/critcrafter/schema/character/v1.json, `statKey`; statKeys.test.js keeps the two the same).
//
//   key    = [ "pet:" pet ":" ] stat                    without "pet:", the character's own
//   stat   = "hp" | "ac" | "perception" | "initiative"
//          | "save:" ( "fortitude" | "reflex" | "will" )
//          | "skill:" skill                              a core skill, "lore:" and the Lore's name, or a feat's own Lore ("bardic-lore")
//          | "speed" [ ":" slug ]                        "speed" is on land; "speed:fly", "speed:swim"…
//          | "class-dc" [ ":" class ]                    "class-dc" is the class's own; with a class, an archetype's
//          | "strike:" attack | "strike-damage:" attack  a weapon's attack, and its flat damage
//          | "spell-attack:" source | "spell-dc:" source
//          | "spell-slots:" source ":" rank              slots per day, 0 (cantrips) to 10
//          | "charges:" source                           a staff's charges, or uses per day of a wand or custom source
//          | "uses:" source ":" spell                    one spell's own uses per day (innate spells)
//          | "focus-pool"
//          | "statistic:" slug                           an entry's own ("statistic:impulse")
//          | "shield-hp:" item | "shield-hardness:" item
//          | "bulk" | "bulk-encumbered" | "bulk-max"     carried, and the two limits
//          | "resistance:" slug | "weakness:" slug
//   attack = item | "unarmed:" slug                      an item's uid, or an attack that isn't an item ("unarmed:fist", a pet's jaws)
//   source = ( "class" | "archetype" | "custom" | "unsupported" | "item" | "focus" | "innate" ) ":" name | "wands" | "innate"
//
// A pet's key and an item's uid never hold a colon, so a key reads one way only. What a key's number means depends on where it stands: an amount to add
// (modifier), the total (snapshot), or what is left or spent (table state). To add a stat: here, and in the schema's `statKey`.
const SLUG = '[a-z0-9][a-z0-9-]*'
const UID = '[A-Za-z0-9_-]{1,64}'
const ATTACK = `(?:unarmed:${SLUG}|${UID})`
export const SOURCE_KEY = `(?:(?:class|archetype|custom|unsupported|item|focus|innate):${UID}|wands|innate)`
const SKILL = '(?:acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery|lore:.+|[a-z]+(?:-[a-z]+)*-lore)'
const STATS = [
  'hp|ac|perception|initiative|focus-pool', 'save:(?:fortitude|reflex|will)', `skill:${SKILL}`, `(?:speed|class-dc)(?::${SLUG})?`, `strike(?:-damage)?:${ATTACK}`,
  `(?:spell-attack|spell-dc|charges):${SOURCE_KEY}`, `spell-slots:${SOURCE_KEY}:(?:[0-9]|10)`, `uses:${SOURCE_KEY}:[^\\s:]+`, `shield-(?:hp|hardness):${UID}`,
  'bulk(?:-encumbered|-max)?', `(?:resistance|weakness|statistic):${SLUG}`,
]
/** The grammar as one regular expression's source. */
export const STAT_KEY = `^(?:pet:${SLUG}:)?(?:${STATS.join('|')})$`
const WHOLE = new RegExp(STAT_KEY)

export const isStatKey = (key) => typeof key === 'string' && WHOLE.test(key)

/** The key of a pet's stat: petStat('familiar', 'hp') is "pet:familiar:hp". */
export const petStat = (pet, stat) => `pet:${pet}:${stat}`

/**
 * What a key names: { pet, stat, of?, part? }, or null when it isn't one. `of` is the skill, attack, source, item or type; `part` the rank of
 * "spell-slots" or the spell of "uses".
 */
export function parseStatKey(key) {
  if (!isStatKey(key)) return null
  const [, pet = null, own] = key.match(/^(?:pet:([^:]+):)?(.+)$/)
  const at = own.indexOf(':')
  if (at < 0) return { pet, stat: own }
  const stat = own.slice(0, at)
  const of = own.slice(at + 1)
  if (stat !== 'spell-slots' && stat !== 'uses') return { pet, stat, of }
  const end = of.lastIndexOf(':')
  const part = of.slice(end + 1)
  return { pet, stat, of: of.slice(0, end), part: stat === 'spell-slots' ? Number(part) : part }
}
