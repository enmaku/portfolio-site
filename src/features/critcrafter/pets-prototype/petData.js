// PROTOTYPE, THROWAWAY (#663, "What do pets look like in the desktop editor"). Toy pet catalogue: names are Player Core
// flavoured, every number and rules line is made up or paraphrased and unverified. Imports nothing, so the toy store's
// engine can read it without an import cycle.

export const ANIMALS = {
  Wolf: { size: 'Small', hp: 6, str: 2, dex: 3, con: 2, wis: 1, attack: 'Jaws', die: 8, type: 'P', speed: 40, senses: 'low-light vision, scent 30 ft', support: 'Your wolf tears tendons: a creature you hit is off-guard until your next turn.', maneuver: 'Knockdown' },
  Bear: { size: 'Small', hp: 8, str: 3, dex: 2, con: 2, wis: 1, attack: 'Jaws', die: 8, type: 'P', speed: 35, senses: 'low-light vision, scent 30 ft', support: 'Your bear mauls: your Strikes deal 1d8 extra slashing damage (2d8 at 11th).', maneuver: 'Bear Hug' },
  Bird: { size: 'Small', hp: 4, str: 2, dex: 3, con: 1, wis: 2, attack: 'Beak', die: 6, type: 'P', speed: 10, fly: 60, senses: 'low-light vision', support: 'Your bird pecks at eyes: a creature you hit takes 1d4 persistent bleed.', maneuver: 'Flyby Attack' },
  Horse: { size: 'Medium or Large', hp: 8, str: 3, dex: 2, con: 2, wis: 1, attack: 'Hoof', die: 6, type: 'B', speed: 40, senses: 'low-light vision, scent 30 ft', support: 'Your horse adds momentum: +2 circumstance to damage with a Strike after you moved.', maneuver: 'Gallop', mount: true },
  Cat: { size: 'Small', hp: 4, str: 2, dex: 3, con: 1, wis: 2, attack: 'Jaws', die: 6, type: 'P', speed: 35, senses: 'low-light vision, scent 30 ft', support: 'Your cat throws foes off balance: a creature you hit is off-guard against your next attack.', maneuver: 'Cat Pounce' },
  Snake: { size: 'Small', hp: 6, str: 2, dex: 3, con: 2, wis: 1, attack: 'Jaws', die: 6, type: 'P', speed: 20, climb: 20, swim: 20, senses: 'scent 30 ft', support: 'Your snake holds a foe: a creature you hit is off-guard and takes −10 ft to its Speeds.', maneuver: 'Constrict' },
}

export const INCREDIBLE = {
  Nimble: { text: 'Dexterity +1, Strength +0 extra; AC +1 from agility (toy); expert in Acrobatics; attacks gain finesse.', dex: 1, ac: 1 },
  Savage: { text: 'Strength +1; damage dice grow one step; expert in Athletics; size grows by one.', str: 1, dmg: 2 },
  Indomitable: { text: 'Constitution +1; +2 AC; resistance 2 to physical damage (toy).', con: 1, ac: 2 },
}

export const SPECIALIZATIONS = {
  Ambusher: 'Expert in Stealth; ambushes from cover (toy text).',
  Bully: 'Expert in Athletics and Intimidation; shoves and trips better (toy).',
  Daredevil: 'Deny Advantage; expert in Acrobatics (toy).',
  Racer: '+10 ft Speed; expert in Fortitude (toy).',
  Tracker: 'Moves at full Speed while tracking; expert in Survival (toy).',
  Wrecker: 'Ignores some hardness; expert in Athletics (toy).',
}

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
