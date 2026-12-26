// The saved character: what a session writes fits the published schema, and opens again as the same character.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { open, choose, stat, value, status, HUMAN_FIGHTER } from '../testing.js'
import { summaryOf, copyOf, isFresh } from '../index.js'
import { canonicalJson } from './hash.js'
import { STAT_KEY } from '../statKeys.js'

const schema = JSON.parse(readFileSync(new URL('../../../../../public/critcrafter/schema/character/v1.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ strict: true, allowUnionTypes: true, strictRequired: false, strictTypes: false, allErrors: true, verbose: true })
addFormats(ajv)
const validate = ajv.compile(schema)
function assertValid(document) { assert.ok(validate(document), validate.errors?.map((e) => `${e.instancePath} ${e.message.slice(0, 80)}: ${JSON.stringify(e.propertyName ?? e.data)?.slice(0, 200)}`).join('\n')) }

const ID = '6d2f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44'
const NOW = '2026-12-25T18:00:00.000Z'
const LATER = '2026-12-26T09:30:00.000Z'
const save = (s, more) => JSON.parse(JSON.stringify(s.write({ id: ID, now: NOW, ...more })))
const FIGHTER = { ...HUMAN_FIGHTER, 'skills:class': ['stealth', 'medicine', 'lore:Knots'], 'languages:start': ['Elven', 'River cant'], 'granted:heritage': 'feat:assurance', 'granted:heritage#assurance': 'Athletics', 'ancestry-1': 'feat:natural-ambition', 'granted:ancestry-1': 'feat:sudden-charge', 'skill-increase-3': 'athletics' }
async function fighter() {
  const s = await open()
  s.apply({ type: 'setDetails', name: 'Brakka', details: { pronouns: 'she/her' } })
  choose(s, FIGHTER)
  s.apply({ type: 'setLevel', level: 3 })
  s.apply({ type: 'setModifier', stat: 'skill:lore:Knots', amount: 2, note: 'Sailor' })
  s.apply({ type: 'setModifier', stat: 'ac', amount: -1 })
  return s
}
const seen = (s) => ({ sheet: s.view.sheet, plan: s.view.plan })

test('a character opens again with the same choices, numbers and warnings', async () => {
  const s = await fighter()
  s.apply({ type: 'choose', slot: 'class-2', value: 'feat:sudden-charge' }) // had already: flagged
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: true })
  choose(s, { 'archetype-2': 'feat:medic-dedication' })
  s.apply({ type: 'setVariant', key: 'freeArchetype', on: false })
  const document = save(s)
  assertValid(document)
  const again = await open({ document })
  assert.deepEqual(seen(again), seen(s))
  assert.deepEqual(again.history, [])
  assert.equal(status(again, 'archetype-2'), 'dormant')
  assert.equal(value(again, 'skill:lore:Knots'), 0 + 2 + 3 + 2) // Int 0, trained, level 3, the modifier
})

test('choices alone rebuild the character', async () => {
  const s = await fighter()
  const { format, schemaVersion, id, rules, meta, details, choices } = save(s)
  assert.deepEqual(seen(await open({ document: { format, schemaVersion, id, rules, meta, details, choices } })), seen(s))
})

test('saving, opening and saving again keeps the hash, the creation date and extensions', async () => {
  const first = save(await fighter())
  first.extensions = { 'org.example.tracker': { party: 'River Rats', list: [1, { deep: null }] } }
  first.unknown = 'dropped'
  const again = save(await open({ document: first }), { now: LATER })
  assertValid(again)
  assert.equal(again.computed.choicesHash, first.computed.choicesHash)
  assert.equal(again.computed.choicesHash, `sha256:${createHash('sha256').update(canonicalJson(again.choices)).digest('hex')}`)
  assert.deepEqual(again.choices, first.choices)
  assert.deepEqual(again.extensions, first.extensions)
  assert.equal(again.meta.createdAt, NOW)
  assert.equal(again.meta.updatedAt, LATER)
  assert.equal(again.unknown, undefined)
})

test('the same choices made in another order have the same hash', async () => {
  const a = save(await fighter())
  const s = await open()
  s.apply({ type: 'setModifier', stat: 'ac', amount: -1 })
  s.apply({ type: 'setLevel', level: 3 })
  choose(s, { class: 'Fighter', ...FIGHTER })
  s.apply({ type: 'setModifier', stat: 'skill:lore:Knots', amount: 2, note: 'Sailor' })
  assert.equal(save(s).computed.choicesHash, a.computed.choicesHash)
})

test('the snapshot has every number by stat key, each the sum of its lines', async () => {
  const s = await fighter()
  const { computed, rules } = save(s)
  assert.equal(computed.derived, true)
  assert.equal(computed.bundle, rules.bundle)
  assert.deepEqual(Object.keys(computed.sheet.stats).sort(), Object.keys(s.view.sheet.stats).sort())
  for (const [key, x] of Object.entries(computed.sheet.stats)) assert.equal(x.breakdown.reduce((t, l) => t + l.amount, 0), x.value, key)
  assert.deepEqual(computed.sheet.stats['save:fortitude'], {
    label: 'Fortitude', value: 9, rank: 'E', attribute: 'con',
    breakdown: [{ label: 'Con', amount: 2, type: 'ability' }, { label: 'Expert (Fighter)', amount: 4, type: 'proficiency' }, { label: 'Level', amount: 3, type: 'level' }],
  })
  assert.deepEqual(computed.sheet.attributes, { str: 4, dex: 2, con: 2, int: 0, wis: 1, cha: 0 })
})

test('a snapshot is fresh until its choices or its bundle change', async () => {
  const d = save(await fighter())
  assert.equal(isFresh(d), true)
  assert.equal(isFresh({ ...d, choices: { ...d.choices, level: 4 } }), false)
  assert.equal(isFresh({ ...d, rules: { bundle: 'another' } }), false)
  assert.equal(isFresh({ ...d, computed: undefined }), false)
})

test('an accepted problem stays accepted, by code and without any rules text; another one is flagged', async () => {
  const s = choose(await open(), { ancestry: 'Human', heritage: 'Versatile Human' })
  s.apply({ type: 'choose', slot: 'ancestry', value: 'ancestry:elf' })
  s.apply({ type: 'acknowledge', slot: 'heritage' })
  s.apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  choose(s, { 'skill-2': 'feat:battle-medicine' })
  s.apply({ type: 'acknowledge', slot: 'skill-2' })
  const document = save(s)
  assertValid(document)
  const stored = Object.fromEntries(document.choices.slots.map((x) => [x.id, x.acknowledged]))
  assert.deepEqual(stored.heritage, ['other-category'])
  assert.deepEqual(stored['skill-2'], ['prerequisite-unmet:1'])
  const again = await open({ document })
  assert.equal(status(again, 'heritage'), 'acked')
  assert.equal(status(again, 'skill-2'), 'acked')
  document.choices.slots.find((x) => x.id === 'skill-2').acknowledged = ['level']
  assert.equal(status(await open({ document }), 'skill-2'), 'unmet')
})

test('an accepted "prerequisite not checked" survives save and reopen', async () => {
  const s = choose(await open(), { ...HUMAN_FIGHTER, 'general-3': 'Diehard', 'general-7': 'Numb to Death' })
  s.apply({ type: 'acknowledge', slot: 'general-7' })
  const document = save(s)
  assertValid(document)
  assert.deepEqual(document.choices.slots.find((x) => x.id === 'general-7').acknowledged, ['prerequisite-unchecked:2'])
  assert.equal(status(await open({ document }), 'general-7'), 'acked')
})

test('an unknown content id is kept, flagged as unresolved, and takes nothing with it', async () => {
  const document = save(await fighter())
  const at = (id) => document.choices.slots.find((x) => x.id === id)
  at('class').value = { id: 'class:swordlord', name: 'Swordlord', selections: { style: 'aldori' } }
  at('granted:heritage').value = { id: 'feat:gone', name: 'Gone' }
  const s = await open({ document })
  assert.equal(status(s, 'class'), 'unresolved')
  assert.equal(status(s, 'granted:heritage'), 'unresolved')
  assert.deepEqual(s.view.unresolved, [{ id: 'class:swordlord', name: 'Swordlord', slot: 'class' }, { id: 'feat:gone', name: 'Gone', slot: 'granted:heritage' }])
  s.apply({ type: 'acknowledge', slot: 'class' })
  assert.equal(status(s, 'class'), 'unresolved', "it can't be waved through")
  s.apply({ type: 'setModifier', stat: 'hp', amount: 1 })
  const kept = save(s)
  assertValid(kept)
  assert.deepEqual(kept.choices.slots, document.choices.slots, 'the skill increase of the missing class too')
  s.apply({ type: 'choose', slot: 'class', value: 'class:fighter' })
  assert.equal(status(s, 'class'), 'ok')
  assert.equal(s.view.slot('skill-increase-3').value, 'athletics')
})

test('what the engine has no rules for yet passes through as it was', async () => {
  const document = save(await fighter())
  document.choices.inventory = { items: [{ uid: 'i1', item: { id: 'equipment:longsword', name: 'Longsword' }, qty: 1, in: null, held: 1 }], money: { pp: 0, gp: 12, sp: 0, cp: 3 } }
  document.choices.pets = [{ key: 'familiar', kind: 'familiar', familiar: { form: 'Cat' } }]
  document.choices.spellcasting = { sources: [{ key: 'class:fighter', kind: 'class', name: 'Fighter' }] }
  document.choices.baselines = [{ target: 'skill-rank:medicine', value: 'E' }]
  document.import = { source: 'pathbuilder', importedAt: NOW, differences: [] }
  document.choices.slots[0].imported = { confidence: 'guessed', note: 'x' }
  assertValid(document)
  const again = save(await open({ document }))
  assert.deepEqual(again.choices, document.choices)
  assert.deepEqual(again.import, document.import)
})

test('only a character of this version opens, and the reason is given', async () => {
  const good = save(await fighter())
  const reason = async (document) => { try { await open({ document }); return 'opened' } catch (e) { return e.reason } }
  for (const x of [null, [], 'x', { success: true, build: {} }, { ...good, format: 'critcrafter-backup' }]) assert.equal(await reason(x), 'not-a-character')
  assert.equal(await reason({ ...good, schemaVersion: 2 }), 'newer-version')
  const broken = (change) => { const d = structuredClone(good); change(d); return reason(d) }
  for (const change of [
    (d) => { delete d.choices }, (d) => { d.schemaVersion = '1' }, (d) => { d.choices.level = 21 }, (d) => { d.choices.slots = {} }, (d) => { d.choices.slots[0] = null },
    (d) => { d.choices.slots.push(d.choices.slots[0]) }, (d) => { d.choices.slots.find((x) => x.id === 'class').value = 'fighter' }, (d) => { d.choices.slots.find((x) => x.kind === 'boosts').value = { free: 'str' } },
    (d) => { d.choices.modifiers = [{ stat: 'ac', amount: 'two' }] }, (d) => { d.meta = null }, (d) => { d.choices.inventory = [] },
  ]) assert.equal(await broken(change), 'damaged', String(change))
})

test('a copy is another character with the same choices', async () => {
  const d = save(await fighter())
  const id = '0c3f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44'
  const copy = copyOf(d, { id, name: 'Brakka (copy)', now: LATER })
  assertValid(copy)
  assert.deepEqual([copy.id, copy.meta.name, copy.meta.createdAt], [id, 'Brakka (copy)', LATER])
  assert.equal(copy.computed.choicesHash, d.computed.choicesHash)
  assert.equal(d.meta.name, 'Brakka')
})

test("a library row is read from the document", async () => {
  assert.deepEqual(summaryOf(save(await fighter())), { name: 'Brakka', level: 3, class: 'Fighter', ancestry: 'Human', heritage: 'Versatile Human' })
  assert.deepEqual(summaryOf(save(await open())), { name: '', level: 1, class: '', ancestry: '', heritage: '' })
})

test('every ancestry, background and class, with an answer in every open choice, saves and opens the same', async () => {
  const s = await open()
  for (const slot of ['ancestry', 'background', 'class']) {
    for (const { id } of s.view.choice(slot).options) {
      const one = await open()
      one.apply({ type: 'choose', slot, value: id })
      for (let round = 0; round < 4; round++) {
        for (const x of one.view.plan.filter((p) => p.level <= 3 && p.status === 'todo' && ['choice', 'pick'].includes(p.kind) && p.id.includes(slot))) {
          const o = one.view.choice(x.id).options.find((q) => !q.why)
          if (o) one.apply({ type: 'choose', slot: x.id, value: o.id })
        }
      }
      const document = save(one)
      assertValid(document)
      assert.deepEqual(seen(await open({ document })), seen(one), id)
    }
  }
})

test('the schema and the engine agree on stat keys', () => assert.equal(schema.$defs.statKey.pattern, STAT_KEY))

test('the document has no table state, no other program\'s data, no account data and no rules text', async () => {
  const s = await fighter()
  s.apply({ type: 'mark', label: 'HP' })
  const d = save(s, { hp: 3, shareKey: 'k', pathbuilderId: 1 })
  assert.deepEqual(Object.keys(d), ['format', 'schemaVersion', 'id', 'rules', 'meta', 'details', 'choices', 'computed'])
  assert.deepEqual(Object.keys(d.choices), ['level', 'variants', 'slots', 'spellcasting', 'inventory', 'pets', 'modifiers', 'baselines'])
  const text = JSON.stringify(d)
  for (const e of s.view.sheet.entries) if (e.entry.description) assert.ok(!text.includes(e.entry.description.slice(0, 40)), e.entry.id)
  assert.equal(stat(s, 'hp').value, d.computed.sheet.stats.hp.value)
})

test('an answer that is a set of rules data is saved as a word, and still counts', async () => {
  const { loadBundleFromDisk } = await import('../../editor/rules/bundleFromDisk.js')
  const { answerId } = await import('../rules/elements/choiceSet.js')
  const { entries } = await loadBundleFromDisk()
  const lists = entries.flatMap((e) => (e.system?.rules || []).filter((r) => r.key === 'ChoiceSet' && Array.isArray(r.choices) && r.choices.some((o) => o.value && typeof o.value === 'object')).map((r) => [e.id, r.choices]))
  assert.ok(lists.length > 5)
  for (const [id, options] of lists) {
    const words = options.map((o) => answerId(o, options))
    assert.equal(new Set(words).size, words.length, `${id}: ${words}`)
    for (const w of words) assert.match(String(w), /^[a-z0-9-]+$/, id)
  }
})
test('a modifier on something that is not a stat key is refused', async () => {
  const s = await open()
  assert.throws(() => s.apply({ type: 'setModifier', stat: 'Armor Class', amount: 1 }), /not a stat key/)
})
test('saving under another id makes a new character, and only what was saved counts', async () => {
  const s = await open({ document: save(await fighter()) })
  const id = '0c3f9a71-3b84-4c0e-b1f5-0e8a7c3d2b44'
  const copy = s.write({ id, name: 'Copy', now: LATER })
  assert.deepEqual([copy.id, copy.meta.name, copy.meta.createdAt], [id, 'Copy', LATER])
  assert.deepEqual([s.write({ now: LATER }).id, s.write({ now: LATER }).meta.createdAt], [ID, NOW])
  s.saved(copy)
  assert.deepEqual([s.write({ now: NOW }).id, s.write({ now: NOW }).meta.createdAt], [id, LATER])
})

test('typed Lores, languages a feat gives and answers inside feats save and open the same', async () => {
  const s = choose(await open(), {
    ...HUMAN_FIGHTER, 'languages:start': ['River cant'], 'skills:class': ['society', 'lore:Clockwork toys'],
    'skill-2': 'Multilingual', 'languages:skill-2:multilingual': ['Elven', 'Sea song'], 'skill-4': 'Additional Lore', 'skill-4#lore': 'Engineering Lore',
  })
  const document = save(s)
  assertValid(document)
  const again = await open({ document })
  assert.deepEqual(seen(again), seen(s))
  assert.deepEqual(save(again).choices, document.choices)
  s.apply({ type: 'acknowledge', slot: 'languages:start' })
  assertValid(save(s))
})

test('an accepted language that is already known stays accepted', async () => {
  const s = choose(await open(), { ancestry: 'Human', 'languages:start': ['Elven'] })
  s.apply({ type: 'choose', slot: 'languages:start', value: ['common', 'Elven'] })
  s.apply({ type: 'acknowledge', slot: 'languages:start' })
  const document = save(s)
  assertValid(document)
  assert.equal(status(await open({ document }), 'languages:start'), 'acked')
})

test('held and worn items survive save and reopen: armor in the document, what is in hand and raised beside it', async () => {
  const s = await open()
  choose(s, HUMAN_FIGHTER)
  const add = (uid, item, more) => s.apply({ type: 'addItem', item, uid, ...more })
  add('i1', 'equipment:longsword', { nickname: 'Old Faithful' })
  add('i2', 'equipment:steel-shield')
  add('i3', 'equipment:leather-armor')
  add('i4', 'equipment:dagger')
  for (const uid of ['i1', 'i2', 'i3']) s.apply({ type: 'equip', uid, on: true })
  s.apply({ type: 'raise', uid: 'i2', on: true })
  s.apply({ type: 'setGrip', uid: 'i4', hands: 2 })
  s.apply({ type: 'setModifier', stat: 'strike:i1', amount: 1 })
  s.apply({ type: 'setModifier', stat: 'strike-damage:i1', amount: 2 })
  const document = save(s)
  assertValid(document)
  assert.equal(document.choices.table, undefined)
  assert.deepEqual(document.choices.inventory.items.map((it) => [it.held, it.worn]).slice(0, 3), [[undefined, undefined], [undefined, undefined], [undefined, true]])
  const again = await open({ document, table: s.table })
  const loadout = (x) => x.view.gear.map((g) => [g.uid, g.name, g.nickname, g.held, g.worn])
  assert.deepEqual(loadout(again), loadout(s))
  assert.deepEqual(again.view.gear.map((g) => [g.held, g.worn, g.raised]).slice(0, 3), [[1, false, false], [1, false, true], [0, true, false]])
  for (const key of ['strike:i1', 'strike-damage:i1']) assert.equal(value(again, key), value(s, key), key)
  assert.equal(value(again, 'ac'), value(s, 'ac'))
  // A saved loadout (from an import) is in hand when the character is opened without table state.
  const loaded = structuredClone(document)
  loaded.choices.inventory.items[0].held = 1
  assert.equal((await open({ document: loaded })).view.gear[0].held, 1)
  assert.deepEqual(save(again).choices, document.choices)
})

test('an item the bundle does not have is kept and unresolved; a broken item is damage', async () => {
  const s = await open()
  s.apply({ type: 'addItem', item: 'equipment:longsword', uid: 'i1' })
  const document = save(s)
  document.choices.inventory.items[0].item = { id: 'equipment:vorpal-spoon', name: 'Vorpal Spoon' }
  const again = await open({ document })
  assert.deepEqual(again.view.unresolved, [{ id: 'equipment:vorpal-spoon', name: 'Vorpal Spoon' }])
  assert.deepEqual(save(again).choices, document.choices)
  document.choices.inventory.items[0].item = 'longsword'
  await assert.rejects(open({ document }), { reason: 'damaged' })
})
