// The other ten new ancestries, checked against the printed entries (#763): Howl of the Wild, Feybound, Guns & Gears,
// Battlecry!, Draconic Codex and the Lost Omens books that print them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, choose, having, value, HUMAN_FIGHTER } from './testing.js'

const FIGHTER = Object.fromEntries(Object.entries(HUMAN_FIGHTER).filter(([k]) => k !== 'heritage' && k !== 'ancestry'))
const build = async (ancestry, heritage, level = 1) => {
  const session = await open()
  choose(session, { ancestry, heritage, ...FIGHTER, 'boosts-1': { free: ['str', 'dex', 'con', 'wis'], class: ['str'], background: ['con'], backgroundFree: ['str'] } })
  if (level > 1) session.apply({ type: 'setLevel', level })
  return session
}
const vision = (sheet) => sheet.senses.map((s) => s.type).filter((t) => t.endsWith('vision'))
const spells = (sheet) => sheet.innate.map((s) => [s.spell.split(':')[1], s.rank, s.tradition, s.uses, s.per])
const got = async (ids, level = 1) => having(await open(), ids, { setup: (c) => ({ ...c, level }) }).view.sheet
const casts = async (ids, level) => spells(await got(ids, level))

// Ancestry, heritage, Hit Points, size, Speed, vision (each ancestry's sidebar).
const BOOK = [
  ['Faun', 'Prancing Faun', 8, 'med', 30, 'low-light-vision'],
  ['Gremlin', 'Jinkin Gremlin', 6, 'tiny', 20, 'darkvision'],
  ['Nymph', 'Naiad Nymph', 8, 'med', 25, 'low-light-vision'],
  ['Sprite', 'Firefly Sprite', 6, 'tiny', 20, 'low-light-vision'],
  ['Bugbear', 'Kardan Bugbear', 10, 'med', 25, 'darkvision'],
  ['Fetchling', 'Resolute Fetchling', 8, 'med', 25, 'darkvision'],
  ['Strix', 'Shoreline Strix', 8, 'med', 25, 'low-light-vision'],
  ['Automaton', 'Sharpshooter Automaton', 8, 'med', 25, 'low-light-vision'],
  ['Dragonet', 'Homing Drake', 8, 'tiny', 20, 'darkvision'],
  ['Jotunborn', 'Sage Jotunborn', 10, 'lg', 25, 'low-light-vision'],
]

for (const [ancestry, heritage, hp, size, speed, sight] of BOOK) {
  test(`${ancestry} (${heritage}) has the book's Hit Points, size, Speed and vision`, async () => {
    const session = await build(ancestry, heritage)
    if (ancestry === 'Automaton') choose(session, { 'ancestry#size': 'medium' })
    const { sheet } = session.view
    assert.equal(value(session, 'hp'), hp + 10 + sheet.attributes.con.modifier)
    assert.equal(sheet.size, size)
    assert.equal(value(session, 'speed'), speed)
    assert.deepEqual(vision(sheet), [sight])
  })
}

test('special sizes: Tiny has no reach and half the Bulk, Large twice the Bulk, and heritages change size', async () => {
  const gremlin = (await build('Gremlin', 'Jinkin Gremlin')).view.sheet
  const jotun = (await build('Jotunborn', 'Sage Jotunborn')).view.sheet
  // 5 + Str +4, halved for Tiny and doubled for Large (Player Core, "Bulk Limits").
  assert.deepEqual([gremlin.reach, gremlin.stats['bulk-encumbered'].value], [0, 4])
  assert.deepEqual([jotun.reach, jotun.stats['bulk-encumbered'].value], [5, 18])
  assert.equal((await build('Gremlin', 'Mitflit Gremlin')).view.sheet.size, 'sm')
  assert.equal((await build('Jotunborn', 'Plane-Hopper Jotunborn')).view.sheet.size, 'med')
  const huge = await got(['ancestry:jotunborn', 'feat:jotuns-heart'], 17)
  assert.deepEqual([huge.size, huge.reach], ['huge', 10])
})

test('senses that feats print', async () => {
  assert.ok(vision(await got(['ancestry:jotunborn', 'feat:jotuns-eyes'])).includes('darkvision'))
  assert.ok(vision(await got(['ancestry:automaton', 'feat:arcane-eye'])).includes('darkvision'))
  const scent = (await got(['ancestry:bugbear', 'feat:fearsense'])).senses.find((s) => s.type === 'scent')
  assert.deepEqual([scent.acuity, scent.range], ['imprecise', 30])
})

test('weaknesses, resistances, Speeds and traits that entries print', async () => {
  const hide = await got(['ancestry:gremlin', 'feat:gremlin-hide'], 9)
  assert.deepEqual(hide.defences.weaknesses.map((w) => [w.type, w.value]), [['cold-iron', 4]])
  assert.ok((await got(['ancestry:nymph', 'heritage:lampad-nymph'])).traits.includes('earth'))
  assert.deepEqual((await got(['heritage:koblak-bugbear'], 8)).defences.resistances.map((r) => [r.type, r.value]), [['void', 4]])
  assert.equal((await got(['ancestry:strix', 'feat:fledgling-flight', 'feat:juvenile-flight'], 5)).stats['speed:fly'], undefined)
})

test('a dreaming faun recovers their level in extra Hit Points from a night’s rest', async () => {
  const session = await build('Faun', 'Dreaming Faun', 3)
  session.apply({ type: 'hp', mode: 'damage', amount: 30 })
  const { changes } = session.apply({ type: 'rest', kind: '8h' })
  // Con modifier +2 x level 3, and 3 more.
  assert.deepEqual(changes, [`+${session.view.sheet.attributes.con.modifier * 3 + 3} HP`])
})

test('faun magic: a choice of three spells shares one daily use', async () => {
  const sheet = await got(['ancestry:faun', 'feat:entrancing-magic'], 9)
  assert.deepEqual(spells(sheet), [['charm', 5, 'occult', 1, 'day'], ['command', 5, 'occult', 1, 'day'], ['sanctuary', 5, 'occult', 1, 'day']])
  assert.equal(new Set(sheet.innate.map((s) => s.pool)).size, 1)
  assert.deepEqual(await casts(['feat:overwhelming-magic'], 9), [['calm', 2, 'occult', 1, 'day'], ['laughing-fit', 2, 'occult', 1, 'day'], ['stupefy', 2, 'occult', 1, 'day']])
  assert.deepEqual((await casts(['feat:playful-magic'], 13)).map((s) => s[0]), ['enthrall', 'hypnotize', 'levitate'])
  assert.deepEqual((await casts(['feat:neighborly-graces'], 17)).map((s) => [s[0], s[3]]), [['speak-with-animals', null], ['speak-with-plants', 1], ['speak-with-stones', 1], ['speak-with-water', 1]])
})

test('gremlin, nymph and sprite spells', async () => {
  assert.deepEqual(await casts(['feat:fey-illusions'], 9), [['illusory-disguise', 3, 'primal', 1, 'day'], ['illusory-object', 3, 'primal', 1, 'day']])
  assert.deepEqual(await casts(['feat:call-the-mob', 'feat:tricky-gremlin', 'feat:walk-the-gremlin-road'], 17), [['mad-monkeys', 3, 'primal', 1, 'day'], ['invisibility', 4, 'occult', 2, 'day'], ['interplanar-teleport', 7, 'primal', 2, 'week']])
  assert.deepEqual(await casts(['feat:primal-guidance', 'feat:devastating-beauty', 'feat:queens-command'], 17), [['guidance', 9, 'primal', null, null], ['mask-of-terror', 7, 'primal', 1, 'day'], ['summon-fey', 5, 'primal', 1, 'day']])
  assert.deepEqual(await casts(['heritage:dryad-nymph', 'feat:one-with-the-earth'], 9), [['one-with-plants', 2, 'primal', 2, 'day']])
  assert.deepEqual(await casts(['heritage:lampad-nymph', 'feat:one-with-the-earth'], 9), [['one-with-stone', 3, 'primal', 1, 'day']])
  assert.deepEqual(await casts(['feat:fey-disguise', 'feat:fey-magic', 'feat:invisible-trickster'], 13), [['illusory-disguise', 5, 'primal', 1, 'day'], ['invisibility', 2, 'primal', 1, 'day'], ['revealing-light', 2, 'primal', 1, 'day'], ['invisibility', 4, 'primal', 1, 'hour']])
})

test('fey cantrips add the heritage’s own, and a gandharva casts them as divine magic', async () => {
  const fey = async (heritage) => {
    const session = await build('Sprite', heritage)
    choose(session, { 'ancestry-1': 'Fey Cantrips' })
    return spells(session.view.sheet).map(([spell, , tradition]) => `${spell} ${tradition}`).sort()
  }
  assert.deepEqual(await fey('Firefly Sprite'), ['figment primal', 'light primal'])
  assert.deepEqual(await fey('Draxie Sprite'), ['figment primal', 'light primal', 'prestidigitation primal'])
  assert.deepEqual(await fey('Kirakor Sprite'), ['detect-magic primal', 'figment primal', 'figment primal', 'light primal'])
  assert.deepEqual(await fey('Gandharva'), ['figment divine', 'light divine', 'summon-instrument divine'])
})

test('bugbear, fetchling, strix and jotunborn spells', async () => {
  assert.deepEqual(await casts(['feat:frightful-figment', 'feat:icy-influence', 'feat:leave-no-trace', 'feat:prey-disguise', 'feat:terrorize', 'feat:mocking-invisibility', 'feat:swamp-gas-form'], 13), [
    ['figment', 7, 'occult', null, null], ['frostbite', 7, 'primal', null, null], ['vanishing-tracks', 1, 'primal', 1, 'day'], ['illusory-disguise', 1, 'occult', 1, 'day'],
    ['fear', 3, 'primal', 1, 'hour'], ['invisibility', 4, 'occult', 1, 'day'], ['vapor-form', 4, 'occult', 1, 'day']])
  assert.deepEqual(await casts(['heritage:bright-fetchling', 'feat:shadowy-disguise', 'feat:skirt-the-light', 'feat:pierce-the-light'], 17), [
    ['light', 9, 'occult', null, null], ['shield', 9, 'occult', null, null], ['illusory-disguise', 1, 'occult', 1, 'day'], ['umbral-journey', 5, 'occult', 1, 'day'], ['interplanar-teleport', 7, 'occult', 2, 'week']])
  assert.equal((await casts(['feat:shadows-assault'], 13))[0][1], 5)
  assert.equal((await casts(['feat:shadows-assault'], 17))[0][1], 6)
  assert.deepEqual(await casts(['feat:ancestors-transformation', 'feat:rokoan-arts', 'feat:thrown-voice'], 13), [
    ['aerial-form', 5, 'primal', 1, 'day'], ['speak-with-animals', 2, 'primal', 1, 'day'], ['status', 2, 'primal', 1, 'day'], ['ventriloquism', 1, 'primal', 1, 'day']])
  assert.equal((await casts(['heritage:songbird-strix', 'feat:thrown-voice'], 5))[0][3], 2)
  assert.deepEqual(await casts(['feat:iivlars-boundary-break', 'feat:jotuns-transposition'], 17), [['flicker', 4, 'occult', 1, 'day'], ['interplanar-teleport', 7, 'occult', 2, 'week']])
})

test('automaton spells, and what their enhancements add', async () => {
  assert.deepEqual(await casts(['feat:messenger', 'feat:arcane-camouflage', 'feat:astral-blink', 'feat:axial-recall', 'feat:overburn', 'feat:infiltration-automaton', 'feat:undead-hunter', 'feat:arcane-eye'], 17), [
    ['message', 9, 'arcane', null, null], ['blur', 2, 'arcane', 1, 'day'], ['invisibility', 2, 'arcane', 1, 'day'], ['translocate', 4, 'arcane', 1, 'hour'], ['interplanar-teleport', 7, 'arcane', 2, 'week'],
    ['haste', 3, 'arcane', 1, 'day'], ['silence', 2, 'arcane', 1, 'day'], ['vitality-lash', 9, 'divine', null, null]])
  const session = await build('Automaton', 'Sharpshooter Automaton', 9)
  choose(session, { 'ancestry#size': 'small', 'ancestry-1': 'Arcane Eye', 'ancestry-9': 'Lesser Augmentation' })
  const step = session.view.plan.find((s) => s.id.startsWith('ancestry-9#'))
  choose(session, { [step.id]: 'arcane-eye' })
  assert.equal(session.view.sheet.size, 'sm')
  assert.deepEqual(spells(session.view.sheet), [['see-the-unseen', 2, 'arcane', 1, 'hour']])
})

test('chosen innate spells are offered from the printed lists', async () => {
  const offers = async (ancestry, heritage, feat, level = 1, suffix = '') => {
    const session = await build(ancestry, heritage, level)
    if (feat) choose(session, { [`ancestry-${level}`]: feat })
    const home = feat ? `ancestry-${level}#` : 'heritage#'
    const step = session.view.plan.filter((s) => s.id.startsWith(home) && s.id.includes(suffix))[0]
    return { session, step, names: session.view.choice(step.id).options.map((o) => o.name) }
  }
  const has = ({ names }, yes, no) => assert.ok(names.includes(yes) && !names.includes(no), `${yes} not ${no}: ${names.slice(0, 8)}`)
  has(await offers('Faun', 'Prancing Faun', 'Dramatic Magic'), 'Daze', 'Gale Blast')
  has(await offers('Gremlin', 'Jinkin Gremlin', 'Gremlin Cantrips'), 'Ignition', 'Light')
  has(await offers('Nymph', 'Naiad Nymph', 'Nymph Magic', 5), 'Heal', 'Fireball')
  has(await offers('Fetchling', 'Resolute Fetchling', 'Shrouded Magic'), 'Daze', 'Ignition')
  has(await offers('Automaton', 'Mage Automaton'), 'Shield', 'Guidance')
  has(await offers('Jotunborn', 'Plane-Hopper Jotunborn'), 'Daze', 'Ignition')
  const nymph = await offers('Nymph', 'Naiad Nymph', 'Nymph Magic', 5)
  choose(nymph.session, { [nymph.step.id]: 'Heal' })
  assert.deepEqual(spells(nymph.session.view.sheet), [['heal', 1, 'primal', 1, 'day']])
})

test('core attunement chooses two arcane spells, and two more when enhanced', async () => {
  const slots = async (ids) => {
    const session = await build('Automaton', 'Mage Automaton', 17)
    choose(session, ids)
    return session.view.plan.filter((s) => s.id.startsWith('ancestry-9#')).length
  }
  assert.equal(await slots({ 'ancestry-9': 'Core Attunement' }), 2)
  const session = await build('Automaton', 'Mage Automaton', 17)
  choose(session, { 'ancestry-9': 'Core Attunement', 'ancestry-17': 'Greater Augmentation' })
  choose(session, { [session.view.plan.find((s) => s.id.startsWith('ancestry-17#')).id]: 'core-attunement' })
  assert.equal(session.view.plan.filter((s) => s.id.startsWith('ancestry-17#')).length, 3)
})

test('an adaptable performer picks a second specialty', async () => {
  const session = await build('Faun', 'Prancing Faun', 9)
  choose(session, { 'ancestry-9': 'Adaptable Performer' })
  assert.ok(session.view.plan.some((s) => s.id.startsWith('ancestry-9#')))
})

test('every heritage and ancestry feat of the ten can be found under its ancestry', async () => {
  for (const [ancestry, heritage] of BOOK) {
    const session = await build(ancestry, heritage, 17)
    const book = session.view.book
    for (const slot of ['heritage', 'ancestry-1', 'ancestry-17']) {
      const options = session.view.choice(slot).options
      assert.ok(options.length > 3, `${ancestry} ${slot}: ${options.length} options`)
      if (slot !== 'heritage') assert.ok(options.some((o) => book.get(o.id).system.traits.value.includes(ancestry.toLowerCase())))
    }
  }
})
