// The sample characters behind the toy Library, as engine actions: real entries, a level 5 human wizard. 'levelup' has choices left
// open and picks planned ahead; 'import' stands for a Pathbuilder import. Saved characters replace them (#720).
const choose = (slot, value) => ({ type: 'choose', slot, value })
const picks = (list) => Object.entries(list).map(([slot, value]) => choose(slot, value))

const WIZARD = {
  ancestry: 'ancestry:human', heritage: 'heritage:versatile-human', background: 'background:scholar', class: 'class:wizard',
  'background#skill': 'occultism', 'granted:class:arcane-school': 'classFeature:school-of-civic-wizardry', 'granted:class:arcane-thesis': 'classFeature:improved-familiar-attunement',
  'boosts-1': { ancestry: ['int', 'con'], background: ['int'], backgroundFree: ['dex'], free: ['int', 'con', 'dex', 'wis'] },
  'skills:class': ['crafting', 'society', 'nature', 'religion', 'stealth', 'diplomacy'], 'languages:start': ['Draconic', 'Elven', 'Dwarven', 'Fey', 'Jotun'],
  'granted:heritage': 'feat:fleet', 'class-2': 'feat:conceal-spell', 'general-3': 'feat:toughness', 'skill-increase-3': 'medicine', 'skill-4': 'feat:battle-medicine',
}
// The wizard's spellbook by level, a spell copied from a scroll, and what is prepared today.
const spell = (name) => `spell:${name}`
const book = (level, names) => choose(`spells:class:wizard:${level}`, names.split(' ').map(spell))
const CANTRIPS = 'shield electric-arc detect-magic prestidigitation telekinetic-projectile'
const act = (type, more) => ({ type, source: 'class:wizard', ...more })
const SPELLS = [
  book(1, `${CANTRIPS} light daze message sigil read-aura grease sure-strike fear force-barrage mystic-armor hydraulic-push summon-construct`),
  book(2, 'breathe-fire gentle-landing'), book(3, 'invisibility translate revealing-light'), book(4, 'web dispel-magic'),
  act('learnSpell', { spell: spell('slow') }),
  ...CANTRIPS.split(' ').map((name) => act('setCantrip', { spell: spell(name) })),
  ...Object.entries({ 1: 'force-barrage grease mystic-armor', 2: 'revealing-light invisibility web' })
    .flatMap(([rank, names]) => names.split(' ').map((name) => act('prepare', { rank: Number(rank), spell: spell(name) }))),
]
const VARIANTS = [{ type: 'setVariant', key: 'freeArchetype', on: true }, { type: 'setVariant', key: 'ancestryParagon', on: true }]
const PARAGON = { 'archetype-2': 'feat:linguist-dedication', 'archetype-4': 'feat:spot-translate', 'ancestry-paragon-1': 'feat:cooperative-nature', 'ancestry-paragon-3': 'feat:general-training', 'granted:ancestry-paragon-3': 'feat:incredible-initiative' }
const DETAILS = { type: 'setDetails', name: 'Ysolde Vane', details: { player: 'D.', pronouns: 'she/her', age: '27', ethnicity: 'Taldan', nationality: 'Andoran', birthplace: 'Almas', appearance: "Ink-stained fingers, a scholar's satchel." } }
// What the samples keep on purpose: prerequisites the editor can't check, or that a sample doesn't meet.
const accept = (slots) => slots.map((slot) => ({ type: 'acknowledge', slot }))

export const SAMPLES = {
  new: [],
  levelup: [
    DETAILS, { type: 'setLevel', level: 5 }, ...VARIANTS,
    ...picks({
      ...WIZARD, ...PARAGON, 'ancestry-1': 'feat:natural-ambition', 'granted:ancestry-1': 'feat:reach-spell', 'skill-2': 'feat:assurance',
      'class-6': 'feat:medic-dedication', 'skill-6': 'feat:ward-medic', 'archetype-6': 'feat:scroll-trickster-dedication', 'general-7': 'feat:diehard', 'skill-increase-7': 'medicine', 'class-8': 'feat:doctors-visitation',
    }),
    ...SPELLS, book(5, 'fireball haste safe-passage'), act('prepare', { rank: 3, spell: spell('fireball') }),
    ...accept(['skill-2', 'skill-4', 'archetype-2', 'archetype-4', 'class-6', 'skill-6', 'archetype-6', 'class-8']),
  ],
  import: [
    DETAILS, { type: 'setLevel', level: 5 }, ...VARIANTS,
    ...picks({
      ...WIZARD, ...PARAGON, 'ancestry-1': 'feat:adapted-cantrip', 'skill-2': 'feat:additional-lore', 'skill-2#lore': 'Engineering Lore', 'ancestry-5': 'feat:clever-improviser',
      'boosts-5': { free: ['int', 'con', 'dex', 'wis'] }, 'skill-increase-5': 'medicine',
      'skill-4': { name: 'Impulse Junkie (Rage of Elements)', unsupported: { kind: 'feat', category: 'Skill Feat', level: 4 } },
    }),
    ...SPELLS, book(5, 'fireball haste safe-passage'),
    ...accept(['ancestry-1', 'archetype-2', 'archetype-4']),
  ],
}
/** The import whose background boosts Pathbuilder got wrong: left empty, to enter again. */
export const WITHOUT_BACKGROUND_BOOSTS = [choose('boosts-1', { ...WIZARD['boosts-1'], background: [], backgroundFree: [] })]
export const GUESSED = ['skill-increase-3', 'skill-increase-5']
