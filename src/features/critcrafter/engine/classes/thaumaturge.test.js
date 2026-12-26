// The Thaumaturge beyond its ladder (Dark Archive (Remastered), Thaumaturge): implements and their benefits, the multiclass archetype
// and the class feats' prerequisites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, give, stat, status } from '../testing.js'
import { hero } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const FIRST = 'granted:class:first-implement-and-esoterica'
const SECOND = 'granted:class:second-implement'
const THIRD = 'granted:class:third-implement'
const ADEPT = 'granted:class:implement-adept'
const ADEPT2 = 'granted:class:second-adept'
const PARAGON = 'granted:class:implement-paragon'

async function thaumaturge(implement = 'Amulet', level = 1, choices = {}) {
  const s = await hero({ class: 'Thaumaturge', key: 'cha', choices: { [FIRST]: implement } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
async function fighter(level, choices = {}) {
  const s = await hero({ class: 'Fighter', key: 'str', choices: { 'class#fighterSkill': 'Acrobatics' } })
  s.apply({ type: 'setLevel', level })
  return choose(s, choices)
}
const has = (s, id) => s.view.sheet.entries.some((e) => e.entry.id === id)
const names = (s, slot) => s.view.choice(slot).options.map((o) => o.name)
const option = (s, slot, name) => s.view.choice(slot).options.find((o) => o.name === name)
const moment = (s, key) => (stat(s, key).situational || []).map((m) => [m.label, m.value])
const line = (s, key, label) => moment(s, key).find(([l]) => label.test(l))?.[1]

test('each implement gives its item and its initiate benefit', async () => {
  const actions = { Amulet: 'action:amulets-abeyance', Bell: 'action:ring-bell', Censer: 'action:swing-the-censer', Chalice: 'action:drink-from-the-chalice', Mirror: 'action:mirrors-reflection', Wand: 'action:fling-magic', Weapon: 'action:implements-interruption', Shield: 'feat:shield-block' }
  for (const [name, id] of Object.entries(actions)) assert.ok(has(await thaumaturge(name), id), name)
  for (const name of ['Lantern', 'Regalia', 'Tome']) assert.ok(has(await thaumaturge(name), `classFeature:initiate-benefit-${name.toLowerCase()}`), name)
})

test('the second and third implements are each a different one, and give their initiate benefit', async () => {
  const s = await thaumaturge('Amulet', 15)
  assert.equal(option(s, SECOND, 'Amulet').status, 'unmet')
  choose(s, { [SECOND]: 'Mirror' })
  assert.ok(has(s, 'action:mirrors-reflection'))
  assert.equal(option(s, THIRD, 'Mirror').why, 'Already one of your implements')
  choose(s, { [THIRD]: 'Bell' })
  assert.ok(has(s, 'action:ring-bell'))
  assert.equal(status(s, SECOND), 'ok')
  assert.equal(status(s, THIRD), 'ok')
})

test('adept at 7th and 11th of the implements held by then, paragon at 17th of an adept one, Intense Implement the third', async () => {
  const s = await thaumaturge('Amulet', 20, { [SECOND]: 'Mirror', [THIRD]: 'Bell' })
  assert.deepEqual(names(s, ADEPT), ['Adept Benefit (Amulet)', 'Adept Benefit (Mirror)'])
  choose(s, { [ADEPT]: 'Adept Benefit (Mirror)' })
  assert.deepEqual(names(s, ADEPT2), ['Adept Benefit (Amulet)', 'Adept Benefit (Mirror)'])
  choose(s, { [ADEPT2]: 'Adept Benefit (Amulet)' })
  assert.deepEqual(names(s, PARAGON).sort(), ['Paragon Benefit (Amulet)', 'Paragon Benefit (Mirror)'])
  choose(s, { [PARAGON]: 'Paragon Benefit (Mirror)', 'class-18': 'Intense Implement' })
  choose(s, { 'granted:class-18': 'Adept Benefit (Bell)' })
  assert.equal(status(s, 'granted:class-18'), 'ok')
  assert.ok(has(s, 'classFeature:adept-benefit-bell') && has(s, 'classFeature:paragon-benefit-mirror'))
})

test("a wand's damage type, and its adept's second one", async () => {
  const s = await thaumaturge('Wand', 7)
  const initiate = s.view.plan.find((p) => /initiate-benefit-wand#/.test(p.id)).id
  choose(s, { [initiate]: 'fire', [ADEPT]: 'Adept Benefit (Wand)' })
  const adept = `${ADEPT}#adeptBenefitWand`
  assert.equal(status(s, ADEPT), 'ok')
  assert.equal(option(s, adept, 'Fire').why, 'Not open to this character')
})

test("Implement's Empowerment and every bonus of a held implement depend on the moment", async () => {
  const s = await thaumaturge('Regalia', 7)
  give(s, { sword: 'equipment:longsword' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  const sword = s.view.sheet.strikes.find((x) => x.uid === 'sword')
  assert.equal(line(s, sword.damage, /Empowerment/), 2)
  const own = stat(s, 'skill:diplomacy')
  assert.ok(!own.lines.some((l) => l.type === 'circumstance'))
  assert.equal(line(s, 'skill:diplomacy', /Regalia/), 1)
  assert.equal(line(s, 'save:will', /against fear/), 1)
})

test("Regalia's adept: +2 only with master proficiency, and its aura's bonuses", async () => {
  const s = await thaumaturge('Regalia', 11, { 'skills:class': ['diplomacy', 'society', 'medicine', 'stealth'], 'skill-increase-3': 'diplomacy', 'skill-increase-7': 'diplomacy', [ADEPT]: 'Adept Benefit (Regalia)' })
  assert.equal(stat(s, 'skill:diplomacy').rank, 3)
  assert.equal(line(s, 'skill:diplomacy', /Regalia/), 2)
  assert.equal(line(s, 'skill:deception', /Regalia/), 1)
  assert.equal(line(s, 'save:will', /mental/), 1)
  assert.equal(line(s, 'save:will', /fear/), undefined)
})

test("a weapon's and an amulet's intensified vulnerability from 9th level", async () => {
  const s = await thaumaturge('Amulet', 9, { [SECOND]: 'Weapon' })
  give(s, { sword: 'equipment:longsword' })
  s.apply({ type: 'equip', uid: 'sword', on: true })
  assert.equal(line(s, 'ac', /amulet/), 2)
  assert.equal(line(s, s.view.sheet.strikes.find((x) => x.uid === 'sword').attack, /weapon/), 2)
  s.apply({ type: 'setLevel', level: 8 })
  assert.equal(line(s, 'ac', /amulet/), undefined)
})

test('a weapon implement gives its critical specialization from Weapon Expertise', async () => {
  const s = await thaumaturge('Weapon', 5)
  choose(s, { [`granted:${FIRST}`]: 'Longsword' })
  give(s, { sword: 'equipment:longsword', dagger: 'equipment:dagger' })
  const critical = (uid) => JSON.stringify(stat(s, s.view.sheet.strikes.find((x) => x.uid === uid).damage))
  assert.match(critical('sword'), /Critical specialization/)
  assert.doesNotMatch(critical('dagger'), /Critical specialization/)
  s.apply({ type: 'setLevel', level: 4 })
  assert.doesNotMatch(critical('sword'), /Critical specialization/)
})

test('Esoteric Lore is Charisma based, trained to legendary by level, and Diverse Lore takes a penalty', async () => {
  const s = await thaumaturge('Amulet', 1, { 'class-1': 'Diverse Lore' })
  for (const [level, rank] of [[1, 1], [3, 2], [7, 3], [15, 4]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(stat(s, 'skill:lore:Esoteric').rank, rank, `level ${level}`)
  }
  assert.equal(stat(s, 'skill:lore:Esoteric').attribute, 'cha')
  assert.equal(line(s, 'skill:lore:Esoteric', /Diverse Lore/), -2)
})

test('the feats that change numbers: talismans, investiture, familiar, flight, scrolls', async () => {
  const s = await thaumaturge('Amulet', 16, { 'class-1': 'Scroll Thaumaturgy', 'class-2': 'Talisman Esoterica', 'class-8': 'Elaborate Talisman Esoterica', 'class-10': "Thaumaturge's Investiture", 'class-14': 'Elaborate Talisman Esoterica', 'class-16': "Implement's Flight" })
  assert.equal(s.view.sheet.crafting[0].maxSlots, 6)
  assert.equal(status(s, 'class-14'), 'ok')
  assert.ok(s.view.sheet.resources.investiture.max > 12)
  assert.equal(stat(s, 'statistic:scroll-thaumaturgy').dc, stat(s, 'class-dc').value)
  assert.ok(JSON.stringify(s.view.sheet.stats.speed.situational ?? s.view.sheet.situational).includes('Flight') || JSON.stringify(s.view.sheet).includes('"fly"'))
  const t = await thaumaturge('Amulet', 12, { 'class-2': 'Talisman Esoterica', 'class-8': 'Elaborate Talisman Esoterica' })
  assert.match(option(t, 'class-12', 'Elaborate Talisman Esoterica').why, /needs level 14/)
})

test('the dedication: an implement without its benefit, a skill, class DC and Glimpse Vulnerability', async () => {
  const s = await fighter(2, { 'class-2': 'Thaumaturge Dedication', 'granted:class-2': 'Amulet' })
  assert.ok(has(s, 'action:glimpse-vulnerability'))
  assert.ok(!has(s, 'classFeature:initiate-benefit-amulet') && !has(s, 'action:exploit-vulnerability'))
  choose(s, { 'class-2#skill': 'occultism' })
  assert.equal(stat(s, 'skill:occultism').rank, 1)
  assert.equal(stat(s, 'class-dc:thaumaturge').rank, 1)
  assert.equal(s.view.choice('class-2#otherSkill'), null)
})

test('the dedication offers only untrained skills of its four, and any skill when all four are trained', async () => {
  const one = await fighter(2, { 'skills:class': ['arcana'], 'class-2': 'Thaumaturge Dedication', 'granted:class-2': 'Amulet' })
  assert.equal(option(one, 'class-2#skill', 'Arcana').why !== '', true)
  assert.equal(option(one, 'class-2#skill', 'Nature').why, '')
  const all = await fighter(2, { 'skills:class': ['arcana', 'nature', 'occultism', 'religion'], 'class-2': 'Thaumaturge Dedication', 'granted:class-2': 'Amulet' })
  assert.equal(all.view.choice('class-2#skill'), null)
  choose(all, { 'class-2#otherSkill': 'society' })
  assert.equal(stat(all, 'skill:society').rank, 1)
})

test("the archetype's feats: Basic and Advanced Thaumaturgy, Implement Initiate, Resolute, Magical Knowledge", async () => {
  const s = await fighter(12, { 'boosts-1': { ancestry: ['str', 'cha'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'con', 'wis', 'cha'] }, 'skills:class': ['arcana'], 'skill-increase-3': 'arcana', 'class-2': 'Thaumaturge Dedication', 'granted:class-2': 'Bell', 'class-2#skill': 'nature', 'class-4': 'Basic Thaumaturgy', 'class-6': 'Implement Initiate' })
  choose(s, { 'granted:class-4': 'Talisman Esoterica' })
  assert.ok(has(s, 'action:ring-bell'))
  assert.equal(stat(s, 'class-dc:thaumaturge').rank, 1)
  choose(s, { 'class-8': 'Magical Knowledge' })
  assert.equal(status(s, 'class-8'), 'ok')
  choose(s, { 'class-8#skillMaster': 'arcana', 'class-8#skillExpert': 'nature', 'granted:class-8:masterFeat': 'Arcane Sense', 'granted:class-8:expertFeat': 'Natural Medicine' })
  assert.deepEqual([stat(s, 'skill:arcana').rank, stat(s, 'skill:nature').rank], [3, 2])
  assert.ok(has(s, 'feat:arcane-sense') && has(s, 'feat:natural-medicine'))
  choose(s, { 'class-10': 'Advanced Thaumaturgy' })
  const advanced = s.view.plan.find((p) => p.id === 'granted:class-10:feat')
  assert.equal(option(s, advanced.id, 'Scroll Esoterica').status, 'high')
  assert.equal(option(s, advanced.id, 'Breached Defenses').status, 'unmet') // no Exploit Vulnerability
  choose(s, { 'class-12': 'Resolute' })
  assert.equal(stat(s, 'save:will').rank, 3)
  for (const slot of ['class-2', 'class-4', 'class-6', 'class-10', 'class-12']) assert.equal(status(s, slot), 'ok', slot)
})

test("every class feat's prerequisites are read", async () => {
  const { book } = (await open()).view
  const unread = book.list('feat').filter((e) => e.system.traits?.value?.includes('thaumaturge') || e.system.prerequisites?.value?.some((p) => /Thaumaturg/.test(p.value)))
    .flatMap((e) => (e.system.prerequisites?.value || []).filter((p) => JSON.stringify(prerequisiteOf(book, p.value)).includes('unread:')).map((p) => `${e.name}: ${p.value}`))
  // Whether there is a familiar isn't something the rules say.
  assert.deepEqual(unread, ['Enhanced Familiar: a familiar'])
})

test('a reaction implement is asked for by Esoteric Reflexes', async () => {
  assert.equal(option(await thaumaturge('Lantern', 14), 'class-14', 'Esoteric Reflexes').status, 'unmet')
  assert.equal(option(await thaumaturge('Bell', 14), 'class-14', 'Esoteric Reflexes').status, 'ok')
})

test("a shield implement's adept benefit adds its AC bonus to saves against magic while raised", async () => {
  const s = await thaumaturge('Shield', 7, { [ADEPT]: 'Adept Benefit (Shield)' })
  give(s, { shield: 'equipment:steel-shield' })
  s.apply({ type: 'equip', uid: 'shield', on: true })
  s.apply({ type: 'raise', uid: 'shield', on: true })
  assert.equal(line(s, 'save:reflex', /Shield adept/), 2)
})
