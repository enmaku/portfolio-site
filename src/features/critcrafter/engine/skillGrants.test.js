// Skills and Lores that backgrounds, feats and class features train: where the pack data says it only in prose (research #690), it is
// hand-authored (scripts/critcrafter-hand-authored/corrections/skill-grants.json). Expected ranks are the books'.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, ids, status, value, having, HUMAN_FIGHTER } from './testing.js'
import { character } from './ladders/ladder.js'

const level = (s, n) => s.apply({ type: 'setLevel', level: n })
const ranks = (s, l = 1) => Object.fromEntries(Object.entries(s.view.build.at(l).skills).filter(([, r]) => r))
const rank = (s, id, l = 1) => ranks(s, l)[id] ?? 0
const fighter = async (more = {}) => choose(await open(), { ...HUMAN_FIGHTER, ...more })
const background = async (name, more = {}) => fighter({ background: name, ...more })

test('backgrounds that name their Lore only in prose ask for it, and train it', async () => {
  for (const name of ['Animal Whisperer', 'Bandit', 'Courier', 'Emissary', 'Hermit', 'Nomad', 'Refugee', 'Scavenger', 'Scout', 'Street Urchin', 'Tax Collector', 'Blessed', 'Cultist', 'Pilgrim']) {
    const s = await background(name)
    const slot = ids(s).find((id) => /^background#(deity)?[lL]ore$/.test(id))
    assert.ok(slot, `${name} asks for a Lore`)
    choose(s, { [slot]: 'lore:Swamp' })
    assert.equal(rank(s, 'lore:Swamp'), 1, name)
  }
})

test('Guard, Noble and Squire train one of two named Lores', async () => {
  for (const [name, a, b] of [['Guard', 'Legal', 'Warfare'], ['Noble', 'Genealogy', 'Heraldry'], ['Squire', 'Heraldry', 'Warfare']]) {
    const s = await background(name)
    assert.deepEqual(s.view.choice('background#lore').options.map((o) => o.name), [`${a} Lore`, `${b} Lore`])
    choose(s, { 'background#lore': `${b} Lore` })
    assert.deepEqual([rank(s, `lore:${a}`), rank(s, `lore:${b}`)], [0, 1], name)
  }
})

test('Raised by Belief trains the deity’s skill and Lore, and gives Assurance in that skill', async () => {
  const s = await background('Raised by Belief', { 'background#deitySkill': 'Medicine', 'background#deityLore': 'lore:Sarenrae' })
  assert.deepEqual([rank(s, 'medicine'), rank(s, 'lore:Sarenrae')], [1, 1])
  const assurance = s.view.build.entries.filter((e) => e.entry.id === 'feat:assurance')
  assert.deepEqual(assurance.map((e) => e.selected.assurance), ['medicine'])
})

test('Haunted trains Occultism and one more skill', async () => {
  const s = await background('Haunted', { 'background#extraSkill': 'Nature' })
  assert.deepEqual([rank(s, 'occultism'), rank(s, 'nature')], [1, 1])
})

test('Returned’s Additional Lore is Boneyard Lore, and Miner’s Terrain Expertise is underground', async () => {
  const returned = await background('Returned')
  assert.equal(returned.view.build.entries.filter((e) => e.entry.id === 'feat:additional-lore')[0].selected.lore, 'lore:Boneyard')
  assert.deepEqual([rank(returned, 'lore:Boneyard', 2), rank(returned, 'lore:Boneyard', 3), rank(returned, 'lore:Boneyard', 15)], [1, 2, 4])
  const miner = await background('Miner')
  assert.equal(miner.view.build.entries.find((e) => e.entry.id === 'feat:terrain-expertise').selected.terrain, 'underground')
})

test('Additional Lore rises on its own at 3, 7 and 15', async () => {
  const s = await fighter({ 'skill-2': 'Additional Lore' })
  choose(s, { 'skill-2#lore': 'lore:Sailing' })
  assert.deepEqual([2, 3, 7, 15].map((l) => rank(s, 'lore:Sailing', l)), [1, 2, 3, 4])
})

test('Lizardfolk Lore trains Survival and either Nature or Occultism', async () => {
  const { view } = having(await open(), ['feat:lizardfolk-lore'])
  assert.deepEqual(view.build.slots.filter((x) => x.kind === 'choice' && x.id.startsWith('test:0#')).map((x) => x.id), ['test:0#natureOrOccultism', 'test:0#lizardfolkLore'])
  assert.deepEqual([view.build.at(1).skills.nature, view.build.at(1).skills.survival], [0, 1])
})

test('Gladiator and Viking Dedication give Additional Lore in their Lores', async () => {
  const gladiator = await fighter({ 'class-2': 'Gladiator Dedication' })
  level(gladiator, 3)
  assert.equal(rank(gladiator, 'lore:Gladiatorial', 3), 2)
  const viking = await fighter({ 'class-2': 'Viking Dedication' })
  assert.deepEqual([rank(viking, 'lore:Sailing', 7), rank(viking, 'lore:Warfare', 7)], [3, 3])
})

test('Rogue Dedication also trains a skill of your choice', async () => {
  const s = await fighter({ 'class-2': 'Rogue Dedication' })
  choose(s, { 'class-2#extraSkill': 'Deception' })
  assert.equal(rank(s, 'deception', 2), 1)
})

test('a dedication that trains a skill already trained asks for another instead', async () => {
  const s = await fighter({ 'class-2': 'Investigator Dedication' })
  level(s, 2)
  assert.equal(ids(s, 2).includes('granted:class-2:trained'), false)
  choose(s, { 'skills:class': ['society', 'stealth', 'arcana'] })
  assert.ok(ids(s, 2).includes('granted:class-2:trained'))
  assert.equal(s.view.choice('granted:class-2:trained').count, 1)
  choose(s, { 'granted:class-2:trained': ['medicine'] })
  assert.equal(rank(s, 'medicine', 2), 1)
  choose(s, { 'class-2': 'Sudden Charge' })
  assert.equal(rank(s, 'medicine', 2), 0)
})

test('Thaumaturgic Expertise and Mastery each add a skill increase for four skills', async () => {
  const s = choose(await open(), { class: 'Thaumaturge' })
  level(s, 17)
  for (const [l, id] of [[9, 'granted:class:thaumaturgic-expertise:increase-9'], [17, 'granted:class:thaumaturgic-mastery:increase-17']]) {
    assert.ok(ids(s, l).includes(id), id)
    assert.deepEqual(s.view.choice(id).options.map((o) => o.id), ['arcana', 'nature', 'occultism', 'religion'])
  }
  choose(s, { 'granted:class:thaumaturgic-expertise:increase-9': 'arcana' })
  assert.equal(rank(s, 'arcana', 9), rank(s, 'arcana', 8) + 1)
})

test('Stylish Tricks adds an increase for Acrobatics or the style’s skill at 3, 7 and 15', async () => {
  const s = choose(await open(), { class: 'Swashbuckler' })
  const style = s.view.build.slots.find((x) => x.id.startsWith('granted:class:swashbucklers-style'))
  choose(s, { [style.id]: 'Wit' })
  level(s, 15)
  for (const l of [3, 7, 15]) assert.deepEqual(s.view.choice(`granted:class:stylish-tricks:increase-${l}`).options.map((o) => o.id), ['acrobatics', 'diplomacy'])
  assert.equal(value(s, 'skill:diplomacy') > 0, true)
  assert.equal(status(s, 'granted:class:stylish-tricks:increase-3'), 'todo')
})

test('an Animist is trained in Nature or Occultism', async () => {
  const s = choose(await open(), { class: 'Animist' })
  choose(s, { 'class#natureOrOccultism': 'Occultism' })
  assert.deepEqual([rank(s, 'occultism'), rank(s, 'nature'), rank(s, 'religion')], [1, 0, 1])
})

test('heritages and feats that name Lores only in prose train them', async () => {
  const { view } = having(await open(), ['heritage:half-moon-sarangay', 'heritage:respite-of-a-thousand-roofs', 'heritage:born-of-item', 'feat:hellspawn', 'feat:underworld-investigator', 'feat:progenitor-lore', 'feat:avowed-insight', 'feat:spiritual-echo', 'feat:arcane-evolution', 'feat:occult-evolution', 'classFeature:lore'])
  const asked = view.build.slots.filter((x) => x.kind === 'choice' && /^test:\d+#(lore|loreOne|loreTwo|extraSkill)$/.test(x.id)).map((x) => x.id)
  assert.deepEqual(asked, ['test:0#loreOne', 'test:0#loreTwo', 'test:2#lore', 'test:5#lore', 'test:6#lore', 'test:7#lore', 'test:8#extraSkill', 'test:9#extraSkill', 'test:10#lore'])
  const trained = view.build.at(1).skills
  assert.deepEqual(['lore:Cooking', 'lore:Legal', 'lore:Underworld'].map((id) => trained[id]), [1, 1, 1])
})

test('Free Heart gives a second common background’s skills and feat', async () => {
  const s = await open()
  const chosen = (c) => ({ ...c, slots: { 'granted:test:0': { level: 1, kind: 'pick', value: { id: 'background:acrobat', name: 'Acrobat' } } } })
  const slot = having(s, ['feat:free-heart']).view.build.slots.find((x) => x.id === 'granted:test:0')
  assert.ok(slot.options().some((o) => o.label === 'Acrobat'))
  const { view } = having(s, ['feat:free-heart'], { setup: chosen })
  assert.deepEqual([view.build.at(1).skills.acrobatics, view.build.at(1).skills['lore:Circus']], [1, 1])
  assert.ok(view.build.entries.some((e) => e.entry.id === 'feat:steady-balance'))
})

test('Automatic Knowledge and Consult the Spirits ask what they are used with', async () => {
  const { view } = having(await open(), ['feat:automatic-knowledge', 'feat:consult-the-spirits'])
  assert.deepEqual(view.build.slots.filter((x) => x.id.startsWith('test:')).map((x) => x.id), ['test:0#skill', 'test:1#skill'])
})

test('Consult the Spirits asks for a master skill, and each selection takes a different one', async () => {
  // A human wizard trained in Nature but only master in Occultism.
  const s = await character({ class: 'Wizard', key: 'int' })
  choose(s, { 'skills:class': ['nature', 'occultism', 'arcana', 'athletics', 'stealth', 'medicine'] })
  level(s, 12)
  choose(s, { 'skill-increase-3': 'occultism', 'skill-increase-9': 'occultism' })
  choose(s, { 'skill-12': 'Consult the Spirits' })
  const options = s.view.choice('skill-12#skill').options
  assert.deepEqual(options.map((o) => [o.name, o.why]), [['Nature', 'Not master'], ['Occultism', ''], ['Religion', 'Not trained']])
  choose(s, { 'skill-12#skill': 'Nature' })
  assert.equal(status(s, 'skill-12#skill'), 'unmet')
  assert.equal(s.view.slot('skill-12#skill').problems[0].code, 'not-open')
  choose(s, { 'skill-12#skill': 'Occultism' })
  assert.equal(status(s, 'skill-12#skill'), 'ok')
  choose(s, { 'skill-14': 'Consult the Spirits' })
  choose(s, { 'skill-14#skill': 'Occultism' })
  assert.deepEqual(s.view.slot('skill-14#skill').problems.map((p) => p.code), ['taken-twice'])
  choose(s, { 'skill-16': 'Consult the Spirits' })
  choose(s, { 'skill-16#skill': 'Nature' })
  assert.equal(s.view.slot('skill-16#skill').problems[0].code, 'not-open')
})

test('an Animist’s Consult the Spirits asks the same rank rule and allows each skill once', async () => {
  const s = await character({ class: 'Animist', key: 'wis' })
  choose(s, { 'class#natureOrOccultism': 'Nature' })
  level(s, 12)
  choose(s, { 'skill-increase-3': 'nature', 'skill-increase-7': 'nature' })
  choose(s, { 'skill-12': 'Consult the Spirits' })
  assert.deepEqual(s.view.choice('skill-12#skill').options.map((o) => [o.name, o.why]), [['Nature', ''], ['Occultism', 'Not trained'], ['Religion', 'Not master']])
  choose(s, { 'skill-12#skill': 'Nature' })
  assert.equal(status(s, 'skill-12#skill'), 'ok')
  choose(s, { 'skill-14': 'Consult the Spirits' })
  choose(s, { 'skill-14#skill': 'Nature' })
  assert.deepEqual(s.view.slot('skill-14#skill').problems.map((p) => p.code), ['taken-twice'])
})

test('Cultivation and Spore Order still train their skill for a druid who explores the Leaf Order', async () => {
  const s = await open()
  for (const [id, skill] of [['classFeature:cultivation-order', 'crafting'], ['classFeature:spore-order', 'intimidation']]) {
    const { view } = having(s, [id])
    assert.equal(view.build.at(1).skills[skill], 1)
  }
})

test('Weapon Proficiency gives one advanced weapon to a character already trained in martial weapons', async () => {
  const s = give(choose(await open(), { class: 'Barbarian', 'general-3': 'Weapon Proficiency' }), { sawtooth: 'equipment:sawtooth-saber' })
  level(s, 3)
  const attack = () => s.view.sheet.stats['strike:sawtooth'].value
  const before = attack()
  choose(s, { 'general-3#advancedWeapon': 'sawtooth-saber' })
  assert.equal(before < attack(), true)
  const wizard = choose(await open(), { class: 'Wizard', 'general-3': 'Weapon Proficiency' })
  level(wizard, 3)
  assert.equal(ids(wizard, 3).includes('general-3#advancedWeapon'), false)
})
