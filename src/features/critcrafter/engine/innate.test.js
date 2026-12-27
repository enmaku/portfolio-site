// Innate spells from heritages and ancestry feats: rank, tradition and uses as each entry prints them (#761).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, having, HUMAN_FIGHTER, withoutSkill } from './testing.js'

const spells = async (ids, { level = 1, setup } = {}) => {
  const session = await open()
  return having(session, ids, { level, setup }).view.sheet.innate.map(({ spell, rank, tradition, uses, per }) => ({ spell: spell.split(':')[1], rank, tradition, uses, per }))
}

test('a cantrip is cast at will, at half the level rounded up', async () => {
  assert.deepEqual(await spells(['heritage:seer-elf'], { setup: (c) => ({ ...c, level: 19 }) }), [{ spell: 'detect-magic', rank: 10, tradition: 'arcane', uses: null, per: null }])
})

test('a ranked innate spell has its printed rank and uses', async () => {
  assert.deepEqual(await spells(['feat:bark-and-tendril']), [
    { spell: 'entangling-flora', rank: 2, tradition: 'primal', uses: 1, per: 'day' },
    { spell: 'oaken-resilience', rank: 2, tradition: 'primal', uses: 1, per: 'day' },
  ])
  assert.deepEqual(await spells(['feat:boneyards-call']), [{ spell: 'interplanar-teleport', rank: 7, tradition: 'divine', uses: 2, per: 'week' }])
})

test('a spell heightened at a level follows it', async () => {
  const rank = async (level) => (await spells(['feat:call-of-the-green-man'], { setup: (c) => ({ ...c, level }) }))[0].rank
  assert.deepEqual([await rank(13), await rank(17)], [5, 6])
})

test('a chosen cantrip is picked from the printed list and then cast', async () => {
  const session = await open()
  choose(session, { ...HUMAN_FIGHTER, ancestry: 'Elf', heritage: 'Ancient Elf', 'ancestry-1': 'Otherworldly Magic' })
  const step = session.view.plan.find((s) => s.id.startsWith('ancestry-1#'))
  const names = session.view.choice(step.id).options.map((o) => o.name)
  assert.ok(names.includes('Shield') && !names.includes('Guidance'))
  choose(session, { [step.id]: 'Shield' })
  assert.deepEqual(session.view.sheet.innate.map((s) => [s.name, s.tradition]), [['Shield', 'arcane']])
})

test('a fadrim lineage feat replaces the light cantrip', async () => {
  const cast = async (ids) => (await spells(ids)).map((s) => s.spell)
  assert.deepEqual(await cast(['heritage:fadrim']), ['light'])
  assert.deepEqual(await cast(['heritage:fadrim', 'feat:warrior-fadrim']), ['shield'])
})

test('wellspring gnome and makari lizardfolk change the tradition of their ancestry’s spells', async () => {
  const session = await open()
  choose(session, { ...HUMAN_FIGHTER, ancestry: 'Gnome', heritage: 'Wellspring Gnome' })
  choose(session, { 'heritage#tradition': 'divine' })
  const { view } = having(session, ['feat:first-world-adept'])
  assert.deepEqual(view.sheet.innate.filter((s) => s.spell !== null && s.from === 'First World Adept').map((s) => s.tradition), ['divine', 'divine'])
  assert.deepEqual((await spells(['heritage:makari-lizardfolk', 'feat:ancestral-form'])).map((s) => s.tradition), ['divine'])
})

test('an innate spell has the attack and DC of Charisma, trained or the better spellcasting proficiency', async () => {
  const session = await open()
  choose(session, { ...HUMAN_FIGHTER })
  const fighter = having(session, ['feat:bark-and-tendril'])
  assert.deepEqual([fighter.view.sheet.stats['spell-dc:innate:primal'].value, fighter.view.sheet.stats['spell-attack:innate:primal'].value], [13, 3])
  const wizard = await open()
  const rest = withoutSkill(HUMAN_FIGHTER)
  choose(wizard, { ...rest, class: 'Wizard' })
  assert.equal(having(wizard, ['feat:bark-and-tendril'], { level: 7, setup: (c) => ({ ...c, level: 7 }) }).view.sheet.stats['spell-dc:innate:primal'].rank, 2)
})

test('uses are table state; a pool is shared, and each fan feat adds its own use to the tengu’s', async () => {
  const session = await open()
  choose(session, { ...HUMAN_FIGHTER })
  const rows = (ids) => having(session, ids).view.sheet.innate
  assert.deepEqual([...new Set(rows(['feat:trickster-tengu']).map((r) => `${r.key} ${r.max}`))], ['pool:trickster-tengu 1'])
  assert.deepEqual([...new Set(rows(['feat:tengu-feather-fan', 'feat:wind-gods-fan']).map((r) => `${r.key} ${r.max}`))], ['pool:tengu-fan 2'])
})

test('a week’s use comes back on an extended rest, a day’s after a night', async () => {
  const session = await open()
  choose(session, { ...HUMAN_FIGHTER, ancestry: 'Elf', heritage: 'Ancient Elf', 'ancestry-1': 'Otherworldly Magic' })
  session.apply({ type: 'choose', slot: 'class-1', value: 'feat:boneyards-call' })
  const row = () => session.view.sheet.innate.find((r) => r.per === 'week')
  session.apply({ type: 'useInnate', key: row().key, used: 1 })
  session.apply({ type: 'rest', kind: '24h' })
  assert.equal(row().used, 1)
  session.apply({ type: 'rest', kind: 'extended' })
  assert.equal(row().used, 0)
})

test('Arcane Sense is cast at a rank that follows Arcana, and a Blessed background gives Guidance', async () => {
  assert.deepEqual(await spells(['feat:arcane-sense']), [{ spell: 'detect-magic', rank: 1, tradition: 'arcane', uses: null, per: null }])
  assert.deepEqual((await spells(['background:blessed'])).map((s) => [s.spell, s.tradition]), [['guidance', 'divine']])
})

test('Adapted Cantrip’s pick joins the class’s spells, not the innate ones', async () => {
  const session = await open()
  const rest = withoutSkill(HUMAN_FIGHTER)
  choose(session, { ...rest, class: 'Wizard' })
  session.apply({ type: 'choose', slot: 'class-2', value: 'feat:adapted-cantrip' })
  session.apply({ type: 'setLevel', level: 2 })
  choose(session, { 'class-2#adaptedCantripTradition': 'divine' })
  const step = session.view.plan.find((s) => s.id.startsWith('class-2#') && s.id !== 'class-2#adaptedCantripTradition')
  choose(session, { [step.id]: 'Guidance' })
  const [wizard] = session.view.casting
  assert.ok(wizard.spellbook.some((r) => r.name === 'Guidance'))
  session.apply({ type: 'setCantrip', source: wizard.key, spell: 'spell:guidance' })
  assert.ok(!session.view.casting[0].issues.some((t) => t.includes('Guidance')))
  assert.equal(session.view.sheet.stats['spell-dc:innate:divine'], undefined)
})

// Player Core 2, Archaeologist: Magical Scholastics and Greater Magical Scholastics (#765).
test('the Archaeologist’s scholastics are occult innate spells, as each feat prints them', async () => {
  assert.deepEqual(await spells(['feat:archaeologist-dedication', 'feat:magical-scholastics'], { level: 4, setup: (c) => ({ ...c, level: 4 }) }), [
    { spell: 'detect-magic', rank: 2, tradition: 'occult', uses: null, per: null },
    { spell: 'guidance', rank: 2, tradition: 'occult', uses: null, per: null },
    { spell: 'read-aura', rank: 2, tradition: 'occult', uses: null, per: null },
  ])
})

test('Greater Magical Scholastics’ veil is heightened to half the level rounded up', async () => {
  const ids = ['feat:archaeologist-dedication', 'feat:greater-magical-scholastics']
  const listed = (level) => spells(ids, { level, setup: (c) => ({ ...c, level }) }).then((list) => list.map(({ spell, rank, uses, per }) => ({ spell, rank, uses, per })))
  assert.deepEqual(await listed(10), [
    { spell: 'augury', rank: 2, uses: 1, per: 'day' },
    { spell: 'locate', rank: 3, uses: 1, per: 'day' },
    { spell: 'veil-of-privacy', rank: 5, uses: 1, per: 'day' },
  ])
  assert.deepEqual(await listed(20), [
    { spell: 'augury', rank: 2, uses: 1, per: 'day' },
    { spell: 'locate', rank: 3, uses: 1, per: 'day' },
    { spell: 'veil-of-privacy', rank: 10, uses: 1, per: 'day' },
  ])
})
