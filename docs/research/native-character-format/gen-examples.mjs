// Generates the worked examples for research ticket #681 and validates them against the draft schema.
// Usage (from the scratch dir): node gen-examples.mjs <variants-5-free-archetype-level10.json from research/pathbuilder-probe-captures> <out dir> <schema path> <a node_modules dir with ajv and ajv-formats>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'

const [, , capturePath, outDir, schemaPath, nodeModules] = process.argv
const require = createRequire(path.join(nodeModules, 'x.js'))
const Ajv2020 = require('ajv/dist/2020').default
const addFormats = require('ajv-formats')

// RFC 8785 (JCS) for our data: objects with sorted keys, no floats inside `choices`, JSON.stringify for strings.
const canon = (v) => Array.isArray(v) ? `[${v.map(canon).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
  : JSON.stringify(v)
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const choicesHash = (c) => 'sha256:' + sha(canon(c))

const L = (label, amount, type) => ({ label, amount, type })
const stat = (...lines) => ({ value: lines.reduce((t, l) => t + l.amount, 0), breakdown: lines })
const ref = (id, name, extra = {}) => ({ id, name, ...extra })
const SKILLS = { acrobatics: 'dex', arcana: 'int', athletics: 'str', crafting: 'int', deception: 'cha', diplomacy: 'cha', intimidation: 'cha', medicine: 'wis', nature: 'wis', occultism: 'int', performance: 'cha', religion: 'wis', society: 'int', stealth: 'dex', survival: 'wis', thievery: 'dex' }
const NAME = (s) => s.startsWith('lore:') ? `${s.slice(5)} Lore` : s[0].toUpperCase() + s.slice(1)
const RANKS = { 0: 'U', 2: 'T', 4: 'E', 6: 'M', 8: 'L' }
const RANKNAME = { 2: 'Trained', 4: 'Expert', 6: 'Master', 8: 'Legendary' }
const ABN = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
// Remaster: untrained adds no level.
function profStat(mod, abil, rank, level, extra = []) {
  const lines = [L(ABN[abil], mod, 'ability')]
  if (rank) lines.push(L('Level', level, 'level'), L(RANKNAME[rank], rank, 'proficiency'))
  else lines.push(L('Untrained', 0, 'proficiency'))
  return stat(...lines, ...extra)
}
function skillsBlock(mods, ranks, level, lores = []) {
  return [...Object.keys(SKILLS), ...lores].map((id) => {
    const abil = id.startsWith('lore:') ? 'int' : SKILLS[id]
    const r = ranks[id] || 0
    return { id, name: NAME(id), rank: RANKS[r], bonus: profStat(mods[abil], abil, r, level) }
  })
}

/* ======================= Example 1: from a real Pathbuilder capture ======================= */
const capture = JSON.parse(fs.readFileSync(capturePath, 'utf8'))
const b = capture.build
const lvl = b.level
const mods1 = Object.fromEntries(Object.entries(b.abilities).filter(([k]) => k.length === 3).map(([k, v]) => [k, Math.floor((v - 10) / 2)]))

const choices1 = {
  level: lvl,
  variants: { abp: false, freeArchetype: true, ancestryParagon: false, proficiencyWithoutLevel: false },
  slots: [
    { id: 'ancestry', level: 1, kind: 'pick', value: ref('ancestry:human', 'Human'), imported: true },
    { id: 'background', level: 1, kind: 'pick', value: ref('background:barkeep', 'Barkeep'), imported: true },
    { id: 'class', level: 1, kind: 'pick', value: ref('class:fighter', 'Fighter'), imported: true },
    { id: 'boosts-1', level: 1, kind: 'boosts', value: { ancestry: ['str', 'dex'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: [] }, imported: { confidence: 'exact', note: 'From abilities.breakdown; the four free boosts were never chosen in Pathbuilder.' } },
    { id: 'archetype-2', level: 2, kind: 'feat', value: ref('feat:archer-dedication', 'Archer Dedication'), imported: { confidence: 'exact', note: "Slot key 'Free Archetype 2'." } },
  ],
  spellcasting: { sources: [] },
  inventory: {
    items: [
      { uid: 'i1', item: ref('item:longsword', 'Longsword'), qty: 1, in: null, runes: { potency: 1, striking: 1, property: [] }, imported: true },
      { uid: 'i2', item: ref('item:breastplate', 'Breastplate'), qty: 1, in: null, worn: true, runes: { potency: 1, resilient: 1, property: [] }, imported: true },
    ],
    money: { pp: b.money.pp, gp: b.money.gp, sp: b.money.sp, cp: b.money.cp },
  },
  pets: [],
  modifiers: [],
  baselines: [],
}
// Numbers by the published rules (Player Core). Checked against the totals the export itself carries.
const prof = b.proficiencies
const acStat = stat(L('Base', 10, 'base'), L('Dexterity (capped at +1 by Breastplate)', 1, 'ability'), L('Level', lvl, 'level'), L('Trained (medium armor)', 2, 'proficiency'), L('Breastplate', 4, 'item'), L('+1 armor potency rune', 1, 'item'))
// item bonuses do not stack: Breastplate item bonus 4 and potency 1 are one item bonus of 5 in the rules; shown as two lines of the same item as the viewer does.
const save = (id, abil, r) => ({ id, rank: RANKS[r], bonus: stat(L(ABN[abil], mods1[abil], 'ability'), L('Level', lvl, 'level'), L(RANKNAME[r], r, 'proficiency'), L('Resilient rune (Breastplate)', 1, 'item')) })
const sheet1 = {
  level: lvl,
  classLine: 'Fighter (Archer)',
  size: 'Medium',
  abilities: ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((id) => ({ id, mod: mods1[id] })),
  hp: stat(L('Ancestry (Human)', b.attributes.ancestryhp, 'base'), L(`Class (${b.attributes.classhp} + Con ${mods1.con}) × level ${lvl}`, (b.attributes.classhp + mods1.con) * lvl, 'base')),
  ac: acStat,
  shield: null,
  perception: profStat(mods1.wis, 'wis', prof.perception, lvl),
  initiative: profStat(mods1.wis, 'wis', prof.perception, lvl),
  classDc: stat(L('Base', 10, 'base'), L('Strength', mods1.str, 'ability'), L('Level', lvl, 'level'), L('Trained', prof.classDC, 'proficiency')),
  saves: [save('fortitude', 'con', prof.fortitude), save('reflex', 'dex', prof.reflex), save('will', 'wis', prof.will)],
  skills: skillsBlock(mods1, { diplomacy: 2, 'lore:Alcohol': 2 }, lvl, ['lore:Alcohol']),
  strikes: [{
    item: 'i1', name: '+1 striking longsword', traits: ['versatile P'],
    attack: stat(L('Strength', mods1.str, 'ability'), L('Level', lvl, 'level'), L('Expert (martial weapons)', prof.martial, 'proficiency'), L('+1 weapon potency rune', 1, 'item')),
    damage: { dice: '2d8 S', bonus: stat(L('Strength', mods1.str, 'ability'), L('Weapon specialization (expert)', 2, 'untyped')) },
  }],
  spellcasting: [],
  focus: null,
  speeds: [{ type: 'land', value: stat(L('Human', 25, 'base')) }],
  senses: [],
  languages: ['Common'],
  resistances: [], weaknesses: [], immunities: [],
  bulk: { total: 3, encumberedAt: 5 + mods1.str, max: 10 + mods1.str },
  invested: 0,
  pets: [],
}
if (sheet1.ac.value !== b.acTotal.acTotal) throw new Error(`AC ${sheet1.ac.value} vs export ${b.acTotal.acTotal}`)
if (sheet1.strikes[0].attack.value !== b.weapons[0].attack) throw new Error('attack mismatch')
if (sheet1.strikes[0].damage.bonus.value !== b.weapons[0].damageBonus) throw new Error('damage mismatch')

const ex1 = {
  $schema: 'https://github.com/enmaku/portfolio-site/blob/main/docs/critcrafter/character-format/critcrafter-character.schema.json',
  format: 'critcrafter-character',
  schemaVersion: 1,
  id: '0b6f3c4e-8d1a-4f63-9a52-1c7e2b9d4a10',
  rules: { bundle: '2026.12.23' },
  meta: { name: b.name, createdAt: '2026-12-23T18:00:00Z', updatedAt: '2026-12-23T18:00:00Z', generator: { app: 'CritCrafter Desktop (worked example, hand-built)', version: '0.0.0' } },
  details: {},
  choices: choices1,
  import: {
    source: 'pathbuilder',
    importedAt: '2026-12-23T18:00:00Z',
    differences: [
      { what: 'save:fortitude', level: 'difference', engine: 18, imported: 19, note: "The export carries a stale ABP Potency Bonus beside the resilient item bonus on every save, with no other ABP sign: Pathbuilder's bug after ABP was turned off. ABP imported as off; the extra +1 is ignored (rules win)." },
      { what: 'save:reflex', level: 'difference', engine: 16, imported: 17, note: 'Same stale ABP bonus.' },
      { what: 'save:will', level: 'difference', engine: 15, imported: 16, note: 'Same stale ABP bonus.' },
      { what: 'class features', level: 'info', note: 'A placeholder for an unchosen class feature was ignored; the open slot shows in Needs attention.' },
      { what: 'heritage', level: 'info', note: 'No heritage was chosen: the slot stays open.' },
      { what: 'languages:start', level: 'info', note: 'No languages were chosen beyond Common.' },
      { what: 'granted feats', level: 'info', note: 'Shield Block (Fighter) and Hobnobber (Barkeep) are granted by the rules and not stored as picks.' },
    ],
  },
}
ex1.computed = { derived: true, generatedAt: '2026-12-23T18:00:00Z', engine: { name: 'critcrafter-engine (worked example, computed by hand)', version: '0.0.0' }, bundle: '2026.12.23', choicesHash: choicesHash(choices1), sheet: sheet1 }

/* ======================= Example 2: pets, nested gear, nicknames, attached spells, ABP ======================= */
const choices2 = {
  level: 7,
  variants: { abp: true, freeArchetype: false, ancestryParagon: false, proficiencyWithoutLevel: false },
  slots: [
    { id: 'ancestry', level: 1, kind: 'pick', value: ref('ancestry:human', 'Human') },
    { id: 'heritage', level: 1, kind: 'pick', value: ref('heritage:versatile-human', 'Versatile Human') },
    { id: 'granted:heritage', level: 1, kind: 'feat', value: ref('feat:pet', 'Pet'), grantedBy: 'heritage' },
    { id: 'background', level: 1, kind: 'pick', value: ref('background:animal-whisperer', 'Animal Whisperer') },
    { id: 'class', level: 1, kind: 'pick', value: ref('class:summoner', 'Summoner') },
    { id: 'class:eidolon', level: 1, kind: 'pick', value: ref('classfeature:beast-eidolon', 'Beast Eidolon') },
    { id: 'boosts-1', level: 1, kind: 'boosts', value: { ancestry: ['cha', 'con'], background: ['wis'], backgroundFree: ['dex'], class: ['cha'], free: ['cha', 'con', 'dex', 'wis'] } },
    { id: 'boosts-5', level: 5, kind: 'boosts', value: { free: ['cha', 'con', 'dex', 'str'] } },
    { id: 'skills:class', level: 1, kind: 'skills', value: ['arcana', 'athletics', 'nature', 'stealth'] },
    { id: 'languages:start', level: 1, kind: 'languages', value: [ref('language:sylvan', 'Fey'), { custom: 'Riverboat cant' }] },
    { id: 'ancestry-1', level: 1, kind: 'feat', value: ref('feat:natural-ambition', 'Natural Ambition') },
    { id: 'granted:ancestry-1', level: 1, kind: 'feat', value: ref('feat:unexpected-shift', 'Unexpected Shift'), grantedBy: 'ancestry-1' },
    { id: 'class-2', level: 2, kind: 'feat', value: ref('feat:ranged-combatant', 'Ranged Combatant') },
    { id: 'skill-2', level: 2, kind: 'feat', value: ref('feat:assurance', 'Assurance', { selections: { skill: 'athletics' } }) },
    { id: 'general-3', level: 3, kind: 'feat', value: ref('feat:toughness', 'Toughness') },
    { id: 'skill-increase-3', level: 3, kind: 'skill', value: 'athletics' },
    { id: 'class-4', level: 4, kind: 'feat', value: ref('feat:tandem-movement', 'Tandem Movement') },
    { id: 'skill-4', level: 4, kind: 'feat', value: ref('feat:intimidating-glare', 'Intimidating Glare') },
    { id: 'ancestry-5', level: 5, kind: 'feat', value: ref('feat:clever-improviser', 'Clever Improviser') },
    { id: 'skill-increase-5', level: 5, kind: 'skill', value: 'stealth' },
    { id: 'class-6', level: 6, kind: 'feat', value: ref('feat:swarmkeeper-dedication', 'Swarmkeeper Dedication'), acknowledged: true },
    { id: 'skill-6', level: 6, kind: 'feat', value: ref('feat:quick-jump', 'Quick Jump') },
    { id: 'general-7', level: 7, kind: 'feat', value: ref('feat:fleet', 'Fleet') },
    { id: 'skill-increase-7', level: 7, kind: 'skill', value: 'athletics' },
    { id: 'class-8', level: 8, kind: 'feat', value: ref('feat:magical-adept', 'Magical Adept'), acknowledged: true },
  ],
  spellcasting: {
    sources: [
      {
        key: 'class:summoner', kind: 'class', name: 'Summoner', grantedBy: 'class', tradition: 'primal', ability: 'cha',
        cantrips: [ref('spell:electric-arc', 'Electric Arc'), ref('spell:tangle-vine', 'Tangle Vine'), ref('spell:detect-magic', 'Detect Magic'), ref('spell:light', 'Light'), ref('spell:frostbite', 'Frostbite')],
        repertoire: { 3: [ref('spell:haste', 'Haste')], 4: [ref('spell:fly', 'Fly'), ref('spell:haste', 'Haste')] },
        signature: { 4: 'spell:fly' },
        slotModifiers: { 2: 1 },
      },
      {
        key: 'custom:ring-of-wishes', kind: 'custom', name: 'Grandmother’s ring (house rule)', type: 'uses', tradition: 'primal', ability: 'cha', charges: 1,
        spells: [{ spell: ref('spell:heal', 'Heal'), rank: 1 }],
      },
    ],
  },
  inventory: {
    items: [
      { uid: 'staff', item: ref('item:staff', 'Staff'), nickname: 'Ember’s Perch', qty: 1, in: null, held: 2, runes: { property: [ref('rune:flaming', 'Flaming')] },
        spells: { kind: 'staff', attached: true, tradition: 'primal', charges: 3, spells: [{ spell: ref('spell:breathe-fire', 'Breathe Fire'), rank: 1 }, { spell: ref('spell:tangle-vine', 'Tangle Vine'), rank: 0 }] } },
      { uid: 'armor', item: ref('item:studded-leather-armor', 'Studded Leather Armor'), qty: 1, in: null, worn: true },
      { uid: 'bracers', item: ref('item:bracers-of-missile-deflection', 'Bracers of Missile Deflection'), nickname: 'Grandma’s Bracers', qty: 1, in: null, worn: true, invested: true },
      { uid: 'pack', item: ref('item:backpack', 'Backpack'), qty: 1, in: null, worn: true },
      { uid: 'pouch', item: ref('item:spacious-pouch-type-i', 'Spacious Pouch (Type I)'), qty: 1, in: 'pack' },
      { uid: 'potions', item: ref('item:healing-potion-lesser', 'Healing Potion (Lesser)'), qty: 2, in: 'pouch' },
      { uid: 'rope', item: ref('item:rope', 'Rope'), nickname: 'Climbing Line', qty: 1, in: 'pack' },
      { uid: 'wand', item: ref('item:magic-wand-1st-rank-spell', 'Magic Wand (1st-Rank Spell)'), qty: 1, in: null, spells: { kind: 'wand', tradition: 'primal', spells: [{ spell: ref('spell:runic-weapon', 'Runic Weapon'), rank: 1 }] } },
      { uid: 'ring', item: ref('item:doubling-rings', 'Doubling Rings'), qty: 1, in: 'pouch', invested: false },
      { uid: 'tent', item: ref('item:tent-pup', 'Tent (Pup)'), qty: 1, in: 'not-carried' },
    ],
    money: { pp: 1, gp: 212, sp: 4, cp: 0 },
  },
  pets: [
    {
      key: 'eidolon', kind: 'eidolon', name: 'Cinder', grantedBy: 'class',
      eidolon: {
        type: ref('classfeature:beast-eidolon', 'Beast Eidolon'), preset: 'Brazen', size: 'Medium',
        boosts: { 5: ['str', 'dex', 'con', 'wis'], 10: ['str', 'con', 'wis', 'cha'] },
        transcendence: null,
        attacks: [{ role: 'primary', name: 'Jaws', damageType: 'piercing' }, { role: 'secondary', name: 'Claw', damageType: 'slashing' }],
      },
    },
    {
      key: 'familiar', kind: 'familiar', name: 'Pip', grantedBy: 'granted:heritage',
      equipment: [{ uid: 'collar', item: ref('item:collar-of-empathy', 'Collar of Empathy'), nickname: 'Pip’s bell', qty: 1, in: null, worn: true, invested: true }],
      familiar: {
        specific: null, form: 'Ferret',
        abilities: [{ ability: ref('familiar-ability:skilled', 'Skilled'), option: 'stealth' }, { ability: ref('familiar-ability:resistance', 'Resistance'), option: ['fire', 'cold'] }],
      },
    },
    {
      key: 'swarm', kind: 'swarm', name: 'The Hum', grantedBy: 'class-6',
      swarm: { creature: ref('swarm-creature:bees', 'Bees'), form: 'A golden cloud of river bees', abilities: [{ ability: ref('swarm-ability:stinging-cloud', 'Stinging Cloud'), option: 'poison' }] },
    },
  ],
  modifiers: [{ stat: 'ac', amount: 1, note: 'GM boon: blessing of the river spirit' }, { stat: 'pet:familiar:perception', amount: 1 }],
  baselines: [],
}
const ex2 = {
  format: 'critcrafter-character', schemaVersion: 1, id: '6d2f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44', rules: { bundle: '2026.12.23' },
  meta: { name: 'Ember (worked example)', createdAt: '2026-12-20T09:12:00Z', updatedAt: '2026-12-23T18:00:00Z', generator: { app: 'CritCrafter Desktop (worked example, hand-built)', version: '0.0.0' } },
  details: { pronouns: 'she/her', notes: 'Hand-built example: content ids and option names are illustrative and not checked against the bundle; numbers are illustrative.' },
  choices: choices2,
  extensions: { 'org.example.campaign-tracker': { party: 'River Rats', sessionCount: 14 } },
}
ex2.computed = {
  derived: true, generatedAt: '2026-12-23T18:00:00Z', engine: { name: 'critcrafter-engine (worked example, illustrative numbers)', version: '0.0.0' }, bundle: '2026.12.23',
  choicesHash: choicesHash(choices2),
  sheet: {
    level: 7, classLine: 'Summoner', size: 'Medium',
    abilities: [{ id: 'str', mod: 1 }, { id: 'dex', mod: 3 }, { id: 'con', mod: 3 }, { id: 'int', mod: 0 }, { id: 'wis', mod: 2 }, { id: 'cha', mod: 4 }],
    hp: stat(L('Ancestry (Human)', 8, 'base'), L('Class (10 + Con 3) × level 7', 91, 'base'), L('Toughness', 7, 'untyped')),
    ac: stat(L('Base', 10, 'base'), L('Dexterity (capped at +3 by Studded Leather Armor)', 3, 'ability'), L('Level', 7, 'level'), L('Trained (light armor)', 2, 'proficiency'), L('Studded Leather Armor', 2, 'item'), L('Defense potency (automatic bonus progression)', 1, 'item'), L('Custom modifier', 1, 'untyped')),
    shield: null,
    perception: stat(L('Wisdom', 2, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency'), L('Perception potency (automatic bonus progression)', 1, 'item')),
    initiative: stat(L('Wisdom', 2, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency'), L('Perception potency (automatic bonus progression)', 1, 'item')),
    classDc: null,
    saves: [
      { id: 'fortitude', rank: 'E', bonus: stat(L('Constitution', 3, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')) },
      { id: 'reflex', rank: 'T', bonus: stat(L('Dexterity', 3, 'ability'), L('Level', 7, 'level'), L('Trained', 2, 'proficiency')) },
      { id: 'will', rank: 'E', bonus: stat(L('Wisdom', 2, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')) },
    ],
    skills: skillsBlock({ str: 1, dex: 3, con: 3, int: 0, wis: 2, cha: 4 }, { arcana: 2, athletics: 6, nature: 2, stealth: 4, intimidation: 2, survival: 2 }, 7, ['lore:Animal']),
    strikes: [{
      item: 'staff', name: 'Ember’s Perch', traits: ['two-hand d8'],
      attack: stat(L('Strength', 1, 'ability'), L('Level', 7, 'level'), L('Trained (simple weapons)', 2, 'proficiency'), L('Attack potency (automatic bonus progression)', 1, 'item')),
      damage: { dice: '2d8 B', bonus: stat(L('Strength', 1, 'ability')), extra: ['1d6 fire'] },
    }],
    spellcasting: [
      { source: 'class:summoner', attack: stat(L('Charisma', 4, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')), dc: stat(L('Base', 10, 'base'), L('Charisma', 4, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')), slots: { 0: 5, 2: 1, 3: 2, 4: 2 } },
      { source: 'item:staff', attack: null, dc: null, charges: 3 },
      { source: 'wands', attack: null, dc: null, charges: 1 },
      { source: 'custom:ring-of-wishes', attack: null, dc: null, charges: 1 },
    ],
    focus: { pool: 1, attack: null, dc: null },
    speeds: [{ type: 'land', value: stat(L('Human', 25, 'base'), L('Fleet', 5, 'untyped')) }],
    senses: [], languages: ['Common', 'Fey', 'Riverboat cant'],
    resistances: [], weaknesses: [], immunities: [],
    bulk: { total: 5.3, encumberedAt: 6, max: 11 },
    invested: 1,
    pets: [
      { key: 'eidolon', hp: null, sharedHp: true,
        ac: stat(L('Base', 10, 'base'), L('Dexterity (Brazen)', 2, 'ability'), L('Boost (level 5)', 1, 'ability'), L('Level', 7, 'level'), L('Trained', 2, 'proficiency'), L('Brazen armor', 2, 'item'), L('Defense potency (automatic bonus progression)', 1, 'item')),
        perception: stat(L('Wisdom', 2, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')),
        saves: { fortitude: stat(L('Constitution', 3, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')), reflex: stat(L('Dexterity', 3, 'ability'), L('Level', 7, 'level'), L('Trained', 2, 'proficiency')), will: stat(L('Wisdom', 2, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency')) },
        abilities: [{ id: 'str', mod: 5 }, { id: 'dex', mod: 3 }, { id: 'con', mod: 3 }, { id: 'wis', mod: 2 }],
        attacks: [
          { name: 'Jaws', attack: stat(L('Strength', 5, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency'), L('Attack potency (automatic bonus progression)', 1, 'item')), damage: '2d8+5 piercing' },
          { name: 'Claw', attack: stat(L('Strength', 5, 'ability'), L('Level', 7, 'level'), L('Expert', 4, 'proficiency'), L('Attack potency (automatic bonus progression)', 1, 'item')), damage: '2d6+5 slashing' },
        ],
        skills: [], speeds: [{ type: 'land', feet: 40 }], size: 'Medium', senses: ['darkvision', 'scent (imprecise) 30 feet'] },
      { key: 'familiar', hp: stat(L('5 × level 7', 35, 'base')), sharedHp: false, ac: null, acFromMaster: true,
        perception: stat(L('Level', 7, 'level'), L('Charisma (casting attribute)', 4, 'ability'), L('Custom modifier', 1, 'untyped')),
        saves: { fortitude: null, reflex: null, will: null },
        abilities: [], attacks: [],
        skills: [{ id: 'stealth', rank: null, bonus: stat(L('Level', 7, 'level'), L('Charisma (casting attribute, Skilled)', 4, 'ability')) }],
        speeds: [{ type: 'land', feet: 25 }], size: 'Tiny', senses: ['low-light vision'] },
      { key: 'swarm', hp: null, sharedHp: true, ac: null, perception: null, saves: { fortitude: null, reflex: null, will: null }, abilities: [], attacks: [], skills: [], speeds: [{ type: 'fly', feet: 20 }], size: 'Medium', senses: [] },
    ],
  },
}

/* ======================= Example 3: the reference prototype's ?char=import character ======================= */
const imp = true
const choices3 = {
  level: 5,
  variants: { abp: false, freeArchetype: false, ancestryParagon: false },
  slots: [
    { id: 'ancestry', level: 1, kind: 'pick', value: ref('ancestry:human', 'Human'), imported: imp },
    { id: 'heritage', level: 1, kind: 'pick', value: ref('heritage:versatile-human', 'Versatile Human'), imported: imp },
    { id: 'granted:heritage', level: 1, kind: 'feat', value: ref('feat:fleet', 'Fleet'), grantedBy: 'heritage', imported: imp },
    { id: 'background', level: 1, kind: 'pick', value: ref('background:scholar', 'Scholar'), imported: imp },
    { id: 'class', level: 1, kind: 'pick', value: ref('class:wizard', 'Wizard'), imported: imp },
    { id: 'class:school', level: 1, kind: 'pick', value: ref('classfeature:civic-wizardry', 'Civic Wizardry'), imported: imp },
    { id: 'class:thesis', level: 1, kind: 'pick', value: ref('classfeature:improved-familiar-attunement', 'Improved Familiar Attunement'), imported: imp },
    { id: 'boosts-1', level: 1, kind: 'boosts', value: { ancestry: ['int', 'con'], background: ['int'], backgroundFree: ['dex'], free: ['int', 'con', 'dex', 'wis'] }, imported: imp },
    { id: 'skills:background', level: 1, kind: 'skills', value: ['occultism'], imported: imp },
    { id: 'skills:class', level: 1, kind: 'skills', value: ['crafting', 'society', 'nature', 'religion', 'stealth', 'diplomacy'], imported: imp },
    { id: 'languages:start', level: 1, kind: 'languages', value: [ref('language:draconic', 'Draconic'), ref('language:elven', 'Elven'), ref('language:dwarven', 'Dwarven'), ref('language:fey', 'Fey'), ref('language:jotun', 'Jotun')], imported: imp },
    { id: 'ancestry-1', level: 1, kind: 'feat', value: ref('feat:adapted-cantrip', 'Adapted Cantrip', { selections: { cantrip: 'spell:tangle-vine' } }), imported: imp },
    { id: 'class-2', level: 2, kind: 'feat', value: ref('feat:conceal-spell', 'Conceal Spell'), imported: imp },
    { id: 'skill-2', level: 2, kind: 'feat', value: ref('feat:dubious-knowledge', 'Dubious Knowledge'), imported: imp },
    { id: 'general-3', level: 3, kind: 'feat', value: ref('feat:toughness', 'Toughness'), imported: imp },
    { id: 'skill-increase-3', level: 3, kind: 'skill', value: 'medicine', imported: imp },
    { id: 'class-4', level: 4, kind: 'feat', value: ref('feat:counterspell', 'Counterspell'), imported: imp },
    { id: 'skill-4', level: 4, kind: 'feat', value: { name: 'Impulse Junkie', unsupported: { kind: 'feat', category: 'Skill Feat', level: 4, sourceBook: 'Rage of Elements' } }, imported: imp },
    { id: 'ancestry-5', level: 5, kind: 'feat', value: ref('feat:clever-improviser', 'Clever Improviser'), imported: imp },
    { id: 'boosts-5', level: 5, kind: 'boosts', value: { free: ['int', 'con', 'dex', 'wis'] }, imported: imp },
    { id: 'skill-increase-5', level: 5, kind: 'skill', value: 'medicine', imported: imp, acknowledged: true },
    { id: 'class-6', level: 6, kind: 'feat', value: ref('feat:medic-dedication', 'Medic Dedication') },
  ],
  spellcasting: {
    sources: [
      {
        key: 'class:wizard', kind: 'class', name: 'Wizard', grantedBy: 'class', tradition: 'arcane', ability: 'int', imported: imp,
        cantrips: ['Shield', 'Electric Arc', 'Detect Magic', 'Prestidigitation', 'Telekinetic Projectile'].map((n) => ref('spell:' + n.toLowerCase().replace(/ /g, '-'), n)),
        spellbook: ['Magic Missile', 'Grease', 'Sure Strike', 'Fear', 'Mage Armor', 'Mirror Image', 'Invisibility', 'Web', 'Dispel Magic', 'Fireball', 'Haste', 'Slow'].map((n) => ref('spell:' + n.toLowerCase().replace(/ /g, '-'), n)),
        prepared: {
          1: [ref('spell:magic-missile', 'Magic Missile'), ref('spell:grease', 'Grease'), ref('spell:mage-armor', 'Mage Armor')],
          2: [ref('spell:mirror-image', 'Mirror Image'), ref('spell:invisibility', 'Invisibility'), ref('spell:magic-missile', 'Magic Missile')],
          3: [ref('spell:fireball', 'Fireball'), ref('spell:fireball', 'Fireball')],
        },
      },
      {
        key: 'archetype:sorcerer', kind: 'archetype', name: 'Sorcerer Dedication', tradition: 'divine', ability: 'cha',
        cantrips: [ref('spell:light', 'Light'), ref('spell:daze', 'Daze')],
        repertoire: { 1: [ref('spell:heal', 'Heal'), ref('spell:fear', 'Fear')], 2: [ref('spell:faerie-fire', 'Faerie Fire')] },
        signature: { 1: 'spell:heal' },
        slotModifiers: { 2: 1 },
      },
      {
        key: 'unsupported:elementalist', kind: 'unsupported', name: 'Elementalist (imported)', type: 'spontaneous', tradition: 'primal', ability: 'wis', proficiency: 'T', slots: { 1: 2 }, imported: imp,
        cantrips: [{ name: 'Produce Flame', unsupported: { kind: 'spell', level: 0, sourceBook: 'legacy' } }],
        repertoire: { 1: [ref('spell:burning-hands', 'Burning Hands')] },
      },
      {
        key: 'custom:rod', kind: 'custom', name: 'Old rod (house rule)', type: 'charges', tradition: 'arcane', ability: 'int', charges: 2,
        spells: [{ spell: ref('spell:light', 'Light'), rank: 0 }, { spell: ref('spell:sure-strike', 'Sure Strike'), rank: 1 }],
      },
    ],
  },
  inventory: {
    items: [
      { uid: 'g1', item: ref('item:staff', 'Staff'), qty: 1, in: null, held: 2, runes: { potency: 1, property: [] }, imported: imp },
      { uid: 'g2', item: ref('item:dagger', 'Dagger'), qty: 1, in: null, imported: imp, spells: { kind: 'wand', attached: true, tradition: 'arcane', spells: [{ spell: ref('spell:sure-strike', 'Sure Strike'), rank: 1 }] } },
      { uid: 'g3', item: ref('item:crossbow', 'Crossbow'), qty: 1, in: null, imported: imp },
      { uid: 'g4', item: ref('item:explorers-clothing', "Explorer's Clothing"), qty: 1, in: null, worn: true, imported: imp },
      { uid: 'g5', item: ref('item:leather-armor', 'Leather Armor'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g6', item: ref('item:steel-shield', 'Steel Shield'), qty: 1, in: null, imported: imp },
      { uid: 'g7', item: ref('item:buckler', 'Buckler'), qty: 1, in: null, imported: imp },
      { uid: 'g8', item: ref('item:backpack', 'Backpack'), qty: 1, in: null, worn: true, imported: imp },
      { uid: 'g9', item: ref('item:belt-pouch', 'Belt Pouch'), qty: 1, in: null, worn: true, imported: imp },
      { uid: 'g10', item: ref('item:spellbook-blank', 'Spellbook (Blank)'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g11', item: ref('item:bedroll', 'Bedroll'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g12', item: ref('item:rations', 'Rations'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g13', item: ref('item:rope', 'Rope'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g14', item: ref('item:torch', 'Torch'), qty: 5, in: 'g8', imported: imp },
      { uid: 'g15', item: ref('item:writing-set', 'Writing Set'), qty: 1, in: 'g8', imported: imp },
      { uid: 'g16', item: ref('item:healing-potion-minor', 'Healing Potion (Minor)'), qty: 2, in: 'g9', imported: imp },
      { uid: 'g17', item: ref('item:scroll', 'Scroll'), qty: 1, in: 'g9', imported: imp, spells: { kind: 'scroll', spells: [{ spell: ref('spell:mirror-image', 'Mirror Image'), rank: 2 }] } },
      { uid: 'g18', item: ref('item:hat-of-the-magi', 'Hat of the Magi'), qty: 1, in: null, worn: true, invested: true, imported: imp },
      { uid: 'g19', item: ref('item:magic-wand-1st-rank-spell', 'Magic Wand (1st-Rank Spell)'), qty: 1, in: null, imported: imp, spells: { kind: 'wand', tradition: 'arcane', spells: [{ spell: ref('spell:force-barrage', 'Force Barrage'), rank: 1 }] } },
      { uid: 'g20', item: ref('item:tent-pup', 'Tent (Pup)'), qty: 1, in: 'not-carried', imported: imp },
      { uid: 'g21', item: { name: 'Gunpowder Horn', unsupported: { kind: 'item', sourceBook: 'Guns & Gears' } }, qty: 1, in: 'g8', imported: imp },
      { uid: 'g22', item: { name: "Grandpa's Satchel", unsupported: { kind: 'item' } }, container: true, qty: 1, in: null, worn: true, imported: { confidence: 'inferred', note: 'An imported bag with an unrecognised name: kept as a working container with its contents.' } },
      { uid: 'g23', item: ref('item:chalk', 'Chalk'), qty: 10, in: 'g22', imported: imp },
      { uid: 'g24', item: ref('item:compass', 'Compass'), qty: 1, in: 'g22', imported: imp },
    ],
    money: { pp: 0, gp: 84, sp: 9, cp: 7 },
  },
  pets: [
    { key: 'companion', kind: 'animalCompanion', name: 'Ashfang', grantedBy: 'class-2', imported: imp,
      animalCompanion: { animal: ref('companion:wolf', 'Wolf'), incredible: ref('companion-advancement:nimble', 'Nimble'), specializations: [] } },
    { key: 'familiar', kind: 'familiar', name: 'Whiskers', grantedBy: 'class', imported: imp,
      familiar: { specific: null, form: 'Cat', abilities: [{ ability: ref('familiar-ability:darkvision', 'Darkvision') }, { ability: ref('familiar-ability:skilled', 'Skilled') }, { ability: ref('familiar-ability:cantrip-connection', 'Cantrip Connection') }] } },
    { key: 'eidolon', kind: 'eidolon', imported: imp,
      eidolon: { type: ref('classfeature:dragon-eidolon', 'Dragon Eidolon'), preset: 'Brazen', boosts: { 5: ['str', 'dex', 'con', 'wis'] }, transcendence: null, attacks: [] } },
    { key: 'follower', kind: 'follower', name: 'Brannoc', imported: imp,
      follower: { type: null },
      unsupported: { grantedByName: 'Captain Dedication', sourceBook: 'Battlecry!' } },
  ],
  modifiers: [{ stat: 'ac', amount: 1, note: 'Pathbuilder has a +1 item bonus the editor cannot identify.' }],
  baselines: [{ target: 'skill-rank:medicine', value: 'E', note: 'Pathbuilder shows Medicine expert; the level of the second increase is not in the export.' }],
}
const ex3 = {
  format: 'critcrafter-character', schemaVersion: 1, id: 'a3e1c2d4-5f60-4b7a-8c9d-0e1f2a3b4c5d', rules: { bundle: '2026.12.23' },
  meta: { name: 'Ysolde (prototype ?char=import, worked example)', createdAt: '2026-12-23T18:00:00Z', updatedAt: '2026-12-23T18:00:00Z', generator: { app: 'CritCrafter Desktop (worked example, hand-built from prototype/critcrafter-editor-layout store.js)', version: '0.0.0' } },
  choices: choices3,
  import: {
    source: 'pathbuilder', importedAt: '2026-12-23T17:55:00Z',
    differences: [
      { what: 'ac', level: 'difference', engine: 19, imported: 20, note: 'Pathbuilder has a +1 item bonus the editor cannot identify. Engine value used; a +1 custom modifier on AC carries it.' },
      { what: 'save:fortitude', level: 'difference', engine: 9, imported: 8, note: 'Pathbuilder omits a bump the rules grant at level 5. Rules win.' },
      { what: 'g21', level: 'warning', note: 'Gunpowder Horn is outside the content boundary: kept as an Unsupported entry in the Backpack.' },
      { what: 'g22', level: 'warning', note: "Container \"Grandpa's Satchel\" matches no known item: kept as a working container with everything that was in it." },
    ],
  },
}

fs.mkdirSync(outDir, { recursive: true })
const files = { 'fighter-free-archetype-l10.json': ex1, 'summoner-pets-gear-abp-l7.json': ex2, 'wizard-prototype-import-l5.json': ex3 }
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: false })
addFormats(ajv)
const validate = ajv.compile(schema)
let bad = 0
for (const [name, doc] of Object.entries(files)) {
  // Stat invariant
  const walk = (v, p) => { if (v && typeof v === 'object') { if (Array.isArray(v.breakdown) && Number.isInteger(v.value)) { const s = v.breakdown.reduce((t, l) => t + l.amount, 0); if (s !== v.value) { console.error(name, p, 'sum', s, '!=', v.value); bad++ } } for (const [k, x] of Object.entries(v)) walk(x, p + '.' + k) } }
  walk(doc.computed, 'computed')
  const ok = validate(doc)
  if (!ok) { bad++; console.error(name, JSON.stringify(validate.errors.slice(0, 8), null, 1)) }
  else console.log('valid', name, doc.computed ? doc.computed.choicesHash : '(no snapshot)')
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(doc, null, 2) + '\n')
}
// Negative checks: these must fail.
const neg = [
  ['invested item inside a container', (d) => { d.choices.inventory.items[2].in = 'pack' }],
  ['contentRef and unsupported together', (d) => { d.choices.slots[0].value.unsupported = { kind: 'feat' } }],
  ['zero custom modifier', (d) => { d.choices.modifiers[0].amount = 0 }],
  ['held item not carried', (d) => { d.choices.inventory.items[9].held = 1 }],
  ['wrong format id', (d) => { d.format = 'pathbuilder' }],
  ['embedded export in import', (d) => { d.import = { source: 'pathbuilder', importedAt: '2026-12-23T18:00:00Z', differences: [{ what: 'x', note: 'y', imported: { 'Item Bonus': 1 } }] } }],
  ['swarm without its block', (d) => { delete d.choices.pets[2].swarm }],
]
for (const [label, mut] of neg) { const d = structuredClone(ex2); mut(d); if (validate(d)) { console.error('NEGATIVE PASSED (bad):', label); bad++ } else console.log('rejected as expected:', label) }
process.exit(bad ? 1 : 0)
