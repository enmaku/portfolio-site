// The variant rules Settings lists, with the sentence under each name. Copy only, so a test can read it (#983).
// What each rule's slots are, and what turning it off does, is the engine's (engine/build/sources/variants.js).
export const RULES = [
  { key: 'abp', name: 'Automatic bonus progression', flag: 'abp',
    text: 'Potency, striking and resilient runes go away; their bonuses come with level instead. Property rune slots equal the automatic potency bonus.' },
  { key: 'freeArchetype', name: 'Free Archetype', flag: 'freeArchetype',
    text: 'An extra feat at 2nd level and every even level after, for archetype feats only.' },
  { key: 'ancestryParagon', name: 'Ancestry Paragon', flag: 'ancestryParagon',
    text: 'A second ancestry feat at 1st level, and one more at 3rd level and every fourth level after (3, 7, 11, 15, 19).' },
  { key: 'pwl', name: 'Proficiency without level', flag: 'addLevelToProficiency (off)',
    text: "Proficiency bonuses don't add your level: trained +2, expert +4, master +6, legendary +8." },
  // #673 (owner): Bulk house rules, off by default. Pathbuilder's export has no flag for them; they travel in CritCrafter's own format.
  { key: 'weightlessCoins', name: 'Weightless coins', flag: null,
    text: 'Coins count no Bulk, however many you carry.' },
  { key: 'noBulk', name: 'No bulk tracking', flag: null,
    text: "Bulk isn't tracked: you're never encumbered, there's no maximum, and the Gear tab shows no Bulk." },
]
