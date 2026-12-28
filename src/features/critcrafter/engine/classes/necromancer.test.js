// The necromancer beyond its ladder (Impossible Magic pg. 27-34, the grim fascinations and fatal methods, the grave spells,
// the archetype and its thrall limits): spells a day and the dirge, focus spells, thralls and the class feats.
import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, status, value } from '../testing.js'
import { character } from '../ladders/ladder.js'
import { prerequisiteOf } from '../prerequisites/parse.js'

const GRIM = 'granted:class:grim-fascination'
const FATAL = 'granted:class:fatal-method'

/** The ladder's necromancer with its two choices answered. */
const necromancer = async (level = 1, { grim = 'Bone', fatal = 'Puppeteer', choices = {} } = {}) => {
  const s = await character({ class: 'Necromancer', key: 'int' })
  choose(s, { [GRIM]: grim, [FATAL]: fatal })
  s.apply({ type: 'setLevel', level })
  choose(s, choices)
  return s
}
const caster = (s, key = 'class:necromancer') => s.view.casting.find((c) => c.key === key)
const focus = (s) => s.view.sheet.focus.spells.map((x) => x.name)
const slot = (s, re) => s.view.plan.find((x) => re.test(x.label))?.id

test('spells a day match the table at 1, 5, 10, 15, 19 and 20, with a 10th-rank slot from 19th', async () => {
  const table = { 1: [1], 5: [2, 2, 1], 10: [2, 2, 2, 2, 2], 15: [2, 2, 2, 2, 2, 2, 2, 1], 19: [2, 2, 2, 2, 2, 2, 2, 2, 2, 1], 20: [2, 2, 2, 2, 2, 2, 2, 2, 2, 1] }
  for (const [level, slots] of Object.entries(table)) {
    const s = await necromancer(Number(level))
    assert.deepEqual(Object.values(caster(s).slots), slots, `level ${level}`)
    assert.equal(caster(s).cantripSlots, 5, `level ${level}`)
  }
})

test('the dirge: eight cantrips, harm and four spells at 1st, then two spells a level', async () => {
  const s = await necromancer(1)
  const first = s.view.choice('spells:class:necromancer:1')
  assert.equal(first.count, 12, 'eight cantrips and four spells')
  assert.equal(s.view.choice('spells:class:necromancer:2').count, 2)
  assert.equal(s.view.choice('spells:class:necromancer:20').count, 2)
  assert.deepEqual(caster(s).spellbook.map((r) => r.name), ['Harm'])
  // Harm is on no occult list: the dirge holds it all the same.
  assert.deepEqual(caster(s).also, ['spell:harm'])
  const options = s.view.choice('spells:class:necromancer:1').options
  assert.ok(options.some((o) => o.name === 'Harm' && o.status === 'ok'))
})

test('Undead Lore is trained at 1st, expert at 3rd, master at 7th and legendary at 15th, on Intelligence', async () => {
  const s = await necromancer(1)
  const lore = () => s.view.sheet.stats['skill:lore:Undead']
  assert.deepEqual([lore().rank, lore().attribute, lore().from], [1, 'int', 'Undead Lore'])
  for (const [level, rank] of [[3, 2], [7, 3], [15, 4], [20, 4]]) {
    s.apply({ type: 'setLevel', level })
    assert.equal(lore().rank, rank, `level ${level}`)
  }
})

test('the two 1st-level choices: four grim fascinations, two fatal methods', async () => {
  const s = await necromancer(1)
  assert.deepEqual(s.view.choice(GRIM).options.map((o) => o.name), ['Blood', 'Bone', 'Flesh', 'Spirit'])
  assert.deepEqual(s.view.choice(FATAL).options.map((o) => o.name), ['Puppeteer', 'Reaper'])
})

test('grave spells: necrotic bomb and the fascination spell at 1st, create thrall and thrall charge as cantrips', async () => {
  const s = await necromancer(1)
  assert.deepEqual(focus(s).sort(), ['Bone Spear', 'Create Thrall', 'Necrotic Bomb', 'Thrall Charge'])
  assert.equal(s.view.sheet.focus.pool, 2, 'two focus spells that cost a point')
  assert.deepEqual(s.view.sheet.focus.sources.necromancer, { ...s.view.sheet.focus.sources.necromancer, tradition: 'occult', attribute: 'int', rank: 1 })
})

test('each grim fascination gives its own grave spell; a grave spell feat adds a point to the pool', async () => {
  const spells = { Blood: 'Blood Infusion', Bone: 'Bone Spear', Flesh: 'Dead Weight', Spirit: 'Life Tap' }
  for (const [grim, spell] of Object.entries(spells)) {
    const s = await necromancer(1, { grim })
    assert.ok(focus(s).includes(spell), grim)
  }
  const s = await necromancer(8, { choices: { 'class-2': 'Deathly Scream' } })
  assert.ok(focus(s).includes('Deathly Scream'))
  assert.equal(status(s, 'class-2'), 'ok')
})

test('Necrotic Bomber and Thrall Charger give the archetype its grave spells and its pool', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  choose(s, { [slot(s, /arcane school/i)]: 'classFeature:school-of-battle-magic' })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Necromancer Dedication' })
  assert.equal(s.view.casting.find((c) => c.kind === 'archetype').cantripSlots, 2)
  assert.deepEqual(s.view.sheet.focus.spells.filter((x) => x.as === 'necromancer'), [], 'the dedication gives no focus spell')
  const before = s.view.sheet.focus.pool
  s.apply({ type: 'setLevel', level: 4 })
  choose(s, { 'class-4': 'Necrotic Bomber' })
  const mine = s.view.sheet.focus.spells.filter((x) => x.as === 'necromancer')
  assert.deepEqual(mine.map((x) => x.name), ['Necrotic Bomb'])
  assert.equal(mine[0].entry, 'feat:necrotic-bomber')
  assert.equal(s.view.sheet.focus.pool, before + 1)
})

test('the archetype: four dirge cantrips, two prepared a day, a slot a rank from Basic, Expert and Master', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  choose(s, { [slot(s, /arcane school/i)]: 'classFeature:school-of-battle-magic', 'class-2': 'Necromancer Dedication' })
  s.apply({ type: 'setLevel', level: 2 })
  const c = () => s.view.casting.find((x) => x.kind === 'archetype')
  assert.deepEqual([c().type, c().tradition, c().ability, c().cantripSlots], ['prepared', 'occult', 'int', 2])
  assert.equal(s.view.choice('spells:archetype:necromancer:2').count, 4, 'four cantrips in the dirge')
  assert.deepEqual(c().slots, {}, 'no slots before Basic Necromancer Spellcasting')
  s.apply({ type: 'setLevel', level: 4 })
  choose(s, { 'class-4': 'Basic Necromancer Spellcasting' })
  assert.deepEqual(c().slots, { 1: 1 })
  assert.equal(s.view.choice('spells:archetype:necromancer:4').count, 2, 'two spells of the new rank')
  s.apply({ type: 'setLevel', level: 12 })
  choose(s, { 'class-12': 'Expert Necromancer Spellcasting' })
  assert.deepEqual(c().slots, { 1: 1, 2: 1, 3: 1, 4: 1 })
  s.apply({ type: 'setLevel', level: 18 })
  choose(s, { 'class-18': 'Master Necromancer Spellcasting' })
  assert.deepEqual(c().slots, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 })
})

test('thralls: the class creates two, the dedication one; the stats are the book’s and the Strike uses the spell attack', async () => {
  const s = await necromancer(1, { grim: 'Flesh' })
  const [thrall] = s.view.thralls
  assert.deepEqual([thrall.kind, thrall.name], ['class', 'Necromancer'])
  assert.deepEqual(thrall.stats, {
    level: -1, hp: 1, speed: 15, size: 'Small or Medium', traits: ['mindless', 'undead'],
    immunities: ['bleed', 'death effects', 'disease', 'mental', 'poison'], duration: '1 minute',
    damage: ['bludgeoning', 'piercing', 'slashing'], dice: 1, diceAt: [5, 9, 13, 17],
    note: thrall.stats.note,
  })
  assert.match(thrall.limit, /two thralls/)
  assert.equal(thrall.attack, s.view.sheet.stats['spell-attack:class:necromancer'].value)
  assert.equal(thrall.dice, 1)
  assert.deepEqual(thrall.also, ['Puppeteer: one more once a round, when you cast Create Thrall.'])
  // Not a pet: nothing on the Pets tab.
  assert.deepEqual(s.view.pets, [])
})

test('a thrall’s Strike grows at 5th, 9th, 13th and 17th; the fascination changes its speed and damage', async () => {
  for (const [level, dice] of [[1, 1], [4, 1], [5, 2], [9, 3], [13, 4], [17, 5], [20, 5]]) {
    const s = await necromancer(level)
    assert.equal(s.view.thralls[0].dice, dice, `level ${level}`)
  }
  const bone = await necromancer(1, { grim: 'Bone' })
  assert.deepEqual([bone.view.thralls[0].stats.speed, bone.view.thralls[0].enhancement.name], [20, 'Bone'])
  const spirit = await necromancer(1, { grim: 'Spirit' })
  assert.deepEqual(spirit.view.thralls[0].stats.damage, ['spirit', 'void'])
  const blood = await necromancer(1, { grim: 'Blood' })
  assert.match(blood.view.thralls[0].enhancement.text, /regain 1 Hit Point/)
})

test('the dedication’s thrall limit is one action a turn for one thrall, with the dedication’s own spell attack', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  choose(s, { [slot(s, /arcane school/i)]: 'classFeature:school-of-battle-magic' })
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Necromancer Dedication' })
  const [thrall] = s.view.thralls
  assert.deepEqual([thrall.kind, thrall.limit], ['archetype', 'One action, once a turn: one thrall within 30 feet.'])
  assert.deepEqual(thrall.also, [])
  // Its own spell attack: the dedication's, which is the trained rank the character's own class raises (as the archetype's
  // own Expert and Master Necromancer Spellcasting do).
  assert.equal(thrall.attack, s.view.sheet.stats['spell-attack:archetype:necromancer'].value)
  assert.notEqual(s.view.sheet.stats['spell-attack:archetype:necromancer'], undefined)
})

test('Grave Focus refills the pool; Mortem Ultimatum adds a second 10th-rank slot', async () => {
  const s = await necromancer(20, { choices: { 'class-12': 'Grave Focus', 'class-20': 'Mortem Ultimatum' } })
  assert.equal(status(s, 'class-12'), 'ok')
  assert.equal(s.view.sheet.refocusAll || s.view.book.list('table').some((t) => t.refocusAll === 'feat:grave-focus'), true)
  assert.equal(caster(s).slots[10], 2)
  assert.equal(value(s, 'spell-slots:class:necromancer:10'), 2)
  s.apply({ type: 'useFocus', used: 3 })
  s.apply({ type: 'rest', kind: 'refocus' })
  assert.equal(s.view.sheet.focus.used, 0, 'Grave Focus fills the pool')
})

test('Expanded Necromancy adds its spells to the dirge at the level each rank comes', async () => {
  const s = await necromancer(10, { choices: { 'class-10': 'Expanded Necromancy' } })
  assert.ok(caster(s).spellbook.some((r) => r.name === 'Grisly Growths'))
  assert.ok(!caster(s).spellbook.some((r) => r.name === 'Execute'), 'a 7th-rank spell waits for 13th')
  s.apply({ type: 'setLevel', level: 17 })
  assert.deepEqual(caster(s).spellbook.filter((r) => ['Execute', 'Desiccate', 'Massacre'].includes(r.name)).map((r) => r.name), ['Execute', 'Desiccate', 'Massacre'])
})

test('Conjurer of Corpses and Unholy Resurrection add a spell to the dirge and an extra slot at the top rank', async () => {
  const s = await necromancer(8, { choices: { 'class-6': 'Conjurer of Corpses' } })
  assert.ok(caster(s).spellbook.some((r) => r.name === 'Summon Undead'))
  assert.deepEqual(caster(s).uses.map((x) => [x.name, x.rank, x.spells.map((y) => y.name)]), [['Conjurer of Corpses', 4, ['Summon Undead']]])
  const u = await necromancer(16, { choices: { 'class-14': 'Unholy Resurrection' } })
  assert.ok(caster(u).spellbook.some((r) => r.name === 'Raise Dead'))
  assert.deepEqual(caster(u).uses.map((x) => [x.name, x.rank, x.spells.map((y) => y.name)]), [['Unholy Resurrection', 8, ['Raise Dead']]])
})

test('Widespread Fascination: another fascination’s grave spell, chosen', async () => {
  const s = await necromancer(8, { grim: 'Bone', choices: { 'class-2': 'Widespread Fascination' } })
  const choice = s.view.plan.find((x) => x.kind === 'choice' && /fascination/i.test(x.label)).id
  const other = s.view.choice(choice).options.find((o) => o.id === 'classFeature:flesh')
  choose(s, { [choice]: other.id })
  assert.ok(focus(s).includes('Dead Weight'), 'the flesh fascination’s grave spell')
  assert.equal(s.view.sheet.focus.pool, 3, 'a third focus spell, and the pool at its most')
})

test('the reaper is trained in martial weapons and medium armor', async () => {
  const s = await necromancer(1, { fatal: 'Reaper' })
  assert.deepEqual([s.view.sheet.proficiencies.attacks.martial, s.view.sheet.proficiencies.defenses.medium], [1, 1])
  s.apply({ type: 'setLevel', level: 13 })
  assert.deepEqual([s.view.sheet.proficiencies.attacks.martial, s.view.sheet.proficiencies.defenses.medium], [2, 2])
})

test('Basic Death Dealing gives a 1st- or 2nd-level necromancer feat, Advanced Death Dealing one of up to half the level', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  choose(s, { [slot(s, /arcane school/i)]: 'classFeature:school-of-battle-magic', 'class-2': 'Necromancer Dedication' })
  s.apply({ type: 'setLevel', level: 4 })
  choose(s, { 'class-4': 'Basic Death Dealing' })
  const basic = s.view.plan.find((x) => x.grantedBy === 'class-4')
  assert.ok(basic, 'a feat slot of its own')
  const fits = s.view.choice(basic.id).options.filter((o) => o.status === 'ok').map((o) => o.name)
  assert.ok(fits.length > 1)
  s.apply({ type: 'setLevel', level: 6 })
  choose(s, { 'class-6': 'Advanced Death Dealing' })
  const advanced = s.view.plan.find((x) => x.label === 'Advanced Death Dealing feat')
  assert.ok(advanced, 'its slot')
  const names = s.view.choice(advanced.id).options.filter((o) => o.status === 'ok').map((o) => o.name)
  assert.ok(names.length > 0)
  assert.ok(!names.includes('Instant Army'), 'a 20th-level feat is beyond half the level')
})

test('Mobile Thralls adds the thrall’s extra Speeds to its card', async () => {
  const s = await necromancer(8, { choices: { 'class-4': 'Mobile Thralls' } })
  assert.deepEqual(s.view.thralls[0].notes, ['It can have a climb or swim Speed equal to its land Speed, and from 8th level a fly Speed instead.'])
})

test('the dedication trains Occultism, and another skill for a character already trained in it', async () => {
  const s = await character({ class: 'Wizard', key: 'int' })
  const skills = s.view.plan.find((x) => x.label === 'Trained skills').id
  choose(s, { [slot(s, /arcane school/i)]: 'classFeature:school-of-battle-magic', [skills]: ['occultism', 'society', 'diplomacy', 'nature'] })
  assert.notEqual(s.view.sheet.stats['skill:occultism'].rank, 0, 'already trained')
  s.apply({ type: 'setLevel', level: 2 })
  choose(s, { 'class-2': 'Necromancer Dedication' })
  const extra = s.view.plan.find((x) => /Trained instead/.test(x.label))
  assert.ok(extra, 'another skill instead')
})

test('the prerequisites that name the class’s options are read', async () => {
  const s = await necromancer(1)
  const of = (text) => prerequisiteOf(s.view.book, text)
  assert.deepEqual(of('spirit grim fascination').predicate, 'feature:spirit')
  assert.deepEqual(of('reaper fatal method').predicate, 'feature:reaper')
  assert.deepEqual(of('grave spells').predicate, 'feature:grave-spells')
  assert.equal(of('Basic Death Dealing').predicate, 'feat:basic-death-dealing')
  // Become as Spirit needs the spirit fascination, which this bone necromancer hasn't.
  const feat = s.view.plan.find((x) => x.label === 'Class feat' && x.level === 12)
  const options = s.view.choice(feat.id).options
  const spirit = options.find((o) => o.id === 'feat:become-as-spirit')
  assert.notEqual(spirit.status, 'ok', 'the spirit fascination is the prerequisite')
})
