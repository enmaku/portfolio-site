// (#663, "What do pets look like in the desktop editor"). Toy pet catalogue: names are Player Core
// flavoured, every number and rules line is made up or paraphrased and unverified. Animal companions aren't here: theirs are
// the engine's (../../engine/pets). Imports nothing, so the toy store's
// engine can read it without an import cycle.

// Familiar abilities. `pick` names a sub-choice the ability needs. Master abilities change what the master can do.
export const FAMILIAR_ABILITIES = [
  { name: 'Amphibious', kind: 'familiar', fx: 'Breathes water and air; swim 25 ft.' },
  { name: 'Burrower', kind: 'familiar', fx: 'Burrow 5 ft.' },
  { name: 'Climber', kind: 'familiar', fx: 'Climb 25 ft.' },
  { name: 'Darkvision', kind: 'familiar', fx: 'Sees in darkness.' },
  { name: 'Fast Movement', kind: 'familiar', fx: 'One of its Speeds rises to 40 ft.', pick: 'speed' },
  { name: 'Flier', kind: 'familiar', fx: 'Fly 25 ft.' },
  { name: 'Manual Dexterity', kind: 'familiar', fx: 'Uses up to two limbs as hands for manipulate actions.' },
  { name: 'Resistance', kind: 'familiar', fx: 'Resistance equal to half your level against two damage types.', pick: 'resist' },
  { name: 'Skilled', kind: 'familiar', fx: 'Adds your level plus your casting attribute to one skill.', pick: 'skill' },
  { name: 'Speech', kind: 'familiar', fx: 'Speaks one language you know.' },
  { name: 'Tough', kind: 'familiar', fx: '+2 HP per level.' },
  { name: 'Cantrip Connection', kind: 'master', fx: 'Prepare one extra cantrip (prepared caster).' },
  { name: 'Familiar Focus', kind: 'master', fx: 'Once a day, the familiar spends 2 actions to restore 1 focus point.' },
  { name: 'Spell Battery', kind: 'master', fx: 'One extra spell slot, at least 3 ranks below your highest.' },
  { name: 'Spell Delivery', kind: 'master', fx: 'The familiar delivers your touch spells.' },
  { name: 'Lifelink', kind: 'master', fx: 'Take damage meant for the familiar.' },
]
export const FA_BY = Object.fromEntries(FAMILIAR_ABILITIES.map((a) => [a.name, a]))
export const DAMAGE_TYPES = ['acid', 'cold', 'electricity', 'fire', 'sonic', 'poison', 'vitality', 'void']
export const FAMILIAR_FORMS = ['Cat', 'Raven', 'Toad', 'Bat', 'Snake', 'Owl', 'Rat']

export const EIDOLON_TYPES = {
  Dragon: { presets: { Brazen: { str: 4, dex: 2, con: 3, ac: 3 }, Slinking: { str: 2, dex: 4, con: 3, ac: 2 } }, attack: 'Jaws', alt: 'Claw', tradition: 'arcane', text: 'Draconic eidolon: breath and flight (toy).' },
  Angel: { presets: { Brazen: { str: 4, dex: 1, con: 2, ac: 3 }, Slinking: { str: 1, dex: 4, con: 2, ac: 2 } }, attack: 'Holy Fist', alt: 'Wing', tradition: 'divine', text: 'Celestial eidolon: angelic aura (toy).' },
  Beast: { presets: { Brazen: { str: 4, dex: 2, con: 2, ac: 2 }, Slinking: { str: 2, dex: 4, con: 2, ac: 1 } }, attack: 'Jaws', alt: 'Claw', tradition: 'primal', text: 'Primal beast: beast\'s charge (toy).' },
  Fey: { presets: { Brazen: { str: 3, dex: 2, con: 2, ac: 2 }, Slinking: { str: 1, dex: 4, con: 2, ac: 2 } }, attack: 'Thorn', alt: 'Touch', tradition: 'primal', text: 'Fey eidolon: fey gift spells (toy).' },
  Plant: { presets: { Brazen: { str: 4, dex: 1, con: 3, ac: 3 }, Slinking: { str: 2, dex: 3, con: 3, ac: 2 } }, attack: 'Vine', alt: 'Branch', tradition: 'primal', text: 'Plant eidolon: tendrils (toy).' },
  Undead: { presets: { Brazen: { str: 4, dex: 2, con: 3, ac: 2 }, Slinking: { str: 2, dex: 4, con: 3, ac: 1 } }, attack: 'Jaws', alt: 'Claw', tradition: 'divine', text: 'Undead eidolon: void healing (toy).' },
}
export const EVOLUTION_FEATS = ['Glider Form', 'Ranged Combatant', 'Advanced Weaponry', 'Amphibious Form', 'Expanded Senses', 'Alacritous Action', 'Hulking Size']

export const FOLLOWER_TYPES = ['Soldier', 'Archer', 'Scout', 'Medic', 'Spellcaster']
