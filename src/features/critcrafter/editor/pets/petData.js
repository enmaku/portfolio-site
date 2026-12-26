// (#663, "What do pets look like in the desktop editor"). Toy pet catalogue: names are Player Core
// flavoured, every number and rules line is made up or paraphrased and unverified. Animal companions and familiars aren't here: theirs are
// the engine's (../../engine/pets). Imports nothing, so the toy store's
// engine can read it without an import cycle.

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
