// The Pathbuilder export's spellcasting and pets (#803), against the committed real exports in
// docs/critcrafter/fixtures/pathbuilder-exports, with Pathbuilder's faults put right
// (research/spellcasting-export-projection, section 4). A small sample, by the owner's call.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { open, choose, give, having, HUMAN_FIGHTER, withoutSkill } from '../testing.js'
import { writePathbuilder } from './write.js'
import { readExport } from './all-exports.js'

const { deriveStats } = createRequire(import.meta.url)('../../../../../functions/critcrafter/derived/index.js')
const real = (name) => { const file = JSON.parse(readFileSync(new URL(`../../../../../docs/critcrafter/fixtures/pathbuilder-exports/${name}.json`, import.meta.url))); return file.build || file }

const apply = (session, ...actions) => { for (const a of actions) session.apply(a); return session }
const names = (losses, kind) => losses.filter((l) => l.kind === kind).map((l) => `${l.name}: ${l.note}`)
const exported = (s) => { const { file, losses } = s.pathbuilder(); return { b: file.build, losses } }
const list = (entry, rank, key = 'spells') => entry[key].find((g) => g.spellLevel === rank)?.list
const origin = (class_) => ({ ...withoutSkill(HUMAN_FIGHTER), class: class_ })
const sorted = (entry) => ({ ...entry, spells: entry.spells.map((g) => ({ ...g, list: [...g.list].sort() })) })

test('a mystery-granted cantrip is in the repertoire but not counted in the Oracle’s cantrip slot row', async () => {
  // lithrei-woeborn: Oracle 2 whose mystery grants Vitality Lash; Pathbuilder's per-day row counts only the picks.
  const s = await open({ pathbuilder: { build: structuredClone(real('lithrei-woeborn')) } })
  const { b } = exported(s)
  const oracle = b.spellCasters.find((c) => c.name === 'Oracle')
  assert.equal(oracle.perDay[0], 5)
  assert.ok(list(oracle, 0).includes('Vitality Lash'))
  // CritCrafter's own export re-imports with no spell slot difference for the Oracle.
  const again = await open({ pathbuilder: { build: b } })
  assert.deepEqual(again.importReport.spells.differs.filter((d) => d.key === 'class:oracle'), [])
})

test('a Summoner’s repertoire and focus spells are written as Pathbuilder wrote anya’s', async () => {
  const original = real('anya')
  // #800: her spells come in by the import, the ones from books the rules bundle doesn't carry among them.
  const s = await open({ pathbuilder: { build: original } })
  const [anyas] = original.spellCasters
  const theirs = anyas
  const { b } = exported(s)
  assert.equal(b.spellCasters.length, 1)
  // Impossible Magic gives a 2nd-level summoner two slots; the export of the time has one.
  assert.deepEqual(sorted(b.spellCasters[0]), sorted({ ...theirs, perDay: [5, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] }))
  assert.deepEqual(b.focus, original.focus)
  assert.equal(b.focusPoints, original.focusPoints)
  assert.equal(b.proficiencies.castingPrimal, original.proficiencies.castingPrimal)
})

test('a signature spell is listed as left out, and the sheet function reads the casters', async () => {
  const s = await open({ pathbuilder: { build: real('anya') } })
  apply(s, { type: 'learnSpell', source: 'class:summoner', spell: 'spell:interposing-earth', rank: 1 }, { type: 'setLevel', level: 3 },
    { type: 'setSignature', source: 'class:summoner', spell: 'spell:interposing-earth', rank: 1, on: true })
  const { b, losses } = exported(s)
  assert.deepEqual(names(losses, 'out').filter((l) => l.includes('signature')), ['1 signature spell: Summoner'])
  const [caster] = deriveStats(b).casters
  assert.equal(caster.dc.value, s.view.sheet.stats['spell-dc:class:summoner'].value)
})

test('a spellbook is written whole, preparations at their slot’s rank, the curriculum spell last', async () => {
  const s = choose(await open(), { ...origin('Wizard'), 'granted:class:arcane-school': 'classFeature:school-of-battle-magic' })
  apply(s, { type: 'setLevel', level: 3 })
  const source = 'class:wizard'
  for (const spell of ['grease', 'fear', 'breathe-fire', 'shield', 'fireball']) apply(s, { type: 'learnSpell', source, spell: `spell:${spell}` })
  apply(s, { type: 'setCantrip', source, spell: 'spell:shield' })
  for (const [rank, spell] of [[1, 'breathe-fire'], [1, 'grease'], [1, 'grease'], [1, 'grease'], [2, 'fear'], [2, 'grease'], [2, 'fear']]) apply(s, { type: 'prepare', source, rank, spell: `spell:${spell}` })
  const [wizard] = exported(s).b.spellCasters
  assert.deepEqual(Object.keys(wizard), Object.keys(real('necrologist-horde').spellCasters[0]))
  assert.deepEqual([wizard.name, wizard.magicTradition, wizard.spellcastingType, wizard.ability, wizard.perDay.slice(0, 3)], ['Wizard', 'arcane', 'prepared', 'int', [6, 4, 3]])
  assert.deepEqual(wizard.spells.map((g) => [g.spellLevel, [...g.list].sort()]), [[0, ['Shield']], [1, ['Breathe Fire', 'Fear', 'Grease']], [3, ['Fireball']]])
  assert.deepEqual(wizard.prepared, [{ spellLevel: 0, list: ['Shield'] }, { spellLevel: 1, list: ['Grease', 'Grease', 'Grease', 'Breathe Fire'] }, { spellLevel: 2, list: ['Fear', 'Grease', 'Fear'] }])
})

test('a cleric’s font is Pathbuilder’s own caster, as in taraan’s export', async () => {
  const [, font] = real('taraan-skyseeker').spellCasters
  const s = choose(await open(), { ...origin('Cleric'), 'granted:class:deity-cleric': 'Sarenrae', 'granted:class:doctrine': 'Cloistered Cleric', 'class:divine-font#divineFont': 'heal' })
  apply(s, { type: 'setLevel', level: 2 }, { type: 'prepare', source: 'class:cleric', rank: 1, spell: 'spell:command' })
  const [cleric, mine] = exported(s).b.spellCasters
  assert.deepEqual([mine.name, mine.magicTradition, mine.spellcastingType, mine.ability, mine.innate, mine.spells], [font.name, font.magicTradition, font.spellcastingType, font.ability, font.innate, font.spells])
  assert.deepEqual(mine.perDay, font.perDay)
  assert.deepEqual([cleric.perDay.slice(0, 2), cleric.prepared, list(cleric, 1)], [[5, 3], [], ['Command']])
})

test('innate spells are one caster a feat, under its name, expert from 12th level, and others than daily are listed', async () => {
  const fighter = async (level) => {
    const s = choose(await open(), HUMAN_FIGHTER)
    return writePathbuilder(having(s, ['feat:bark-and-tendril', 'feat:boneyards-call'], { level, setup: (c) => ({ ...c, level }) }).view)
  }
  const { file, losses } = await fighter(11)
  const [bark, call] = file.build.spellCasters
  assert.deepEqual([bark.name, bark.innate, bark.ability, bark.spellcastingType, bark.magicTradition, bark.proficiency], ['Bark and Tendril', true, 'cha', 'prepared', 'primal', 2])
  assert.deepEqual([bark.perDay.slice(0, 3), list(bark, 2)], [[0, 0, 2], ['Entangling Flora', 'Oaken Resilience']])
  assert.deepEqual([call.name, list(call, 7), call.perDay[7]], ["Boneyard's Call", ['Interplanar Teleport'], 1])
  assert.deepEqual(names(losses, 'alt'), ["Interplanar Teleport (Boneyard's Call): 2 a week: listed as once a day"])
  assert.equal((await fighter(12)).file.build.spellCasters[0].proficiency, 4)
})

test('item spells and the player’s charge sources are all under Other Spells, and listed', async () => {
  const theirs = real('lithrei-woeborn').spellCasters.find((c) => c.name.startsWith('Other'))
  const s = choose(await open(), origin('Wizard'))
  give(s, { ring: 'equipment:doubling-rings' })
  apply(s, { type: 'setLevel', level: 3 },
    { type: 'setItemSpells', uid: 'ring', spells: { kind: 'staff', attached: true, tradition: 'arcane', charges: 2, spells: [{ spell: 'spell:daze' }, { spell: 'spell:fear' }] } },
    { type: 'addSource', name: 'Scroll case', kind: 'uses', tradition: 'arcane', ability: 'int', charges: 2 },
    { type: 'addSourceSpell', source: 'custom:1', spell: 'spell:fear' })
  const { b, losses } = exported(s)
  const other = b.spellCasters.find((c) => c.name === theirs.name)
  assert.deepEqual(Object.keys(other), Object.keys(theirs))
  assert.deepEqual([other.magicTradition, other.ability, other.spellcastingType, other.prepared], ['arcane', 'cha', 'prepared', []])
  assert.deepEqual(other.spells.map((g) => g.spellLevel), theirs.spells.map((g) => g.spellLevel))
  assert.deepEqual([list(other, 0), list(other, 1)], [['Daze'], ['Fear']])
  assert.deepEqual(names(losses, 'alt'), ['Doubling Rings: Its spells are under Other Spells', 'Scroll case: Under Other Spells, without its uses'])
})

test('animal companions are written in Pathbuilder’s fields', async () => {
  const [horse] = real('animal-companions-incredible').pets
  const s = choose(await open(), { class: 'Ranger', 'class-1': 'feat:animal-companion-ranger' })
  apply(s, { type: 'setLevel', level: 8 })
  choose(s, { 'class-4': 'feat:mature-animal-companion-ranger', 'class-8': 'feat:incredible-companion-ranger' })
  const set = (choice, value) => apply(s, { type: 'pet', pet: 'companion', choice, value })
  set('animal', 'animal:horse'); set('incredible', 'incredible:nimble'); set('barding', 'equipment:heavy-barding-large')
  const [pet] = exported(s).b.pets
  assert.deepEqual(Object.keys(pet), Object.keys(horse))
  assert.deepEqual({ ...pet, armor: horse.armor }, horse)

  set('name', 'Obaara')
  assert.equal(exported(s).b.pets[0].name, 'Obaara - Nimble Horse')
})

test('a familiar lists its abilities, and what was chosen inside them is listed as simplified', async () => {
  const [theirs] = real('pet-feat-familiar').familiars
  const s = choose(await open(), HUMAN_FIGHTER)
  apply(s, { type: 'setLevel', level: 3 })
  choose(s, { 'general-3': 'feat:pet' })
  const [{ key }] = s.view.pets
  const set = (choice, value) => apply(s, { type: 'pet', pet: key, choice, value })
  set('abilities', ['familiarAbility:tough', 'familiarAbility:climber'])
  const { b, losses } = exported(s)
  assert.deepEqual(b.familiars, [theirs])
  assert.deepEqual(losses, [])

  set('name', 'Adaze'); set('form', 'form:cat')
  set('abilities', ['familiarAbility:climber', 'familiarAbility:fast-movement'])
  set('speed', 'climb')
  const changed = exported(s)
  assert.equal(changed.b.familiars[0].name, 'Familiar (Adaze)')
  assert.deepEqual(names(changed.losses, 'out'), ['Adaze: Cat: Its form'])
  assert.deepEqual(names(changed.losses, 'alt'), ['Adaze: Fast Movement: Without its choice (Climb)'])
})

test('construct modifications are written as inventorMods, and the construct is listed', async () => {
  const theirs = real('inventor-construct-modifications').inventorMods
  const s = choose(await open(), { class: 'Inventor', 'granted:class:innovation': 'Construct Innovation' })
  apply(s, { type: 'setLevel', level: 15 })
  for (const [slot, name] of [['initial', 'wonder-gears'], ['breakthrough', 'durable-construction'], ['revolutionary', 'resistant-coating']]) {
    apply(s, { type: 'pet', pet: 'construct', choice: `mod:${slot}`, value: `constructModification:${name}` })
  }
  const { b, losses } = exported(s)
  assert.deepEqual(b.inventorMods, theirs)
  assert.deepEqual(b.pets, [])
  assert.deepEqual(names(losses, 'out').filter((l) => l.startsWith('Construct')), ['Construct companion: Pet: only its modifications are written'])
})

test('an eidolon’s innate spells are its own caster, and its other choices are listed', async () => {
  const s = choose(await open(), { ...origin('Summoner'), 'granted:class:eidolon': 'Beast Eidolon' })
  apply(s, { type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Magical Understudy' })
  const set = (choice, value) => apply(s, { type: 'pet', pet: 'eidolon', choice, value })
  set('spell:cantrip-1', 'spell:detect-magic'); set('preset', `preset:${s.view.pets[0].choices.find((c) => c.key === 'preset').options[0].name}`)
  const { b, losses } = exported(s)
  const eidolon = b.spellCasters.find((c) => c.name === 'Eidolon')
  assert.deepEqual([eidolon.innate, eidolon.magicTradition, eidolon.perDay[0], eidolon.spells], [false, 'primal', 1, [{ spellLevel: 0, list: ['Detect Magic'] }]])
  assert.deepEqual(b.feats.filter((f) => f[0] === 'Magical Understudy').length, 1)
  assert.ok(b.specials.includes('Beast Eidolon'))
  assert.deepEqual(names(losses, 'out').filter((l) => l.startsWith('Eidolon')), ['Eidolon: Pet: its attribute spread'])
})

test('an imported pet keeps its Pathbuilder name, and a familiar keeps every ability it came with', async () => {
  const oracle = real('many-pets-oracle')
  const s = await open({ pathbuilder: { build: structuredClone(oracle) } })
  assert.deepEqual(exported(s).b.pets.map((p) => p.name), oracle.pets.map((p) => p.name))
  assert.deepEqual(exported(s).b.familiars.map((f) => f.name), oracle.familiars.map((f) => f.name))
  const taraan = real('taraan-skyseeker')
  const t = await open({ pathbuilder: { build: structuredClone(taraan) } })
  assert.deepEqual(exported(t).b.familiars[0].abilities.sort(), taraan.familiars[0].abilities.sort())
})

test('focus spells, innate rows and rituals the rules do not grant are written back', async () => {
  const magus = readExport('pathmuncher/exports/315329-magus9.json').build
  const s = await open({ pathbuilder: { build: structuredClone(magus) } })
  assert.deepEqual(exported(s).b.focus.occult.int.focusCantrips, ['Shield (Archetype)'])

  const priest = readExport('pathmuncher/exports/generated/magus-04.json').build
  const p = await open({ pathbuilder: { build: structuredClone(priest) } })
  const innate = exported(p).b.spellCasters.find((c) => c.name === 'False Priest Form')
  assert.deepEqual([innate.innate, innate.spells], [true, [{ spellLevel: 0, list: ['Divine Lance', 'Haunting Hymn'] }]])

  const ritual = readExport('pathbuilder-exports/cy-an-copperbottom.json').build
  const r = await open({ pathbuilder: { build: structuredClone(ritual) } })
  assert.deepEqual(exported(r).b.rituals, ritual.rituals)
})
