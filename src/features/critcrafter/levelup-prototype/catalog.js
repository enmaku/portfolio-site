// PROTOTYPE, THROWAWAY (#664 level-up and creation flow). A feat catalogue the size of the real one (about 3,000
// entries) so the picker's search, filters and speed can be judged. A few dozen entries are hand-written toy versions of
// real feat names (with made-up prerequisites that make chains); everything else is GENERATED filler with fake names.
// Nothing here is verified PF2e content.

const P = {
  feat: (feat) => ({ feat }),
  skill: (skill, rank = 2) => ({ skill, rank }),
  anySkill: (skills, rank = 2) => ({ anySkill: skills, rank }),
  abil: (abil, mod) => ({ abil, mod }),
  text: (text) => ({ text }),
}
export { P as PRE }

let n = 0
const F = (name, cat, lvl, extra = {}) => ({ id: 'f' + n++, name, cat, lvl, traits: [], pre: [], src: 'PC1', fx: '', ...extra })

// Hand-written core: the toy wizard's real-ish options and the chains the demo breaks.
const CORE = [
  // Human ancestry feats
  F('Adapted Cantrip', 'ancestry', 1, { anc: 'Human', traits: ['Human'], fx: 'Learn a cantrip from another tradition.' }),
  F('Natural Ambition', 'ancestry', 1, { anc: 'Human', traits: ['Human'], fx: 'Gain a 1st-level class feat.', grants: { cat: 'class-feat', label: 'Class feat (Natural Ambition)' } }),
  F('General Training', 'ancestry', 1, { anc: 'Human', traits: ['Human'], fx: 'Gain a 1st-level general feat.', grants: { cat: 'general-feat', label: 'General feat (General Training)' } }),
  F('Cooperative Nature', 'ancestry', 1, { anc: 'Human', traits: ['Human'], fx: '+4 to Aid checks.' }),
  F('Clever Improviser', 'ancestry', 1, { anc: 'Human', traits: ['Human'], fx: 'Untrained checks improve.' }),
  F('Multitalented', 'ancestry', 9, { anc: 'Human', traits: ['Human'], fx: 'Gain a 2nd-level multiclass dedication feat.', pre: [P.text('You meet the dedication\'s prerequisites')] }),
  // Elf and Dwarf, so changing ancestry has something to break
  F('Elven Lore', 'ancestry', 1, { anc: 'Elf', traits: ['Elf'], fx: 'Trained in Arcana and Nature.' }),
  F('Otherworldly Magic', 'ancestry', 1, { anc: 'Elf', traits: ['Elf'], fx: 'An arcane cantrip as an innate spell.' }),
  F('Dwarven Lore', 'ancestry', 1, { anc: 'Dwarf', traits: ['Dwarf'], fx: 'Trained in Crafting and Religion.' }),
  // Wizard class feats
  F('Reach Spell', 'class', 1, { cls: 'Wizard', traits: ['Wizard', 'Concentrate', 'Spellshape'], fx: 'Increase a spell\'s range by 30 feet.' }),
  F('Widen Spell', 'class', 1, { cls: 'Wizard', traits: ['Wizard', 'Manipulate', 'Spellshape'], fx: 'Increase an area spell\'s size.' }),
  F('Counterspell', 'class', 1, { cls: 'Wizard', traits: ['Wizard', 'Abjuration'], fx: 'Reaction: counteract a spell you have prepared.' }),
  F('Conceal Spell', 'class', 2, { cls: 'Wizard', traits: ['Wizard', 'Concentrate', 'Spellshape'], fx: 'Hide that you are casting.' }),
  F('Steady Spellcasting', 'class', 4, { cls: 'Wizard', traits: ['Wizard'], fx: 'Reaction: keep a disrupted spell.' }),
  F('Spell Penetration', 'class', 6, { cls: 'Wizard', traits: ['Wizard'], fx: 'Targets take -1 on saves against your spells.' }),
  F('Bond Conservation', 'class', 8, { cls: 'Wizard', traits: ['Wizard', 'Spellshape'], fx: 'Drain your bonded item again.' }),
  F('Scroll Savant', 'class', 10, { cls: 'Wizard', traits: ['Wizard'], fx: 'Make two scrolls each day.', pre: [P.skill('Crafting', 4)] }),
  F('Quickened Casting', 'class', 10, { cls: 'Wizard', traits: ['Wizard', 'Concentrate', 'Spellshape'], fx: 'Cast a cantrip faster once a day.' }),
  F('Clever Counterspell', 'class', 12, { cls: 'Wizard', traits: ['Wizard'], fx: 'Counterspell with a different spell.', pre: [P.feat('Counterspell'), P.feat('Quick Recognition')] }),
  F('Effortless Concentration', 'class', 16, { cls: 'Wizard', traits: ['Wizard'], fx: 'Sustain a spell for free.' }),
  F('Spell Combination', 'class', 20, { cls: 'Wizard', traits: ['Wizard'], fx: 'Combine two spells in one slot.' }),
  // Fighter class feats, so changing class has something to show
  F('Power Attack', 'class', 1, { cls: 'Fighter', traits: ['Fighter', 'Flourish'], fx: 'A heavy Strike.' }),
  F('Sudden Charge', 'class', 1, { cls: 'Fighter', traits: ['Fighter', 'Flourish', 'Open'], fx: 'Stride twice and Strike.' }),
  F('Reactive Shield', 'class', 1, { cls: 'Fighter', traits: ['Fighter'], fx: 'Raise a Shield as a reaction.' }),
  // Archetypes: dedications and feats that need them
  F('Fighter Dedication', 'archetype', 2, { traits: ['Archetype', 'Dedication', 'Multiclass'], fx: 'Trained in martial weapons; a 1st-level fighter feat.', pre: [P.abil('Str', 2), P.abil('Dex', 2)] }),
  F('Opportunist', 'archetype', 4, { traits: ['Archetype'], fx: 'Gain Reactive Strike.', pre: [P.feat('Fighter Dedication')] }),
  F('Medic Dedication', 'archetype', 2, { traits: ['Archetype', 'Dedication'], fx: 'Expert in Medicine; Battle Medicine heals more.', pre: [P.feat('Battle Medicine')] }),
  F("Doctor's Visitation", 'archetype', 4, { traits: ['Archetype', 'Flourish'], fx: 'Stride, then Battle Medicine.', pre: [P.feat('Medic Dedication')] }),
  // #675: archetypes for the Free Archetype slots (toy prerequisites)
  F('Linguist Dedication', 'archetype', 2, { traits: ['Archetype', 'Dedication'], fx: 'Learn two languages; decipher writing faster.', pre: [P.abil('Int', 2)] }),
  F('Spot Translate', 'archetype', 4, { traits: ['Archetype'], fx: 'Translate for allies as a reaction.', pre: [P.feat('Linguist Dedication')] }),
  F('Scroll Trickster Dedication', 'archetype', 2, { traits: ['Archetype', 'Dedication'], fx: 'Use scrolls of any tradition.', pre: [P.skill('Arcana')] }),
  F('Basic Scroll Cache', 'archetype', 6, { traits: ['Archetype'], fx: 'A free scroll each day.', pre: [P.feat('Scroll Trickster Dedication')] }),
  F('Treat Condition', 'archetype', 4, { traits: ['Archetype', 'Healing'], fx: 'Reduce a condition with Medicine.', pre: [P.feat('Medic Dedication')] }),
  // Skill feats
  F('Assurance', 'skill', 1, { traits: ['General', 'Skill', 'Fortune'], fx: 'Take a fixed result.', pre: [P.anySkill(['any skill'])] }),
  F('Battle Medicine', 'skill', 1, { traits: ['General', 'Skill', 'Healing', 'Manipulate'], fx: 'Treat Wounds in combat.', pre: [P.skill('Medicine')] }),
  F('Continual Recovery', 'skill', 2, { traits: ['General', 'Skill'], fx: 'Treat Wounds again after 10 minutes.', pre: [P.skill('Medicine', 4)] }),
  F('Ward Medic', 'skill', 2, { traits: ['General', 'Skill'], fx: 'Treat more creatures at once.', pre: [P.skill('Medicine', 4)] }),
  F('Dubious Knowledge', 'skill', 1, { traits: ['General', 'Skill'], fx: 'Learn something on a failed Recall Knowledge.', pre: [P.anySkill(['Arcana', 'Nature', 'Occultism', 'Religion', 'Society'])] }),
  F('Hobnobber', 'skill', 1, { traits: ['General', 'Skill'], fx: 'Gather Information faster.', pre: [P.skill('Diplomacy')] }),
  F('Student of the Canon', 'skill', 1, { traits: ['General', 'Skill'], fx: 'Know more about religions.', pre: [P.text('A deity grants you a boon')] }),
  F('Recognize Spell', 'skill', 1, { traits: ['General', 'Skill', 'Secret'], fx: 'Identify a spell as a reaction.', pre: [P.anySkill(['Arcana', 'Nature', 'Occultism', 'Religion'])] }),
  F('Arcane Sense', 'skill', 1, { traits: ['General', 'Skill'], fx: 'Cast Detect Magic at will.', pre: [P.skill('Arcana')] }),
  F('Magical Shorthand', 'skill', 2, { traits: ['General', 'Skill'], fx: 'Learn spells faster.', pre: [P.anySkill(['Arcana', 'Nature', 'Occultism', 'Religion'], 4)] }),
  F('Quick Recognition', 'skill', 7, { traits: ['General', 'Skill'], fx: 'Recognize Spell as a free action.', pre: [P.anySkill(['Arcana', 'Nature', 'Occultism', 'Religion'], 6), P.feat('Recognize Spell')] }),
  // General feats (with a three-step toy chain: Toughness -> Diehard -> Numb to Death)
  F('Toughness', 'general', 1, { traits: ['General'], fx: '+1 max HP per level.' }),
  F('Fleet', 'general', 1, { traits: ['General'], fx: '+5 feet Speed.' }),
  F('Diehard', 'general', 1, { traits: ['General'], fx: 'Die at dying 5.', pre: [P.feat('Toughness')] }),
  F('Numb to Death', 'general', 7, { traits: ['General'], fx: 'Regain HP when you recover from dying.', pre: [P.feat('Diehard')] }),
  F('Incredible Initiative', 'general', 1, { traits: ['General'], fx: '+2 to initiative.' }),
  F('Canny Acumen', 'general', 1, { traits: ['General'], fx: 'Expert in a save or Perception.' }),
  F('Untrained Improvisation', 'general', 3, { traits: ['General'], fx: 'Better untrained checks.' }),
  F('Ancestral Paragon', 'general', 3, { traits: ['General'], fx: 'Gain a 1st-level ancestry feat.' }),
]

// ---------- generated filler (fake names) ----------
let seed = 664
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
const pick = (a) => a[Math.floor(rnd() * a.length)]
const ADJ = ['Arcane', 'Swift', 'Hidden', 'Iron', 'Echoing', 'Bright', 'Grim', 'Patient', 'Wild', 'Silent', 'Burning', 'Frozen', 'Hollow', 'Lucky', 'Stalwart', 'Clever', 'Distant', 'Vivid', 'Cunning', 'Restless', 'Gilded', 'Feral', 'Serene', 'Tidal', 'Ashen', 'Verdant', 'Storm', 'Shadow', 'Radiant', 'Crimson']
const NOUN = ['Ward', 'Step', 'Strike', 'Focus', 'Recovery', 'Insight', 'Stance', 'Reflex', 'Gambit', 'Veil', 'Surge', 'Mantle', 'Edge', 'Pact', 'Resolve', 'Glance', 'Cadence', 'Bulwark', 'Lunge', 'Whisper', 'Grasp', 'Spark', 'Harmony', 'Tactic', 'Rebuke', 'Momentum', 'Lore', 'Hand', 'Shift', 'Echo']
const CLASSES = ['Alchemist', 'Barbarian', 'Bard', 'Champion', 'Cleric', 'Druid', 'Fighter', 'Investigator', 'Kineticist', 'Monk', 'Oracle', 'Ranger', 'Rogue', 'Sorcerer', 'Summoner', 'Swashbuckler', 'Witch', 'Wizard', 'Animist', 'Exemplar']
const ANCESTRIES = ['Human', 'Elf', 'Dwarf', 'Gnome', 'Goblin', 'Halfling', 'Leshy', 'Orc', 'Catfolk', 'Kobold', 'Ratfolk', 'Tengu', 'Kholo', 'Tripkee', 'Lizardfolk', 'Minotaur', 'Centaur', 'Fetchling', 'Yaksha', 'Nephilim']
const TRAITS = ['Concentrate', 'Manipulate', 'Flourish', 'Fortune', 'Healing', 'Mental', 'Move', 'Press', 'Stance', 'Spellshape', 'Visual', 'Auditory', 'Emotion', 'Exploration', 'Downtime', 'Secret']
const SK = ['Acrobatics', 'Arcana', 'Athletics', 'Crafting', 'Deception', 'Diplomacy', 'Intimidation', 'Medicine', 'Nature', 'Occultism', 'Performance', 'Religion', 'Society', 'Stealth', 'Survival', 'Thievery']
const ARCH = ['Acrobat', 'Archaeologist', 'Archer', 'Assassin', 'Bastion', 'Beastmaster', 'Blessed One', 'Bounty Hunter', 'Cavalier', 'Celebrity', 'Dandy', 'Dragon Disciple', 'Duelist', 'Eldritch Archer', 'Familiar Master', 'Gladiator', 'Herbalist', 'Horizon Walker', 'Loremaster', 'Marshal', 'Martial Artist', 'Mauler', 'Pirate', 'Poisoner', 'Ritualist', 'Scout', 'Scrounger', 'Sentinel', 'Shadowdancer', 'Snarecrafter', 'Talisman Dabbler', 'Vigilante', 'Viking', 'Weapon Improviser']
const used = new Set(CORE.map((f) => f.name))
const FORMS = [(a, b, c) => `${a} ${c}`, (a, b, c) => `${a} ${b} ${c}`, (a, b, c) => `Greater ${a} ${c}`, (a, b, c) => `${c} of the ${b} Path`, (a, b, c) => `${a} ${c} Mastery`]
const fake = (prefix = '') => { for (;;) { const nm = prefix + pick(FORMS)(pick(ADJ), pick(ADJ), pick(NOUN)); if (!used.has(nm)) { used.add(nm); return nm } } }
const lvlOf = (max, even) => { const l = 1 + Math.floor(rnd() * rnd() * max); return even && l > 1 && l % 2 ? l + 1 : l }
const src = () => pick(['PC1', 'PC1', 'PC2', 'PC2', 'GMC'])
const traits = (base) => [...base, ...(rnd() < 0.6 ? [pick(TRAITS)] : []), ...(rnd() < 0.2 ? [pick(TRAITS)] : [])].filter((t, i, a) => a.indexOf(t) === i)
function prereqs(pool) {
  const r = rnd()
  if (r < 0.5) return []
  if (r < 0.65) return [P.skill(pick(SK), pick([2, 2, 4, 6]))]
  if (r < 0.75) return [P.abil(pick(['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']), pick([2, 3]))]
  if (r < 0.85 && pool.length) return [P.feat(pick(pool).name)]
  return [P.text(pick(['You follow a deity', 'You have a familiar', 'Ability to cast focus spells', 'You worship a good-aligned deity', 'You belong to an order', 'Trained in a martial weapon', 'You have a spellbook', 'Member of a guild']))]
}
const GEN = []
for (const cls of CLASSES) {
  const pool = []
  for (let i = 0; i < 55; i++) { const f = F(fake(), 'class', lvlOf(20, true), { cls, traits: traits([cls]), src: src(), generated: true }); f.pre = prereqs(pool); pool.push(f); GEN.push(f) }
}
for (const anc of ANCESTRIES) {
  const pool = []
  for (let i = 0; i < 45; i++) { const f = F(fake(anc + ' '), 'ancestry', pick([1, 1, 1, 5, 5, 9, 13, 17]), { anc, traits: traits([anc]), src: src(), generated: true }); f.pre = prereqs(pool); pool.push(f); GEN.push(f) }
}
for (const a of ARCH) {
  const ded = F(`${a} Dedication`, 'archetype', 2, { traits: ['Archetype', 'Dedication'], src: src(), generated: true, pre: prereqs([]) })
  GEN.push(ded)
  for (let i = 0; i < 9; i++) GEN.push(F(fake(), 'archetype', pick([4, 4, 6, 6, 8, 10, 12, 14]), { traits: traits(['Archetype']), src: src(), generated: true, pre: [P.feat(ded.name)] }))
}
{
  const pool = []
  for (let i = 0; i < 360; i++) { const f = F(fake(), 'skill', lvlOf(16, false), { traits: traits(['General', 'Skill']), src: src(), generated: true }); f.pre = rnd() < 0.85 ? [P.skill(pick(SK), pick([2, 2, 2, 4, 6]))] : prereqs(pool); pool.push(f); GEN.push(f) }
  for (let i = 0; i < 140; i++) { const f = F(fake(), 'general', lvlOf(19, false), { traits: traits(['General']), src: src(), generated: true }); f.pre = prereqs(pool); pool.push(f); GEN.push(f) }
}
for (const f of GEN) f.fx = 'Generated filler entry (fake name and text) so the catalogue is the size of the real one.'

export const FEATS = [...CORE, ...GEN]
export const BY_NAME = Object.fromEntries(FEATS.map((f) => [f.name, f]))
export const SKILL_LIST = SK
export const ALL_TRAITS = [...new Set(FEATS.flatMap((f) => f.traits))].sort()

// Non-feat picks (ancestry, heritage, background, class), small lists with a short blurb each.
export const PICKS = {
  ancestry: ANCESTRIES.map((name) => ({ name, fx: name === 'Human' ? '8 HP, 25 ft, two free boosts.' : 'Toy entry.' })),
  heritage: [
    { name: 'Versatile Human', anc: 'Human', fx: 'Gain a 1st-level general feat.', grants: { cat: 'general-feat', label: 'General feat (Versatile Human)' } },
    { name: 'Skilled Human', anc: 'Human', fx: 'Trained in one more skill.' },
    { name: 'Wintertouched Human', anc: 'Human', fx: 'Cold resistance.' },
    { name: 'Ancient Elf', anc: 'Elf', fx: 'A multiclass dedication at level 1.' },
    { name: 'Woodland Elf', anc: 'Elf', fx: 'Climb faster.' },
    { name: 'Rock Dwarf', anc: 'Dwarf', fx: 'Hard to shove.' },
    { name: 'Forge Dwarf', anc: 'Dwarf', fx: 'Fire resistance.' },
  ],
  background: ['Scholar', 'Acolyte', 'Field Medic', 'Criminal', 'Merchant', 'Noble', 'Sailor', 'Hunter', 'Farmhand', 'Guard', 'Herbalist', 'Artisan', 'Entertainer', 'Gladiator', 'Nomad', 'Scout'].map((name) => ({ name, fx: name === 'Field Medic' ? 'Trained in Medicine; Battle Medicine.' : name === 'Scholar' ? 'Trained in Arcana; Assurance.' : 'Toy entry.' })),
  class: CLASSES.map((name) => ({ name, fx: name === 'Wizard' ? 'Prepared arcane caster. Class feats at 2, 4, 6...' : 'Toy entry.' })),
}
export { CLASSES, ANCESTRIES }

// What a level brings besides choices (toy wizard progression), for the level-up summary.
export const FEATURES = {
  1: ['Arcane spellcasting', 'Arcane school', 'Arcane bond', 'Arcane thesis'],
  2: [], 3: ['2nd-rank spells', 'Reflex: expert'], 4: [], 5: ['3rd-rank spells', 'Perception: expert'], 6: [], 7: ['4th-rank spells', 'Expert spellcaster'], 8: [],
  9: ['5th-rank spells', 'Magical fortitude'], 10: [], 11: ['6th-rank spells', 'Wizard weapon expertise'], 12: [], 13: ['7th-rank spells', 'Defensive robes', 'Weapon specialization'],
  14: [], 15: ['8th-rank spells', 'Master spellcaster'], 16: [], 17: ['9th-rank spells', 'Prodigious will'], 18: [], 19: ['Archwizard\'s spellcraft', 'Legendary spellcaster'], 20: [],
}
