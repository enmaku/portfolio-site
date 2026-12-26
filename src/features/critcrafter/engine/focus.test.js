// Focus spells: the pool, and the attack and DC of the class or feat that gave each (#739). Numbers are Player Core's.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, having, stat, value, HUMAN_FIGHTER, withoutSkill } from './testing.js'
import { isStatKey } from './statKeys.js'

const ORIGIN = withoutSkill(HUMAN_FIGHTER)
const WIZARD = { ...ORIGIN, class: 'Wizard' }

const fighter = async () => choose(await open(), HUMAN_FIGHTER)
const names = (view) => view.sheet.focus.spells.map((s) => s.name)
const at = (level) => (c) => ({ ...c, level })

test('a fighter has no focus pool', async () => {
  const s = await fighter()
  assert.deepEqual(s.view.sheet.focus, { spells: [], sources: {}, pool: 0, used: 0 })
  assert.equal(stat(s, 'focus-pool'), undefined)
})

test('the pool holds a point a focus spell, three at most, and cantrips add none', async () => {
  const s = await fighter()
  const pool = (ids) => having(s, ids).view.sheet.focus.pool
  assert.equal(pool(['feat:wind-jump']), 1)
  assert.equal(pool(['feat:wind-jump', 'feat:harmonize-self']), 2)
  assert.equal(pool(['feat:wind-jump', 'feat:harmonize-self', 'feat:shadows-web', 'feat:wild-winds-initiate']), 3)
  assert.equal(pool(['classFeature:link-spells']), 1) // Boost Eidolon is a link cantrip
})

test('each source casts with its own tradition, attribute and proficiency', async () => {
  const s = having(await fighter(), ['feat:blessed-one-dedication', 'feat:force-fang'])
  const { sources } = s.view.sheet.focus
  assert.deepEqual([sources['blessed-one'].tradition, sources['blessed-one'].attribute, sources.magus.tradition, sources.magus.attribute], ['divine', 'cha', 'arcane', 'int'])
  // Trained at level 1: 10 + 0 (Charisma) + 3, and Intelligence 0.
  assert.equal(value(s, 'spell-dc:focus:blessed-one'), 13)
  assert.equal(value(s, 'spell-attack:focus:magus'), 3)
  assert.ok(isStatKey('spell-dc:focus:blessed-one') && isStatKey('spell-attack:focus:magus'))
})

test('a focus spell is heightened to half the level, rounded up', async () => {
  const s = having(await fighter(), ['feat:wind-jump'], { level: 7, setup: at(7) })
  assert.equal(s.view.sheet.focus.spells[0].rank, 4)
})

test('the class’s own proficiency follows its class features; an archetype’s stays with the archetype', async () => {
  const session = await open()
  choose(session, { ...WIZARD })
  const dcs = (level) => {
    const s = having(session, ['feat:wind-jump'], { level, setup: at(level) })
    return { wizard: stat(s, 'spell-dc:class:wizard'), monk: stat(s, 'spell-dc:focus:monk') }
  }
  assert.equal(dcs(7).wizard.rank, 2)
  assert.equal(dcs(7).monk.rank, 1)
})

test('a monk’s qi spells are trained, expert from Monk Expertise, and divine or occult as first chosen', async () => {
  const session = await open()
  choose(session, { ...ORIGIN, class: 'Monk' })
  const step = session.view.plan.find((x) => x.level === 1 && x.id.startsWith('class-1'))
  choose(session, { [step.id]: 'feat:qi-spells' })
  const own = session.view.plan.filter((x) => x.id.startsWith(`${step.id}#`)).map((x) => x.id)
  assert.deepEqual(own, [`${step.id}#qiTradition`, `${step.id}#qiSpell`])
  choose(session, { [own[0]]: 'occult', [own[1]]: 'spell:qi-rush' })
  assert.deepEqual(names(session.view), ['Qi Rush'])
  assert.equal(session.view.sheet.focus.sources.monk.tradition, 'occult')
  session.apply({ type: 'setLevel', level: 9 })
  assert.equal(session.view.sheet.focus.sources.monk.rank, 2)
})

test('the arcane school gives its school spell, and Advanced School Spell the next', async () => {
  const session = await open()
  choose(session, { ...WIZARD })
  const school = session.view.plan.find((x) => x.label === 'Arcane School' || x.label === 'Arcane school')
  choose(session, { [school.id]: 'School of Battle Magic' })
  assert.deepEqual(names(session.view), ['Force Bolt'])
  assert.equal(session.view.sheet.focus.pool, 1)
  assert.deepEqual(names(having(session, ['feat:advanced-school-spell']).view), ['Force Bolt', 'Energy Absorption'])
})

test('bloodline, mystery and domain spells come from the focus table', async () => {
  const s = await fighter()
  assert.deepEqual(names(having(s, ['classFeature:bloodline-angelic', 'classFeature:bloodline-spells', 'feat:advanced-bloodline']).view), ['Angelic Halo', 'Angelic Wings'])
  assert.equal(having(s, ['classFeature:bloodline-angelic', 'feat:basic-bloodline-spell']).view.sheet.focus.sources.sorcerer.tradition, 'divine')
  assert.deepEqual(names(having(s, ['classFeature:ancestors', 'feat:first-revelation']).view), ['Ancestral Touch'])
  const domain = having(s, [])
  domain.view.build.level = 1
  domain.view.build.add(domain.view.book.get('feat:domain-initiate'), { home: 'test:d', phase: 0, preset: { domainInitiate: 'fire' } })
  domain.view.build.level = 20
  domain.view.build.changed(1)
  assert.deepEqual(names(domain.view), ['Fire Ray'])
})

test('focus points are table state: spent, one back on Refocus, all back after a night', async () => {
  const session = await fighter()
  session.apply({ type: 'choose', slot: 'class-1', value: 'feat:wind-jump' })
  const view = () => session.view
  assert.equal(view().sheet.focus.pool, 1)
  session.apply({ type: 'useFocus', used: 5 })
  assert.equal(view().sheet.focus.used, 1)
  session.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(view().sheet.focus.used, 0)
  session.apply({ type: 'useFocus', used: 1 })
  session.apply({ type: 'rest', kind: '8h' })
  assert.equal(view().sheet.focus.used, 0)
})
