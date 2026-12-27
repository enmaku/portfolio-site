// The plan: which slots there are, in what order, under which ids, and what happens to them when a choice changes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, ids, status, value, stat, HUMAN_FIGHTER } from './testing.js'
import { loadBundleFromDisk } from '../editor/rules/bundleFromDisk.js'
import { character } from './ladders/ladder.js'

test('the slots come in the order the choices depend on each other', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  assert.deepEqual(ids(s), [
    'details', 'ancestry', 'heritage', 'background', 'class', 'class#fighterSkill', 'boosts-1', 'skills:class', 'languages:start', 'granted:heritage', 'ancestry-1', 'class-1',
  ])
  assert.deepEqual(ids(s, 2), ['class-2', 'skill-2'])
  assert.deepEqual(ids(s, 3), ['skill-increase-3', 'general-3'])
  assert.deepEqual(ids(s, 5), ['class:fighter-weapon-mastery#fighterWeaponMastery', 'boosts-5', 'skill-increase-5', 'ancestry-5'])
})

test('a wizard gets a school and a thesis to choose, and the school keeps its slot when it changes', async () => {
  const s = choose(await open(), { class: 'Wizard' })
  assert.ok(ids(s).includes('granted:class:arcane-school') && ids(s).includes('granted:class:arcane-thesis'))
  assert.equal(ids(s).includes('class-1'), false)
  const options = s.view.choice('granted:class:arcane-school').options.map((o) => o.name)
  assert.ok(options.length >= 7, options.join())
  choose(s, { 'granted:class:arcane-school': options[0] })
  assert.equal(status(s, 'granted:class:arcane-school'), 'ok')
  choose(s, { class: 'Fighter' })
  assert.equal(s.view.slot('granted:class:arcane-school'), null)
  choose(s, { class: 'Wizard' })
  assert.equal(status(s, 'granted:class:arcane-school'), 'todo', 'the answer went with the class')
})

test('a feat that grants a feat opens a slot right after it, and taking it away flags the pick', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Natural Ambition' })
  assert.deepEqual(ids(s).slice(-3), ['ancestry-1', 'granted:ancestry-1', 'class-1'])
  const offered = s.view.choice('granted:ancestry-1').options
  assert.ok(offered.length > 3 && offered.every((o) => o.entry.system.level.value === 1 && o.entry.system.traits.value.includes('fighter')))
  choose(s, { 'granted:ancestry-1': 'Sudden Charge' })
  const r = s.apply({ type: 'choose', slot: 'ancestry-1', value: 'feat:haughty-obstinacy' })
  assert.deepEqual(r.flagged, ['granted:ancestry-1'])
  const orphan = s.view.slot('granted:ancestry-1')
  assert.equal(orphan.text, 'Sudden Charge')
  assert.equal(orphan.status, 'unmet')
  s.apply({ type: 'remove', slots: ['granted:ancestry-1'] })
  assert.equal(s.view.slot('granted:ancestry-1'), null)
  s.undo(); s.undo()
  assert.equal(status(s, 'granted:ancestry-1'), 'ok')
})

test('a choice inside a feat is a step under it, and follows the feat', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'granted:heritage': 'feat:canny-acumen' })
  assert.deepEqual(ids(s).slice(-4), ['granted:heritage', 'granted:heritage#cannyAcumen', 'ancestry-1', 'class-1'])
  assert.equal(value(s, 'save:will'), 4)
  choose(s, { 'granted:heritage#cannyAcumen': 'Will' })
  assert.equal(value(s, 'save:will'), 6)
  assert.deepEqual(stat(s, 'save:will').lines[1], { label: 'Expert (Canny Acumen)', value: 4, type: 'proficiency' })
  s.apply({ type: 'setLevel', level: 17 })
  assert.equal(stat(s, 'save:will').rank, 3)
})

test('a Lore can be typed or picked, once for each Additional Lore', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-2': 'feat:additional-lore', 'skill-4': 'feat:additional-lore' })
  s.apply({ type: 'setLevel', level: 4 })
  choose(s, { 'skill-2#lore': 'Engineering Lore', 'skill-4#lore': 'Clockwork Lore' })
  assert.equal(status(s, 'skill-2#lore'), 'ok')
  assert.equal(s.view.choice('skill-2#lore').options.find((o) => o.name === 'Engineering Lore').why, '')
  assert.equal(s.view.choice('skill-4#lore').options.find((o) => o.name === 'Engineering Lore').why, 'Not open to this character')
  assert.equal(status(s, 'skill-4#lore'), 'ok')
  assert.equal(value(s, 'skill:lore:Clockwork'), 4 + 4) // Int 0, expert from level 3 (Player Core, Additional Lore), level 4
  choose(s, { 'skill-4#lore': 'Engineering Lore' })
  assert.equal(status(s, 'skill-4#lore'), 'unmet')
})

test('a background that names a feat\'s choice answers it', async () => {
  const s = choose(await open(), { background: 'Scholar' })
  assert.deepEqual(ids(s).filter((id) => id.includes('#')), ['background#skill'])
  choose(s, { 'background#skill': 'Occultism' })
  assert.deepEqual(ids(s).filter((id) => id.includes('#')), ['background#skill'])
  assert.deepEqual(s.view.sheet.entries.find((e) => e.entry.id === 'feat:assurance').choices, ['Occultism'])
  assert.equal(value(s, 'skill:occultism'), 3)
  assert.equal(value(s, 'skill:lore:Academia'), 3)
})

test('trained skills: a skill trained twice gives a free pick, and Intelligence adds', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  assert.equal(s.view.choice('skills:class').count, 3)
  choose(s, { 'class#fighterSkill': 'Athletics' }) // Farmhand trains it already
  assert.equal(s.view.choice('skills:class').count, 4)
  choose(s, { 'boosts-1': { ...HUMAN_FIGHTER['boosts-1'], free: ['str', 'dex', 'con', 'int'] } })
  assert.equal(s.view.choice('skills:class').count, 5)
  assert.equal(s.view.choice('skills:class').options.find((o) => o.id === 'athletics').why, 'Already trained')
  choose(s, { 'skills:class': ['stealth', 'medicine', 'society', 'arcana'] })
  assert.equal(status(s, 'skills:class'), 'todo')
  choose(s, { 'skills:class': ['stealth', 'medicine', 'society', 'arcana', 'nature'] })
  assert.equal(status(s, 'skills:class'), 'ok')
  assert.equal(value(s, 'skill:arcana'), 1 + 2 + 1)
})

test('skill increases raise one rank and stop at the level\'s limit', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-increase-3': 'athletics', 'skill-increase-5': 'athletics' })
  s.apply({ type: 'setLevel', level: 3 })
  assert.equal(stat(s, 'skill:athletics').rank, 2)
  assert.equal(status(s, 'skill-increase-3'), 'ok')
  assert.equal(status(s, 'skill-increase-5'), 'unmet')
  assert.equal(s.view.choice('skill-increase-5').options.find((o) => o.id === 'athletics').why, 'Already expert')
  assert.equal(s.view.choice('skill-increase-7').options.find((o) => o.id === 'stealth').why, '')
})

test('languages: the ancestry\'s own, its extra ones and the Intelligence modifier', async () => {
  const s = choose(await open(), { ancestry: 'Human' })
  assert.deepEqual(s.view.sheet.languages.map((l) => l.name), ['Common'])
  assert.equal(s.view.choice('languages:start').count, 1)
  choose(s, { 'languages:start': ['language:elven'] })
  assert.equal(status(s, 'languages:start'), 'ok')
  assert.deepEqual(s.view.sheet.languages.map((l) => l.name), ['Common', 'Elven'])
  choose(s, { 'languages:start': [{ custom: 'Thieves\' cant' }] })
  assert.equal(s.view.slot('languages:start').text, 'Thieves\' cant')
})

test('boosts: a source can\'t raise one attribute twice, and boosts above +4 take two', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-1': { ...HUMAN_FIGHTER['boosts-1'], backgroundFree: ['con'] } })
  assert.equal(status(s, 'boosts-1'), 'todo', 'the two background boosts have to differ')
  choose(s, { 'boosts-1': HUMAN_FIGHTER['boosts-1'], 'boosts-5': { free: ['str', 'dex', 'con', 'wis'] }, 'boosts-10': { free: ['str', 'dex', 'con', 'wis'] } })
  const str = (level) => { s.apply({ type: 'setLevel', level }); return s.view.sheet.attributes.str }
  assert.equal(str(5).modifier, 4)
  assert.equal(str(5).partial, true)
  assert.equal(str(10).modifier, 5)
})

test('an elf has two fixed boosts and a flaw, or two free boosts instead', async () => {
  const s = choose(await open(), { ancestry: 'Elf' })
  const mods = () => Object.fromEntries(Object.entries(s.view.sheet.attributes).map(([k, a]) => [k, a.modifier]))
  assert.deepEqual(mods(), { str: 0, dex: 1, con: -1, int: 1, wis: 0, cha: 0 })
  choose(s, { 'boosts-1': { alternateAncestryBoosts: true, ancestry: ['str', 'con'] } })
  assert.deepEqual(mods(), { str: 1, dex: 0, con: 1, int: 0, wis: 0, cha: 0 })
})

test('a heritage of another ancestry is flagged, and accepting it stops the flag', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human' })
  const r = s.apply({ type: 'choose', slot: 'ancestry', value: 'ancestry:elf' })
  assert.deepEqual(r.flagged, ['heritage'])
  s.apply({ type: 'acknowledge', slot: 'heritage' })
  assert.equal(status(s, 'heritage'), 'acked')
})

test('a feat of another ancestry says whose it is, as a heritage row does', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Cooperative Nature' })
  s.apply({ type: 'setLevel', level: 3 })
  choose(s, { 'general-3': 'Ancestral Paragon', 'granted:general-3': 'Natural Ambition' })
  const r = s.apply({ type: 'choose', slot: 'ancestry', value: 'ancestry:dwarf' })
  assert.deepEqual(r.flagged, ['heritage', 'ancestry-1', 'granted:general-3'])
  const said = (slot) => s.view.slot(slot).problems.map((p) => `${p.text}: ${p.why}`)
  assert.deepEqual(said('heritage'), ['Human heritage: your ancestry is another one'])
  assert.deepEqual(said('ancestry-1'), ['Human feat: your ancestry is another one'])
  assert.deepEqual(said('granted:general-3'), ['Human feat: your ancestry is another one'])
})

test('a pick outside its slot reads with the article the slot takes: an ancestry feat slot, an archetype feat slot', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Toughness' })
  assert.deepEqual(s.view.slot('ancestry-1').problems.map((p) => `${p.text}: ${p.why}`), ['General feat: doesn\'t belong in an ancestry feat slot'])
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'archetype-2': 'Toughness' })
  assert.deepEqual(s.view.slot('archetype-2').problems.map((p) => `${p.text}: ${p.why}`), ['General feat: doesn\'t belong in an archetype feat slot'])
})

test('Free Archetype adds a slot at every even level; switched off, its picks stay but don\'t count', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setLevel', level: 4 })
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  assert.deepEqual(ids(s, 2), ['class-2', 'skill-2', 'archetype-2'])
  choose(s, { 'archetype-2': 'feat:medic-dedication' })
  assert.ok(s.view.sheet.entries.some((e) => e.entry.id === 'feat:medic-dedication'))
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: false })
  assert.deepEqual(ids(s, 4), ['class-4', 'skill-4'])
  assert.equal(status(s, 'archetype-2'), 'dormant')
  assert.ok(!s.view.sheet.entries.some((e) => e.entry.id === 'feat:medic-dedication'))
})

test('every ancestry, background and class opens and gives numbers', async () => {
  const { entries } = await loadBundleFromDisk()
  const s = await open()
  for (const e of entries.filter((x) => ['ancestry', 'background', 'class'].includes(x.category))) {
    const d = s.draft({ type: 'choose', slot: e.category, value: e.id }, { type: 'setLevel', level: 20 })
    for (const x of Object.values(d.sheet.stats)) assert.ok(Number.isInteger(x.value), `${e.id} ${x.key} ${x.value}`)
    assert.equal(new Set(d.plan.map((x) => x.id)).size, d.plan.length, `${e.id}: every slot id once`)
    for (const x of d.plan) if (!['feat', 'details'].includes(x.kind)) assert.ok(d.choice(x.id), x.id)
  }
})

test('going down a level keeps the later picks as plans, and going up brings them back', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Intimidating Strike', 'skill-increase-3': 'athletics', 'general-3': 'Toughness', 'boosts-5': { free: ['str', 'dex', 'con', 'wis'] } })
  s.apply({ type: 'setLevel', level: 5 })
  const [hp, will] = [value(s, 'hp'), value(s, 'save:will')]
  const picks = () => s.view.plan.filter((x) => x.level > 1 && x.text).map((x) => [x.id, x.text, x.status])
  const planned = picks()
  assert.equal(planned.length, 4)
  const r = s.apply({ type: 'setLevel', level: 2 })
  assert.deepEqual([r.flagged, r.removed], [[], []])
  assert.deepEqual(picks(), planned)
  assert.equal(value(s, 'hp'), 8 + 12 * 2) // no Toughness, Con +2
  assert.equal(stat(s, 'skill:athletics').rank, 1)
  const names = () => s.view.sheet.entries.map((e) => e.entry.name)
  assert.ok(names().includes('Intimidating Strike') && !names().includes('Toughness') && !names().includes('Bravery'))
  // A later pick can be changed while it is only planned.
  choose(s, { 'general-3': 'Fleet' })
  assert.equal(value(s, 'speed'), 25)
  s.undo()
  s.apply({ type: 'setLevel', level: 5 })
  assert.deepEqual([value(s, 'hp'), value(s, 'save:will')], [hp, will])
})

test('retraining is choosing again at the same slot', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'general-3': 'Toughness', 'general-7': 'Fleet' })
  s.apply({ type: 'setLevel', level: 8 })
  choose(s, { 'general-3': 'Incredible Initiative' })
  assert.equal(value(s, 'hp'), 8 + 12 * 8)
  assert.equal(status(s, 'general-7'), 'ok')
  assert.equal(value(s, 'speed'), 30)
  assert.equal(s.view.plan.filter((x) => x.text === 'Toughness').length, 0)
})

test('an orphaned granted feat names the feature that granted it, not the slot id', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  const slot = (re) => s.view.plan.find((x) => re.test(x.label))?.id
  choose(s, { [slot(/arcane school/i)]: 'classFeature:school-of-battle-magic', [slot(/thesis/i)]: 'Experimental Spellshaping' })
  choose(s, { [slot(/arcane thesis feat/i)]: 'Reach Spell' })
  s.apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  const row = s.view.plan.find((x) => x.text === 'Reach Spell')
  assert.equal(row.orphan, true)
  assert.equal(row.problems[0].text, 'Slot no longer granted')
  assert.match(row.problems[0].why, /Arcane Thesis/)
  assert.doesNotMatch(row.problems[0].why, /granted:|class:|feat:/)
})

test('lowering the level keeps a daily feat above it as a plan, under its own name, and raising it brings the slot back', async () => {
  const s = await character({ class: 'Exemplar', key: 'str' })
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'granted:class:divine-spark-and-ikons:firstIkon': 'Skin Hard as Horn', 'class-20': 'Cutting Without Blade', 'daily:cutting-without-blade': 'Gift of the Immortal Herb' })
  const r = s.apply({ type: 'setLevel', level: 7 })
  const row = s.view.plan.find((x) => x.text === 'Gift of the Immortal Herb')
  assert.deepEqual(r.flagged, [])
  assert.equal(row.status, 'ok')
  assert.notEqual(row.orphan, true)
  assert.equal(row.label, 'Daily feat')
  assert.equal(row.level, 20)
  s.apply({ type: 'setLevel', level: 20 })
  assert.equal(status(s, 'daily:cutting-without-blade'), 'ok')
})

test('a daily feat stays an orphan once another class can no longer grant its slot', async () => {
  const s = await character({ class: 'Exemplar', key: 'str' })
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'granted:class:divine-spark-and-ikons:firstIkon': 'Skin Hard as Horn', 'class-20': 'Cutting Without Blade', 'daily:cutting-without-blade': 'Gift of the Immortal Herb' })
  s.apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  s.apply({ type: 'setLevel', level: 7 })
  const row = s.view.plan.find((x) => x.text === 'Gift of the Immortal Herb')
  assert.equal(row.orphan, true)
  assert.equal(row.status, 'unmet')
  assert.equal(row.label, 'Daily feat')
  assert.equal(row.problems[0].text, 'Slot no longer granted')
})

test('lowering the level adds no second slot for a daily feat the character still has one for', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  s.apply({ type: 'setLevel', level: 20 })
  const slot = (re) => s.view.plan.find((x) => re.test(x.label))?.id
  choose(s, { [slot(/arcane school/i)]: 'classFeature:school-of-battle-magic', [slot(/thesis/i)]: 'Experimental Spellshaping' })
  choose(s, { 'daily:experimental-spellshaping': 'Reach Spell' })
  const r = s.apply({ type: 'setLevel', level: 7 })
  const rows = s.view.plan.filter((x) => x.id === 'daily:experimental-spellshaping')
  assert.equal(rows.length, 1)
  assert.deepEqual(r.flagged, [])
  assert.deepEqual([rows[0].level, rows[0].status, rows[0].text], [7, 'ok', 'Reach Spell'])
  s.apply({ type: 'setLevel', level: 20 })
  const back = s.view.plan.filter((x) => x.id === 'daily:experimental-spellshaping')
  assert.deepEqual(back.map((x) => [x.level, x.status]), [[20, 'ok']])
})

test('a daily feat still open at the character\'s own level keeps one row when the level goes down', async () => {
  const s = await character({ class: 'Fighter', key: 'str' })
  s.apply({ type: 'setLevel', level: 20 })
  const open = (slot, not) => s.view.choice(slot).options.find((o) => !o.why && o.id !== not).id
  const combat = open('daily:combat-flexibility')
  choose(s, { 'daily:combat-flexibility': combat, 'daily:improved-flexibility': open('daily:improved-flexibility', combat) })
  const r = s.apply({ type: 'setLevel', level: 12 })
  const rows = (id) => s.view.plan.filter((x) => x.id === id).map((x) => [x.level, x.status])
  assert.deepEqual(r.flagged, [])
  assert.deepEqual(rows('daily:combat-flexibility'), [[12, 'ok']])
  // Improved Flexibility comes at 15, so its answered slot stays a plan at the level it was answered.
  assert.deepEqual(rows('daily:improved-flexibility'), [[20, 'ok']])
})
