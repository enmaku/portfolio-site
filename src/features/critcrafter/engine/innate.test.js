// Innate spells from heritages and ancestry feats: rank, tradition and uses as each entry prints them (#761).
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, having, HUMAN_FIGHTER } from './testing.js'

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
