// The Cleric, Player Core pg. 108-117: doctrines, divine font, spells, and the feats whose numbers or choices need a check.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, value, stat } from '../testing.js'

const KEY = 'class:cleric'
const ORIGIN = {
  ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Cleric',
}
const BOOSTS = { 'boosts-1': { ancestry: ['wis', 'con'], background: ['con'], backgroundFree: ['str'], class: ['wis'], free: ['wis', 'con', 'dex', 'str'] } }
const DEITY = 'granted:class:deity-cleric'
const DOCTRINE = 'granted:class:doctrine'
const FONT = 'class:divine-font#divineFont'

async function cleric({ deity = 'Sarenrae', doctrine = 'Cloistered Cleric', font = 'heal', level = 1 } = {}) {
  const s = choose(await open(), { ...ORIGIN, [DEITY]: deity, [DOCTRINE]: doctrine, ...(font && { [FONT]: font }), ...BOOSTS })
  if (level > 1) s.apply({ type: 'setLevel', level })
  return s
}
const source = (s) => s.view.casting[0]
const slots = (s) => Object.fromEntries(source(s).ranks.map((r) => [r, source(s).slots[r]]))
const act = (s, type, more) => s.apply({ type, source: KEY, ...more })
const PER_DAY = ['2', '3', '32', '33', '332', '333', '3332', '3333', '33332', '33333', '333332', '333333', '3333332', '3333333', '33333332', '33333333', '333333332', '333333333', '3333333331', '3333333331']

test('slots per day with the divine font at the highest rank: 4, 5 from level 5, 6 from level 15', async () => {
  const s = await cleric()
  for (const [i, row] of PER_DAY.entries()) {
    const level = i + 1
    s.apply({ type: 'setLevel', level })
    const table = Object.fromEntries([...row].map((n, r) => [r + 1, Number(n)]))
    const top = Math.min(9, Math.ceil(level / 2))
    table[top] += level >= 15 ? 6 : level >= 5 ? 5 : 4
    assert.deepEqual(slots(s), table, `level ${level}`)
    assert.equal(source(s).cantripSlots, 5)
  }
  assert.ok(JSON.stringify(stat(s, `spell-slots:${KEY}:9`)).includes('Healing font slots'))
})

test('no spells are learned by level: the deity’s spells and the font spell are at hand', async () => {
  const s = await cleric({ level: 5 })
  assert.ok(!s.view.plan.some((x) => x.kind === 'spells'))
  const names = source(s).spellbook.map((r) => r.name)
  // Sarenrae: 1st breathe fire, 3rd fireball, 4th wall of fire (above a level 5 cleric).
  assert.deepEqual(names, ['Heal', 'Breathe Fire', 'Fireball'])
  act(s, 'prepare', { rank: 3, spell: 'spell:fireball' })
  act(s, 'prepare', { rank: 1, spell: 'spell:bless' })
  assert.ok(!source(s).issues.some((i) => /not on the|spellbook/.test(i)), source(s).issues.join())
  assert.ok(source(s).spellbook.some((r) => r.name === 'Bless'))
})

test('the font’s slots take only its spell', async () => {
  const s = await cleric()
  for (const id of ['bless', 'bane', 'fear']) act(s, 'prepare', { rank: 1, spell: `spell:${id}` })
  assert.deepEqual(source(s).issues.filter((i) => i.startsWith('Rank 1')), ['Rank 1: 3 slots unprepared', 'Rank 1: 4 of the slots take only Heal (Healing font)'])
})

test('the font offered is the deity’s, and Versatile Font takes both', async () => {
  const s = await cleric({ deity: 'Asmodeus', font: null })
  assert.deepEqual(s.view.choice(FONT).options.filter((o) => !o.why).map((o) => o.id), ['harm'])
  assert.deepEqual(source(s).ranks.map((r) => source(s).slots[r]), [2])
  const both = await cleric({ deity: 'Nethys', font: 'harm', level: 2 })
  choose(both, { 'class-2': 'Versatile Font' })
  assert.deepEqual([...source(both).curriculum].sort(), ['spell:harm', 'spell:heal'])
})

test('a warpriest has Deadly Simplicity only with a simple or unarmed favored weapon', async () => {
  const had = async (deity) => (await cleric({ deity, doctrine: 'Warpriest' })).view.sheet.entries.map((e) => e.entry.id)
  assert.ok((await had('Pharasma')).includes('feat:deadly-simplicity'))
  assert.ok(!(await had('Iomedae')).includes('feat:deadly-simplicity'))
  assert.ok((await had('Iomedae')).includes('feat:shield-block'))
})

const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name).sort()
const choiceOf = (s, flag) => s.view.plan.find((x) => x.id.endsWith(`#${flag}`))?.id
const offered = (s, slot) => s.view.choice(slot).options.filter((o) => !o.why).map((o) => o.id).sort()

test('domain spells: initial, alternate and advanced, each from the domains that allow it', async () => {
  const s = await cleric({ level: 8 })
  const initial = choiceOf(s, 'domainInitiate')
  // Sarenrae: fire, healing, sun, truth; repose besides.
  assert.deepEqual(offered(s, initial), ['fire', 'healing', 'sun', 'truth'])
  choose(s, { [initial]: 'sun', 'class-4': 'Expanded Domain Initiate' })
  const other = choiceOf(s, 'expandedDomain')
  assert.deepEqual(offered(s, other), ['repose'])
  choose(s, { [other]: 'repose', 'class-8': 'Advanced Domain' })
  const advanced = choiceOf(s, 'advancedDomain')
  assert.deepEqual(offered(s, advanced), ['repose', 'sun'])
  choose(s, { [advanced]: 'sun' })
  assert.deepEqual(focus(s), ['Dazzling Flash', 'Share Burden', 'Vital Luminance'])
  assert.equal(value(s, 'focus-pool'), 3)
})

test('Domain Focus refills the pool on a Refocus', async () => {
  const s = await cleric({ level: 12 })
  choose(s, { [choiceOf(s, 'domainInitiate')]: 'sun', 'class-2': 'Domain Initiate' })
  choose(s, { [s.view.plan.filter((x) => x.id.endsWith('#domainInitiate')).at(-1).id]: 'fire' })
  const spent = () => { s.apply({ type: 'useFocus', used: 2 }); s.apply({ type: 'rest', kind: 'refocus' }); return s.view.sheet.focus.used }
  assert.equal(spent(), 1)
  choose(s, { 'class-12': 'Domain Focus' })
  assert.equal(spent(), 0)
})

test('Domain Initiate taken again takes another domain', async () => {
  const s = await cleric({ level: 2 })
  choose(s, { [choiceOf(s, 'domainInitiate')]: 'sun', 'class-2': 'Domain Initiate' })
  const again = s.view.plan.filter((x) => x.id.endsWith('#domainInitiate')).at(-1).id
  choose(s, { [again]: 'sun' })
  assert.deepEqual(s.view.slot(again).problems.map((p) => p.code), ['taken-twice'])
})

test('Miraculous Spell gives one 10th-rank slot and Maker of Miracles a second', async () => {
  const s = await cleric({ level: 20 })
  assert.equal(slots(s)[10], 1)
  choose(s, { 'class-20': 'Maker of Miracles' })
  assert.equal(slots(s)[10], 2)
  assert.equal(slots(s)[9], 9)
})

test('the cleric archetype: two cantrips, then Basic, Expert, Master and Divine Breadth, with the deity’s spells', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter' })
  s.apply({ type: 'setLevel', level: 20 })
  choose(s, { 'class-2': 'Cleric Dedication' })
  const deity = s.view.plan.find((x) => x.id.endsWith(':deity-cleric')).id
  choose(s, { [deity]: 'Sarenrae' })
  const c = () => s.view.casting.find((x) => x.key === 'archetype:cleric')
  assert.deepEqual([c().cantripSlots, c().ranks, c().spellbook.length, c().tradition, c().ability], [2, [], 0, 'divine', 'wis'])
  choose(s, { 'class-4': 'Basic Cleric Spellcasting' })
  assert.deepEqual(c().ranks, [1, 2, 3])
  assert.deepEqual(c().spellbook.map((r) => r.name), ['Breathe Fire', 'Fireball'])
  assert.ok(!s.view.plan.some((x) => x.kind === 'spells'))
  choose(s, { 'class-8': 'Divine Breadth', 'class-12': 'Expert Cleric Spellcasting', 'class-18': 'Master Cleric Spellcasting' })
  assert.deepEqual(c().ranks.map((r) => c().slots[r]), [2, 2, 2, 2, 2, 2, 1, 1])
  assert.deepEqual(c().spellbook.map((r) => r.name), ['Breathe Fire', 'Fireball', 'Wall of Fire'])
})

test('Basic Dogma and Advanced Dogma give cleric feats, the latter at half the character’s level', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter' })
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { 'class-2': 'Cleric Dedication' })
  choose(s, { [s.view.plan.find((x) => x.id.endsWith(':deity-cleric')).id]: 'Sarenrae', 'class-4': 'Basic Dogma' })
  const basic = s.view.plan.find((x) => x.grantedBy === 'class-4' && x.kind === 'feat').id
  choose(s, { [basic]: 'Healing Hands', 'class-6': 'Advanced Dogma' })
  const advanced = s.view.plan.find((x) => x.grantedBy === 'class-6' && x.kind === 'feat')
  assert.ok(advanced, 'Advanced Dogma opens a feat slot')
  const options = s.view.choice(advanced.id).options
  assert.equal(options.find((o) => o.id === 'feat:sap-life').status, 'ok')
  assert.equal(options.find((o) => o.id === 'feat:selective-energy').status, 'high')
})

test('the class’s prerequisites are checked: sanctification, domain spells and the deity’s fonts', async () => {
  const s = await cleric({ level: 20 })
  const found = (id) => s.view.choice('class-20').options.find((o) => o.id === id)
  assert.equal(found('feat:domain-focus').status, 'ok') // a cloistered cleric has Domain Initiate
  assert.equal(found('feat:eternal-blessing').status, 'unmet')
  assert.match(found('feat:versatile-font').why, /not so at level 20/)
  choose(s, { 'class:deity-cleric#sanctification': 'holy' })
  assert.equal(found('feat:eternal-blessing').status, 'ok')
  assert.equal(found('feat:eternal-bane').status, 'unmet')
})
