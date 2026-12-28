// Skills, Lores, languages, details, and the choices some entries carry inside them. Rules: Player Core, unless a test says otherwise.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, ids, status, value, stat, having, HUMAN_FIGHTER, withoutSkill } from './testing.js'

const languages = (s) => s.view.sheet.languages.map((l) => l.name)
const why = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)?.why
const level = (s, n) => s.apply({ type: 'setLevel', level: n })
const MULTILINGUAL = 'languages:skill-2:multilingual'
const INT = { free: ['int', 'dex', 'con', 'wis'] }

test('Multilingual asks for its two languages in a step right under it, and they go with the feat', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'languages:start': ['Elven'], 'skill-2': 'Multilingual' })
  level(s, 2)
  assert.deepEqual(ids(s, 2), ['class-2', 'skill-2', MULTILINGUAL])
  assert.equal(s.view.slot(MULTILINGUAL).grantedBy, 'skill-2')
  assert.equal(s.view.choice(MULTILINGUAL).count, 2)
  assert.equal(why(s, MULTILINGUAL, 'Elven'), 'Already known')
  choose(s, { [MULTILINGUAL]: ['Dwarven', 'Thieves\' Cant'] })
  assert.equal(status(s, MULTILINGUAL), 'ok')
  assert.deepEqual(languages(s), ['Common', 'Elven', 'Dwarven', 'Thieves\' Cant'])
  choose(s, { 'skill-2': 'Cat Fall' })
  assert.deepEqual(languages(s), ['Common', 'Elven'])
  choose(s, { 'skill-2': 'Multilingual' })
  assert.equal(status(s, MULTILINGUAL), 'todo', 'the answer went with the feat')
})

test('Multilingual gives one more language when Society becomes master', async () => {
  const s = choose(await open(), {
    ...HUMAN_FIGHTER, 'skills:class': ['society', 'stealth', 'arcana'], 'skill-2': 'Multilingual', 'skill-increase-3': 'society', 'skill-increase-7': 'society',
  })
  assert.equal(ids(s, 3).some((id) => id.startsWith('languages:')), false)
  assert.ok(ids(s, 7).includes('languages:int-7'))
  assert.equal(s.view.choice('languages:int-7').count, 1)
})

test('a language an entry teaches by itself is known', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Druid Dedication' })
  assert.equal(languages(s).includes('Wildsong'), false)
  level(s, 2)
  assert.ok(languages(s).includes('Wildsong'))
})

test('a chosen language the character gets anyway is flagged and has to be chosen again', async () => {
  const s = choose(await open(), { ancestry: 'Human', 'languages:start': ['Elven'] })
  assert.equal(status(s, 'languages:start'), 'ok')
  const r = s.apply({ type: 'choose', slot: 'ancestry', value: 'ancestry:elf' })
  assert.deepEqual(r.flagged, ['languages:start'])
  assert.match(s.view.slot('languages:start').problems[0].why, /already known/)
})

test('a typed language or Lore that exists is that one, however it is written', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'languages:start': ['  elven '], 'skills:class': ['lore:warfare', 'lore:farming', 'lore:Clockwork toys'] })
  assert.deepEqual(s.view.slot('languages:start').value, [{ id: 'language:elven', name: 'Elven' }])
  assert.deepEqual(s.view.slot('skills:class').value, ['lore:Warfare', 'lore:Farming', 'lore:Clockwork toys'])
  assert.equal(status(s, 'skills:class'), 'unmet', 'Farmhand trains Farming Lore already')
  choose(s, { 'languages:start': ['common'] })
  assert.equal(status(s, 'languages:start'), 'unmet')
})

test('a Lore of any name is a trained skill like the others, and a skill increase can raise it', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skills:class': ['stealth', 'arcana', 'lore:Clockwork'], 'skill-increase-3': 'lore:Clockwork' })
  assert.equal(status(s, 'skills:class'), 'ok')
  assert.equal(value(s, 'skill:lore:Clockwork'), 0 + 2 + 1)
  level(s, 3)
  assert.equal(value(s, 'skill:lore:Clockwork'), 0 + 4 + 3)
  const { options } = s.view.choice('skill-increase-3')
  assert.deepEqual(options.slice(16).map((o) => [o.name, o.rank]).sort(), [['Clockwork Lore', 1], ['Farming Lore', 1]])
  assert.equal(options.length, 18)
})

test('every rise of Intelligence adds a skill and a language at its own level', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'boosts-5': INT, 'boosts-10': INT })
  assert.deepEqual([5, 10, 15].map((l) => ids(s, l).filter((id) => /:int-/.test(id))), [['skills:int-5', 'languages:int-5'], ['skills:int-10', 'languages:int-10'], []])
  assert.equal(s.view.choice('skills:class').count, 3, 'level 1 is not touched')
  assert.deepEqual([s.view.choice('skills:int-5').count, s.view.choice('languages:int-5').count], [1, 1])
  assert.equal(why(s, 'skills:int-5', 'Athletics'), 'Already trained')
  choose(s, { 'skills:int-5': ['lore:Clockwork'], 'languages:int-5': ['Dwarven'], 'skill-increase-5': 'lore:Clockwork' })
  assert.deepEqual([status(s, 'skills:int-5'), status(s, 'languages:int-5')], ['ok', 'ok'])
  level(s, 4)
  assert.equal(stat(s, 'skill:lore:Clockwork')?.rank || 0, 0)
  assert.equal(languages(s).includes('Dwarven'), false)
  level(s, 5)
  assert.equal(value(s, 'skill:lore:Clockwork'), 1 + 4 + 5)
  assert.ok(languages(s).includes('Dwarven'))
})

test('a rise from -1 to 0 adds nothing', async () => {
  const s = choose(await open(), { ancestry: 'Leshy', class: 'Fighter', 'boosts-5': INT, 'boosts-10': INT })
  assert.equal(s.view.sheet.attributes.int.modifier, -1)
  assert.deepEqual([5, 10].map((l) => ids(s, l).filter((id) => /:int-/.test(id))), [[], ['skills:int-10', 'languages:int-10']])
})

test('a languages step with no picks to make is ok and lists the languages known', async () => {
  const s = choose(await open(), {
    ancestry: 'Bugbear', heritage: 'Kardan Bugbear', background: 'Farmhand', class: 'Fighter', 'class#fighterSkill': 'Acrobatics',
    'boosts-1': { ancestry: ['str', 'dex'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'dex', 'con', 'wis'] },
  })
  assert.equal(s.view.sheet.attributes.int.modifier, -1)
  assert.equal(s.view.choice('languages:start').count, 0)
  const slot = s.view.slot('languages:start')
  assert.equal(slot.status, 'ok')
  assert.equal(slot.text, 'Common, Goblin')
})

test('a feat granted twice counts twice: each Additional Lore has its own Lore', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-2': 'Additional Lore', 'skill-2#lore': 'Engineering Lore', 'skill-4': 'Settlement Scholastics' })
  level(s, 4)
  const own = ids(s, 4).slice(ids(s, 4).indexOf('skill-4'))
  assert.deepEqual(own, ['skill-4', 'granted:skill-4:additional-lore#lore', 'languages:skill-4:settlement-scholastics'])
  choose(s, { 'granted:skill-4:additional-lore#lore': 'Absalom Lore' })
  assert.equal(value(s, 'skill:lore:Absalom'), 0 + 4 + 4)
})

test('the same entry granted twice by one feat gives two steps', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Linguist Dedication' })
  const steps = ids(s, 2).filter((id) => id.startsWith('languages:'))
  assert.equal(steps.length, 2)
  assert.deepEqual(steps.map((id) => s.view.choice(id).count), [2, 2])
  assert.equal(status(s, steps[1]), 'todo')
  choose(s, { [steps[0]]: ['Dwarven', 'Elven'], [steps[1]]: ['Fey', 'Elven'] })
  assert.deepEqual(steps.map((id) => status(s, id)), ['ok', 'unmet'])
})

test('choosing the same feat again keeps the answers inside it', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-2': 'Assurance', 'skill-2#assurance': 'Athletics' })
  const { changed } = s.apply({ type: 'choose', slot: 'skill-2', value: 'feat:assurance' })
  assert.equal(changed, false)
  choose(s, { 'skill-2': 'Additional Lore' })
  choose(s, { 'skill-2': 'Assurance' })
  assert.equal(status(s, 'skill-2#assurance'), 'todo')
})

test('answers inside what a feat grants go when the feat changes, even to one that grants the same', async () => {
  const inside = 'granted:skill-4:additional-lore#lore'
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-4': 'Settlement Scholastics', [inside]: 'Absalom Lore' })
  choose(s, { 'skill-4': 'feat:nephilim-lore' }) // not a skill feat, but it grants Additional Lore too
  assert.equal(status(s, inside), 'todo')
})

test('two skill choices in one feat are told apart, and the second can\'t repeat the first', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Natural Skill' })
  assert.deepEqual(ids(s).filter((id) => id.startsWith('ancestry-1#')).map((id) => s.view.slot(id).label), ['Natural Skill: skill one', 'Natural Skill: skill two'])
  choose(s, { 'ancestry-1#skillOne': 'Stealth', 'ancestry-1#skillTwo': 'Stealth' })
  assert.equal(status(s, 'ancestry-1#skillTwo'), 'unmet')
  assert.equal(why(s, 'ancestry-1#skillTwo', 'Stealth'), 'Already trained')
})

test('a skill choice that repeats an earlier one says so, and the earlier one stays ok (#937)', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'ancestry-1': 'Natural Skill' })
  choose(s, { 'ancestry-1#skillOne': 'Stealth', 'ancestry-1#skillTwo': 'Stealth' })
  assert.equal(status(s, 'ancestry-1#skillOne'), 'ok')
  assert.deepEqual(s.view.slot('ancestry-1#skillTwo').problems.map((p) => [p.code, p.why]), [['taken-twice', 'each skill takes a different one']])
})

test('a feat that trains any skill takes a Lore too', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'granted:heritage': 'Skill Training' })
  const inside = 'granted:heritage#skill'
  assert.ok(s.view.choice(inside).lores.includes('Warfare Lore'))
  choose(s, { [inside]: 'Clockwork Lore' })
  assert.equal(status(s, inside), 'ok')
  assert.equal(value(s, 'skill:lore:Clockwork'), 0 + 2 + 1)
  choose(s, { [inside]: 'farming lore' })
  assert.equal(status(s, inside), 'unmet')
  choose(s, { [inside]: 'Stealth' })
  assert.equal(status(s, inside), 'ok')
  assert.equal(s.view.choice('skill-2').lores, undefined)
})

test('Assurance says what a skill lacks, and offers no new Lore', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'skill-2': 'Assurance' })
  const c = s.view.choice('skill-2#assurance')
  assert.equal(c.lores, undefined)
  assert.equal(why(s, 'skill-2#assurance', 'Arcana'), 'Not trained')
  assert.equal(why(s, 'skill-2#assurance', 'Farming Lore'), '')
})

test('options that read the same are one, and follow the character', async () => {
  // Dandy Dedication (Player Core 2): trained in Deception and Society, or expert in one already trained.
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Dandy Dedication' })
  const inside = 'class-2#deceptionRank'
  assert.deepEqual(s.view.choice(inside).options.map((o) => [o.name, o.why]), [['Deception', '']])
  choose(s, { [inside]: 'Deception' })
  level(s, 2)
  assert.equal(stat(s, 'skill:deception').rank, 1)
  choose(s, { 'skills:class': ['deception', 'stealth', 'arcana'] })
  assert.equal(status(s, inside), 'ok')
  assert.equal(stat(s, 'skill:deception').rank, 2)
})

test('a listed choice whose predicates name a skill is not a skill-rank choice', async () => {
  // Dandy and Linguist Dedication list numeric ranks of a fixed skill; the runesmith feats list traditions whose skill must be trained.
  const dandy = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Dandy Dedication' })
  assert.deepEqual(dandy.view.choice('class-2#deceptionRank').options.map((o) => [o.rank, o.why]), [[undefined, '']])
  const linguist = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Linguist Dedication' })
  const ranks = linguist.view.choice('class-2#rank').options
  assert.deepEqual(ranks.map((o) => [o.name, o.rank]), [['Trained', undefined], ['Expert', undefined]])
  assert.equal(ranks.some((o) => /untrained/i.test(o.why)), false)
  const { view } = having(await open(), ['feat:backup-runic-enhancement', 'feat:maze-of-runes', 'feat:writing-on-the-wall'])
  const traditions = view.build.slots.filter((x) => x.kind === 'choice' && x.id.endsWith('#tradition'))
  assert.deepEqual(traditions.map((x) => x.ranks), [false, false, false])
})

test('options have readable names', async () => {
  const s = choose(await open(), { ancestry: 'Human', class: 'Wizard', 'class-2': 'Fighter Dedication', 'general-3': 'Armor Proficiency' })
  assert.deepEqual(s.view.choice('class-2#attribute').options.map((o) => o.name), ['Strength', 'Dexterity'])
  assert.deepEqual(s.view.choice('general-3#armorProficiency').options.map((o) => o.name), ['Light', 'Medium', 'Heavy'])
  choose(s, { 'general-3': 'feat:sprites-spark' })
  const names = s.view.choice('general-3#spriteSpark').options.map((o) => o.name)
  assert.equal(new Set(names).size, 13)
  assert.ok(names.includes('Pixie'))
})

test('Adopted Ancestry offers every ancestry but your own', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'general-3': 'Adopted Ancestry' })
  const names = s.view.choice('general-3#ancestry').options.map((o) => o.name)
  assert.ok(names.includes('Elf') && !names.includes('Human'))
})

test('Adapted Cantrip offers every tradition but the character’s own', async () => {
  for (const [cls, own] of [['Wizard', 'Arcane'], ['Cleric', 'Divine'], ['Bard', 'Occult'], ['Druid', 'Primal']]) {
    const s = choose(await open(), { ...withoutSkill(HUMAN_FIGHTER), class: cls, 'ancestry-1': 'Adapted Cantrip' })
    const slot = 'ancestry-1#adaptedCantripTradition'
    assert.deepEqual(s.view.choice(slot).options.map((o) => [o.name, !!o.why]), [
      ['Arcane', own === 'Arcane'], ['Divine', own === 'Divine'], ['Occult', own === 'Occult'], ['Primal', own === 'Primal'],
    ], cls)
    choose(s, { [slot]: own.toLowerCase() })
    assert.deepEqual(s.view.slot(slot).problems.map((p) => [p.code, p.text]), [['not-open', own]], cls)
    assert.equal(status(s, slot), 'unmet', cls)
    const other = own === 'Arcane' ? 'divine' : 'arcane'
    choose(s, { [slot]: other })
    assert.deepEqual([status(s, slot), s.view.slot(slot).problems], ['ok', []], cls)
  }
})

test('a variant rule switched off keeps the answers inside its picks', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  choose(s, { 'archetype-2': 'Linguist Dedication' })
  const step = ids(s, 2).find((id) => id.startsWith('languages:'))
  choose(s, { [step]: ['Dwarven', 'Elven'] })
  level(s, 2)
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: false })
  assert.deepEqual(languages(s), ['Common'])
  s.apply({ type: 'setLevel', level: 3 }) // other changes meanwhile
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  assert.equal(s.view.slot(step).text, 'Dwarven, Elven')
})

test('name and details are the first step, and only the name is needed', async () => {
  const s = await open()
  assert.equal(s.view.plan[0].id, 'details')
  s.apply({ type: 'setDetails', name: '   ', details: { player: 'D.' } })
  assert.equal(status(s, 'details'), 'todo')
  s.apply({ type: 'setDetails', name: ' Ysolde ', details: { player: ' D. ', notes: '  ' } })
  assert.equal(status(s, 'details'), 'ok')
  assert.equal(s.view.sheet.name, 'Ysolde')
  assert.deepEqual(s.view.character.details, { player: 'D.' })
})

test('a feat granted by a pick whose rule is off is dormant with it, answers and all', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  choose(s, { 'archetype-2': 'Rogue Dedication' })
  choose(s, { 'granted:archetype-2': 'Assurance' })
  choose(s, { 'granted:archetype-2#assurance': 'Athletics' })
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: false })
  assert.deepEqual(s.view.plan.filter((x) => x.level === 2 && x.text).map((x) => [x.id, x.text, x.status]), [
    ['archetype-2', 'Rogue Dedication', 'dormant'], ['granted:archetype-2', 'Assurance', 'dormant'],
  ])
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  assert.equal(s.view.slot('granted:archetype-2#assurance').text, 'Athletics')
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: false })
  s.apply({ type: 'remove', slots: ['archetype-2'] })
  assert.equal(s.view.slot('granted:archetype-2'), null)
})

test('a choice between ranks, and one whose data names a skill without its field, train the skill', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'class-2': 'Linguist Dedication', 'class-2#rank': 'Trained', 'class-8': "Officer's Education" })
  choose(s, { 'class-8#firstTrainedSkill': 'Arcana', 'class-8#secondTrainedSkill': 'Stealth', 'class-8#expertSkill': 'Athletics', 'skill-increase-9': 'arcana' })
  level(s, 2)
  assert.equal(stat(s, 'skill:society').rank, 1)
  level(s, 8)
  assert.deepEqual(['arcana', 'stealth', 'athletics'].map((k) => stat(s, `skill:${k}`).rank), [1, 1, 2])
  level(s, 9)
  assert.equal(stat(s, 'skill:arcana').rank, 2)
})

test('every answer to a choice inside a feat can be taken', async () => {
  const s = choose(await open(), HUMAN_FIGHTER)
  level(s, 20)
  for (const e of s.view.book.list('feat').filter((x) => x.system.rules?.some((r) => r.key === 'ChoiceSet'))) {
    const put = { type: 'choose', slot: 'class-20', value: e.id }
    const d = s.draft(put)
    for (const slot of d.plan.filter((x) => x.kind === 'choice' && x.id.startsWith('class-20#'))) {
      const { options } = d.choice(slot.id)
      assert.equal(new Set(options.map((o) => o.name)).size, options.length, `${slot.id}: every option reads differently`)
      for (const o of options.filter((x) => !x.why).slice(0, 3)) {
        const after = s.draft(put, { type: 'choose', slot: slot.id, value: o.id }).slot(slot.id)
        assert.deepEqual([after.text, after.status], [o.name, 'ok'], slot.id)
      }
    }
  }
})

test('a stored answer the rules no longer offer can be chosen again as it is, and its picker lists the new options', async () => {
  const s = choose(await open(), { ancestry: 'Human', class: 'Wizard' })
  level(s, 2)
  choose(s, { 'class-2': 'Adapted Cantrip', 'class-2#adaptedCantripTradition': 'Divine', 'class-2#cantrip': 'Divine Lance' })
  choose(s, { 'class-2#adaptedCantripTradition': 'Occult' })
  const slot = s.view.slot('class-2#cantrip')
  assert.deepEqual([slot.text, slot.status, slot.problems[0]?.code], ['Divine Lance', 'unmet', 'not-an-option'])
  const d = s.draft({ type: 'choose', slot: slot.id, value: slot.value })
  assert.equal(d.slot(slot.id).status, 'unmet', 'still flagged until it is replaced')
  assert.ok(d.choice(slot.id).options.some((o) => o.name === 'Daze'))
  assert.ok(!d.choice(slot.id).options.some((o) => o.name === 'Divine Lance'))
  assert.throws(() => s.draft({ type: 'choose', slot: slot.id, value: 'spell:not-a-cantrip' }), /is not one of its options/)
  choose(s, { 'class-2#cantrip': 'Daze' })
  assert.equal(status(s, 'class-2#cantrip'), 'ok')
})
