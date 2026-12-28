// #807: each committed export, imported, written as Pathbuilder JSON again and posted through the real
// critcrafterSheet handler. Three checks share one import (the slow part):
//   - import then export equals the original, apart from computed values, listed fixes and listed losses;
//   - the sheet function's numbers match the engine's, apart from logged differences;
//   - every difference has a reason with a rules citation (export-differences.json).
// The store for the handler is built from the published rules bundle: tests must not need Firestore.
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'
import { rulebookOf } from '../rulebook.js'
import { matching, nameKey } from './names.js'
import { readPathbuilder } from './read.js'
import { Session } from '../session.js'
import { exportFiles, readExport } from './all-exports.js'
import { REASONS as IMPORT_REASONS } from './accepted-reasons.js'
import { SHARDS, shardFiles } from './all-exports-check.js'

const require = createRequire(import.meta.url)
const { createSheetHandler } = require('../../../../../functions/critcrafter/index.js')
const { nameKey: functionNameKey } = require('../../../../../functions/critcrafter/nameKey.js')

const ACCEPTED = JSON.parse(readFileSync(fileURLToPath(new URL('./accepted-differences.json', import.meta.url)), 'utf8'))
const DIFFERENCES = JSON.parse(readFileSync(fileURLToPath(new URL('./export-differences.json', import.meta.url)), 'utf8'))

const sort = (list) => [...list].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0))
const bag = (list) => sort(list.map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))).reduce((out, key) => { out[key] = (out[key] || 0) + 1; return out }, {})
const json = (value) => JSON.stringify(value)
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/** The rules bundle and the handler's in-memory corpus, built once per test process. */
let loaded = null
async function corpus() {
  if (loaded) return loaded
  const bundle = await loadBundleFromDisk()
  const book = rulebookOf(bundle)
  const docs = bundle.entries.filter((e) => e.category !== 'alias' && e.category !== 'table').map((entry) => {
    const system = entry.system ?? {}
    const type = entry.category
    const number = (value) => (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null)
    const data = {
      name: entry.name, nameKey: functionNameKey(entry.name), type,
      level: system.level?.value ?? null, traits: system.traits?.value ?? [], rarity: system.traits?.rarity ?? null,
      actionType: system.actionType?.value ?? null, actions: system.actions?.value ?? null,
      bulk: system.bulk?.value ?? null, price: system.price?.value ?? null,
      spell: type === 'spell' ? {
        rank: system.level?.value ?? null,
        defense: system.defense?.save?.statistic ? { statistic: system.defense.save.statistic, basic: Boolean(system.defense.save.basic) } : null,
        duration: String(system.duration?.value ?? '').trim() ? (system.duration?.sustained ? `sustained ${system.duration.value}` : system.duration.value) : null,
        area: system.area ? { type: system.area.type ?? null, value: system.area.value ?? null } : null,
        range: String(system.range?.value ?? '') || null, time: String(system.time?.value ?? '') || null,
        traditions: system.traits?.traditions ?? [], ritual: Boolean(system.ritual),
      } : null,
      description: entry.description ?? '', aliases: [], license: entry.license ?? null, remaster: Boolean(entry.remaster), title: entry.title,
      ...(type === 'equipment' ? {
        item: {
          itemType: entry.foundry?.type ?? null, category: system.category ?? null, group: system.group ?? null, usage: system.usage?.value ?? null,
          range: number(system.range), acBonus: number(system.acBonus), dexCap: number(system.dexCap), hardness: number(system.hardness),
          hp: entry.foundry?.type === 'shield' ? number(system.hp?.max) : null,
        },
      } : {}),
    }
    return { id: entry.id, data }
  })
  const byId = new Map(docs.map((doc) => [doc.id, doc]))
  for (const alias of bundle.aliases) {
    if (alias.kind !== 'name') continue
    for (const id of alias.to || []) {
      const doc = byId.get(id)
      if (!doc) continue
      const key = functionNameKey(alias.from)
      if (key && key !== doc.data.nameKey && !doc.data.aliases.includes(key)) doc.data.aliases.push(key)
    }
  }
  const store = {
    async byNameKeys(keys) { return docs.filter((doc) => keys.includes(doc.data.nameKey)) },
    async byAliases(keys) { return docs.filter((doc) => doc.data.aliases.some((a) => keys.includes(a))) },
    async meta() { return { sha: bundle.foundry.sha } },
  }
  const handler = createSheetHandler({ store, now: () => new Date('2026-01-01T00:00:00.000Z') })
  loaded = { bundle, book, handler }
  return loaded
}

/** Post the editor's file through the real HTTP handler. */
async function sheetOf(handler, file) {
  const body = Buffer.from(json(file))
  const req = { method: 'POST', headers: { 'content-length': String(body.length) }, rawBody: body, header: () => undefined }
  const res = {
    statusCode: 200, body: '',
    status(code) { res.statusCode = code; return res },
    set() { return res },
    send(text) { res.body = text; return res },
  }
  await handler(req, res)
  if (res.statusCode !== 200) throw new Error(`handler answered ${res.statusCode}: ${res.body.slice(0, 300)}`)
  return JSON.parse(res.body)
}

function library(book) {
  const nameOf = (category, name) => {
    if (!name) return name ?? null
    const said = String(name)
    const [exact] = matching(book, book.list(category), said)
    if (exact) return exact.name
    const [base] = matching(book, book.list(category), said.replace(/\s*\([^()]*\)$/, ''))
    return base ? base.name : said
  }
  const featName = (name) => {
    const said = String(name)
    const [exact] = matching(book, book.list('feat'), said)
    if (exact) return exact.name
    const [base] = matching(book, book.list('feat'), said.replace(/\s*\([^()]*\)$/, ''))
    return base ? base.name : said
  }
  return { nameOf, featName }
}

/** Names Pathbuilder wrote for content the import placed elsewhere or kept by name, for the classifier. */
function reportNames(report) {
  return {
    unsupported: new Set(report.unsupported.map((x) => nameKey(x.name))),
    unplaced: new Set(report.unplaced.map((x) => nameKey(x.name))),
    left: new Set(report.left.map((x) => nameKey(x.name))),
    gearKept: new Set(report.gearKept.map((x) => nameKey(x.name))),
    petKept: new Set(report.petKept.map((x) => nameKey(x.name))),
    spellKept: new Set(report.spells.kept.map((x) => nameKey(x.name))),
  }
}

/** The export's own canon: only choices and content, no numbers the rules compute, no order. */
function canon(build, { book, report }) {
  const { nameOf, featName } = library(book)
  const keptGear = report.gearKept.flatMap((x) => [nameKey(x.name), nameKey(nameOf('equipment', x.name))])
  const containers = build.equipmentContainers || {}
  const keptContainers = new Set()
  for (const row of build.equipment || []) for (const value of row.slice(2)) if (typeof value === 'string' && containers[value]) keptContainers.add(value)
  const containerKeys = new Map()
  const containerRows = []
  for (const [id, container] of Object.entries(containers)) {
    if (!keptContainers.has(id)) continue
    const name = nameOf('equipment', container.containerName)
    const key = json([name, Boolean(container.bagOfHolding), Boolean(container.backpack), Boolean(container.augmentations)])
    containerKeys.set(id, key)
    containerRows.push(key)
  }
  const weapons = []
  const armor = []
  const moved = []
  for (const weapon of build.weapons || []) {
    if (keptGear.includes(nameKey(weapon.name)) || keptGear.includes(nameKey(weapon.display))) { moved.push([nameOf('equipment', weapon.name), weapon.qty || 1]); continue }
    // The category, die and damage type come from the rules entry; Pathbuilder's copy is one of the computed values.
    weapons.push(json({
      name: nameOf('equipment', weapon.name), qty: weapon.qty, mat: weapon.mat,
      display: nameOf('equipment', weapon.display), runes: sort(weapon.runes || []), isInventor: Boolean(weapon.isInventor), grade: weapon.grade || '',
    }))
  }
  // Pathbuilder's unworn armor rows carry the worn armor's name; their display is the item's own name (#799).
  const armorName = (item) => {
    const display = nameOf('equipment', item.display)
    const known = matching(book, book.list('equipment'), display).length > 0 || keptGear.includes(nameKey(display))
    return known ? display : nameOf('equipment', item.name)
  }
  for (const item of build.armor || []) {
    const name = armorName(item)
    if (keptGear.includes(nameKey(name))) { moved.push([name, item.qty || 1]); continue }
    // An armor's display is the generated label (runes and material); Pathbuilder leaves it stale.
    armor.push(json({
      name, qty: item.qty, mat: item.mat,
      worn: Boolean(item.worn), runes: sort(item.runes || []), grade: item.grade || '',
    }))
  }
  const equipment = (build.equipment || []).map((row) => {
    const parts = row.map((value, index) => (index >= 2 && containerKeys.has(value) ? containerKeys.get(value) : value))
    return json([nameOf('equipment', parts[0]), ...parts.slice(1).filter((value) => value !== 'Invested')])
  }).concat(moved.map((row) => json(row)))
  // A Pathbuilder container bucket is an item too; the export writes the item and its bucket (#802).
  const held = new Set(equipment.map((row) => nameKey(JSON.parse(row)[0])))
  for (const [id, container] of Object.entries(containers)) {
    if (!keptContainers.has(id)) continue
    const name = nameOf('equipment', container.containerName)
    if (!held.has(nameKey(name))) { held.add(nameKey(name)); equipment.push(json([name, 1])) }
  }
  const caster = (row) => {
    const spells = sort([...(row.spells || []).flatMap((g) => g.list || [])])
    const prepared = sort([...(row.prepared || []).flatMap((g) => g.list || [])])
    if (!spells.length && !prepared.length) return null
    return json({ name: row.name, magicTradition: row.magicTradition ?? null, spellcastingType: row.spellcastingType ?? '', ability: row.ability ?? null, innate: Boolean(row.innate), spells, prepared })
  }
  const focus = {}
  for (const [tradition, byAbility] of Object.entries(build.focus || {})) {
    for (const [ability, block] of Object.entries(byAbility || {})) {
      const cantrips = sort(block?.focusCantrips || [])
      const spells = sort(block?.focusSpells || [])
      if (cantrips.length || spells.length) (focus[`${tradition}/${ability}`] ??= []).push(json({ cantrips, spells }))
    }
  }
  const petName = (name) => nameOf('equipment', name)
  const pet = (row) => json({
    ...row,
    // Pathbuilder writes its first incredible type while the companion has none.
    incredibleType: row.incredible ? row.incredibleType : null,
    name: row.name,
    animal: row.animal,
    armor: petName(row.armor),
    equipment: sort((row.equipment || []).map(([name, qty]) => json([petName(name), qty || 1]))),
    specializations: sort(row.specializations || []),
  })
  return {
    identity: {
      name: build.name, class: nameOf('class', build.class), dualClass: build.dualClass || null, level: build.level,
      xp: Number(build.xp) || 0, ancestry: nameOf('ancestry', build.ancestry) || null, heritage: nameOf('heritage', build.heritage) || null,
      background: nameOf('background', String(build.background || '').replace(/\s*\[[^\]]*\]$/, '')) || null,
      deity: build.deity === 'Not set' ? null : build.deity || null,
      gender: build.gender === 'Not set' ? null : build.gender || null, age: build.age === 'Not set' ? null : build.age || null,
      alignment: build.alignment || 'N',
    },
    feats: bag((build.feats || []).map((row) => [featName(row[0]), row[1] ?? null])),
    lores: bag((build.lores || []).map(([name]) => nameOf('skill', name))),
    equipment: bag(equipment),
    containers: bag(containerRows),
    weapons: bag(weapons),
    armor: bag(armor),
    money: build.money || {},
    spellCasters: bag((build.spellCasters || []).map(caster).filter(Boolean)),
    focus: Object.fromEntries(Object.entries(focus).map(([key, rows]) => [key, bag(rows)])),
    pets: bag((build.pets || []).map(pet)),
    familiars: bag((build.familiars || []).map((row) => json({ ...row, equipment: sort((row.equipment || []).map(([name, qty]) => json([petName(name), qty || 1]))), abilities: sort((row.abilities || []).map((name) => String(name).replace(/\s*\([^()]*\)$/, ''))) }))),
    inventorMods: bag((build.inventorMods || []).map((mod) => json(mod))),
    rituals: bag(build.rituals || []),
  }
}

function walk(mine, theirs, path, out, content = null) {
  if (mine === theirs) return
  if (typeof mine !== typeof theirs || mine === null || theirs === null || typeof mine !== 'object' || Array.isArray(mine) || Array.isArray(theirs)) {
    out.push({ path, content, mine, theirs })
    return
  }
  for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    if (!(key in mine)) { out.push({ path: `${path}.${key}`, content: key, mine: null, theirs: theirs[key], added: true }); continue }
    if (!(key in theirs)) { out.push({ path: `${path}.${key}`, content: key, mine: mine[key], theirs: null, removed: true }); continue }
    walk(mine[key], theirs[key], `${path}.${key}`, out, key)
  }
}

/** Import then export against the original: items with a path and both values. */
function roundTripItems(original, exported, context) {
  const before = canon(original.build, context)
  const after = canon(exported.build, context)
  const out = []
  walk(before, after, '', out)
  return out.map((item) => ({
    ...item,
    sig: `roundtrip ${item.path} ${json(item.mine)}/${json(item.theirs)}`,
    side: item.mine === null ? 'added' : item.theirs === null ? 'removed' : 'changed',
  }))
}

const statLabel = (key) => (key === 'perception' ? 'Perception' : key.startsWith('save:') ? capital(key.slice(5)) : null)

/** The sheet function's numbers against the engine's, plus the two open sheet bugs. */
function sheetItems(sheet, session, exported) {
  const stats = session.view.sheet.stats
  const out = []
  const add = (kind, key, sheetValue, engineValue, more = {}) => out.push({ kind, key, sheet: sheetValue, engine: engineValue, ...more, sig: `sheet ${kind} ${key} ${json(sheetValue)}/${json(engineValue)}` })
  const compare = (kind, key, mine, theirs) => { if (mine !== theirs) add(kind, key, mine, theirs) }
  compare('hp', 'hp', sheet.header.hp?.value, stats.hp?.value)
  compare('perception', 'perception', sheet.header.perception?.value, stats.perception?.value)
  compare('speed', 'speed', sheet.header.speed?.value, stats.speed?.value)
  for (const save of sheet.stats.saves) compare('save', save.id, save.bonus?.value, stats[`save:${save.id}`]?.value)
  compare('class-dc', 'class-dc', sheet.stats.classDc?.value, stats['class-dc']?.value)
  for (const ability of sheet.stats.abilities) compare('ability', ability.id, ability.mod, session.view.sheet.attributes[ability.id]?.modifier)
  const skills = new Map(Object.entries(stats).filter(([key]) => key.startsWith('skill:')).map(([, stat]) => [stat.label, stat.value]))
  for (const skill of sheet.skills) compare('skill', skill.name, skill.bonus?.value, skills.get(skill.name))
  const engineCasters = session.view.casting.map((source) => ({
    name: source.kind === 'archetype' ? `Archetype ${capital(source.key.split(':')[1])}` : source.name,
    attack: stats[`spell-attack:${source.key}`]?.value ?? null,
    dc: stats[`spell-dc:${source.key}`]?.value ?? null,
  }))
  const used = new Set()
  for (const caster of sheet.spells.casters) {
    const hit = engineCasters.find((row) => row.name === caster.name && !used.has(row))
    if (hit) used.add(hit)
    for (const kind of ['attack', 'dc']) {
      const mine = caster[kind]?.value ?? null
      const theirs = hit ? hit[kind] : null
      if (mine === theirs) continue
      add(hit ? 'caster' : 'caster-missing-engine', `${caster.name}:${kind}`, mine, theirs, { name: caster.name })
    }
  }
  const focus = sheet.spells.focus
  const focusAtk = focus?.attack?.value ?? null
  const focusDc = focus?.dc?.value ?? null
  compare('focus-pool', 'focus-pool', focus?.pool ?? 0, stats['focus-pool']?.value ?? 0)
  const sources = Object.keys(session.view.sheet.focus.sources)
  if (sources.length === 1) {
    const as = sources[0]
    compare('focus', `attack:${as}`, focusAtk, stats[`spell-attack:focus:${as}`]?.value ?? null)
    compare('focus', `dc:${as}`, focusDc, stats[`spell-dc:focus:${as}`]?.value ?? null)
  } else if (!sources.length && (focusAtk !== null || focusDc !== null)) {
    add('focus-missing-engine', 'focus', { attack: focusAtk, dc: focusDc }, null)
  }
  // #688: one attack and DC for the whole focus block, though each tradition has its own.
  const blocks = []
  for (const [tradition, byAbility] of Object.entries(exported.build.focus || {})) {
    for (const [ability, block] of Object.entries(byAbility || {})) {
      const bonus = (Number(block?.abilityBonus) || 0) + (Number(block?.proficiency) || 0) + ((Number(block?.proficiency) || 0) > 0 ? exported.build.level : 0) + (Number(block?.itemBonus) || 0)
      blocks.push({ tradition, ability, attack: bonus, dc: 10 + bonus, spells: [...(block?.focusCantrips || []), ...(block?.focusSpells || [])] })
    }
  }
  const best = blocks.reduce((a, b) => (!a || b.attack > a.attack ? b : a), null)
  if (blocks.length > 1) {
    for (const block of blocks) {
      if (!block.spells.length || block.attack === best.attack) continue
      add('focus-second-tradition', `${block.tradition}/${block.ability}`, { attack: focusAtk, dc: focusDc }, { attack: block.attack, dc: block.dc }, { spells: block.spells })
    }
  }
  const strikes = Object.entries(stats).filter(([key]) => key.startsWith('strike:')).map(([key, stat]) => ({
    key, name: stat.label.replace(/ attack$/, ''), value: stat.value,
  }))
  const usedStrikes = new Set()
  for (const weapon of sheet.gear.weapons) {
    const hit = strikes.find((row) => row.name === weapon.name && !usedStrikes.has(row.key))
    if (!hit) { add('weapon-missing-engine', weapon.name, weapon.attack?.value ?? null, null, { name: weapon.name }); continue }
    usedStrikes.add(hit.key)
    compare('weapon', weapon.name, weapon.attack?.value, hit.value)
  }
  return out
}

/** Everything #806 already explained for this file, by stat key or name. */
function acceptedReason(file, text) {
  if (!text) return null
  const map = ACCEPTED.exports[file] || {}
  for (const [reason, rows] of Object.entries(map)) if (rows.some((row) => row.includes(text))) return reason
  return null
}

function numberReason(file, key, engine) {
  const map = ACCEPTED.exports[file] || {}
  const rows = Object.entries(map).flatMap(([reason, list]) => list.filter((row) => row.startsWith(`num ${key} `)).map((row) => ({ reason, row })))
  const exact = rows.find(({ row }) => row.startsWith(`num ${key} ${engine}/`))
  return (exact || rows[0])?.reason || null
}

function boundaryName(names, name) {
  const key = nameKey(name)
  const lists = [names.unsupported, names.unplaced, names.left, names.gearKept, names.petKept, names.spellKept]
  return lists.some((list) => list.has(key) || [...list].some((entry) => entry === key || entry.startsWith(`${key} `)))
}

/** The option each side gives a feat, where both sides have it: null when only one side does. */
function featOptions(context, name) {
  const key = nameKey(name)
  const options = (build) => (build.feats || []).filter((row) => nameKey(row[0]) === key).map((row) => row[1] ?? null)
  const original = options(context.original.build)
  const exported = options(context.exported.build)
  if (!original.length || !exported.length) return null
  return { original: json(sort(original)), exported: json(sort(exported)) }
}

function isUnarmed(context, name) {
  const key = nameKey(name)
  return [...(context.original.build.weapons || []), ...(context.exported.build.weapons || [])].some((row) => (nameKey(row.name) === key || nameKey(row.display) === key) && row.prof === 'unarmed')
}

function armorEntry(context, name) {
  const [hit] = matching(context.book, context.book.list('equipment'), String(name || ''))
  return hit?.foundry?.type === 'armor' || hit?.foundry?.type === 'shield' || hit?.system?.itemType === 'armor' || hit?.system?.itemType === 'shield'
}

function contentName(content) {
  if (content === null || content === undefined) return ''
  try {
    const parsed = JSON.parse(String(content))
    if (Array.isArray(parsed)) return String(parsed[0] ?? '')
    if (parsed && typeof parsed === 'object') return String(parsed.name ?? parsed.tradition ?? '')
  } catch { return String(content) }
}

/**
 * Why a difference is allowed: the reason id whose citation applies, or null when it has none.
 * @returns {string|null}
 */
function reasonFor(item, context) {
  if (item.sheet !== undefined || item.kind) return sheetReason(item, context)
  const { file, report } = context
  const path = item.path
  const names = reportNames(report)
  const name = contentName(item.content)
  // The two open sheet bugs and the engine's own rules differences have their own reasons.
  if (path.startsWith('.identity.dualClass')) return 'dual-class'
  if (path.startsWith('.identity')) return acceptedReason(file, name) || (names.unsupported.has(nameKey(name)) ? 'unsupported-content' : 'pathbuilder-name')
  if (path.startsWith('.feats')) {
    const reason = acceptedReason(file, name)
    if (reason) return reason
    if (item.side === 'removed' || item.side === 'added') {
      const options = featOptions(context, name)
      if (options) {
        if (options.original !== options.exported) return 'feat-choice'
        return 'feat-count'
      }
      if (item.side === 'removed' && boundaryName(names, name)) return 'unsupported-content'
      return item.side === 'added' ? 'granted-feat' : 'unsupported-content'
    }
    return 'pathbuilder-name'
  }
  if (path.startsWith('.lores')) {
    if (item.side === 'removed' || boundaryName(names, name)) return 'unsupported-content'
    return 'rules-granted-skill'
  }
  if (path.startsWith('.spellCasters')) {
    if (name === 'Eidolon') return 'eidolon-innate'
    if (item.side === 'removed' || boundaryName(names, name)) return acceptedReason(file, name) || 'spell-kept'
    if (item.side === 'added') return 'exported-granted-spell'
    return 'spell-placement'
  }
  if (path.startsWith('.focus')) {
    // A focus spell nothing here grants, written back where Pathbuilder puts one without a tradition.
    if (item.side === 'added' && path.startsWith('.focus.Unassigned')) return 'spell-kept'
    if (item.side === 'removed' || boundaryName(names, name)) return acceptedReason(file, name) || 'spell-kept'
    return 'focus-source'
  }
  if (path.startsWith('.equipment') || path.startsWith('.weapons') || path.startsWith('.armor') || path.startsWith('.containers')) {
    if ((path.startsWith('.equipment') || path.startsWith('.armor')) && armorEntry(context, name)) return 'gear-classification'
    if (path.startsWith('.weapons') && isUnarmed(context, name)) return 'unarmed-attack'
    if (names.gearKept.has(nameKey(name))) return 'gear-kept'
    if (item.side === 'removed' || boundaryName(names, name)) return 'gear-kept'
    return 'pathbuilder-name'
  }
  if (path.startsWith('.pets') || path.startsWith('.familiars')) {
    if (names.petKept.has(nameKey(name)) || boundaryName(names, name)) return 'pet-kept'
    return item.side === 'added' ? 'familiar-granted' : 'familiar-options'
  }
  if (path.startsWith('.inventorMods')) return 'construct-option'
  if (path.startsWith('.rituals')) return 'ritual-kept'
  if (path.startsWith('.money') || path.startsWith('.identity')) return 'pathbuilder-name'
  // #806 lists every import difference with a rules citation; a round-trip difference it names inherits it.
  return acceptedReason(file, name)
}

function sheetReason(item, context) {
  if (item.kind === 'focus-second-tradition') return 'sheet-focus-688'
  if (item.kind === 'caster-missing-engine') {
    const name = item.name || ''
    if (name === 'Eidolon') return 'eidolon-innate'
    if (context.session.view.character.spellcasting?.kept?.innate?.some((row) => nameKey(row.name) === nameKey(name))) return 'sheet-kept-content'
    const reason = acceptedReason(context.file, `caster ${name}`) || acceptedReason(context.file, name)
    return reason || 'sheet-kept-content'
  }
  if (item.kind === 'focus-missing-engine') return 'sheet-kept-content'
  if (item.kind === 'weapon-missing-engine') return 'sheet-kept-content'
  // #679: a "Potency Bonus" in the file the sheet function drops.
  const skillLabel = () => item.key.replace(/^(.*) Lore$/, 'Lore: $1')
  const label = item.kind === 'save' ? capital(item.key) : item.kind === 'perception' ? 'Perception' : item.kind === 'skill' ? skillLabel() : statLabel(item.key)
  if (label) {
    const potency = Number((context.exported.build.mods || {})[label]?.['Potency Bonus']) || 0
    if (potency && Number(item.engine) - Number(item.sheet) === potency) return 'sheet-abp-679'
  }
  if (item.kind === 'skill' || item.kind === 'save' || item.kind === 'perception' || item.kind === 'class-dc' || item.kind === 'hp' || item.kind === 'speed' || item.kind === 'ability') {
    const key = item.kind === 'skill' ? `skill:${skillId(item.key)}` : item.kind === 'save' ? `save:${item.key}` : item.kind
    const reason = numberReason(context.file, key, item.engine)
    if (reason) return reason
  }
  if (item.kind === 'caster' || item.kind === 'focus' || item.kind === 'weapon') return acceptedReason(context.file, item.name || item.key) || 'sheet-exported-number'
  return acceptedReason(context.file, item.key) || null
}

function skillId(name) {
  const key = nameKey(name)
  const known = { acrobatics: 1, arcana: 1, athletics: 1, crafting: 1, deception: 1, diplomacy: 1, intimidation: 1, medicine: 1, nature: 1, occultism: 1, performance: 1, religion: 1, society: 1, stealth: 1, survival: 1, thievery: 1 }
  const slug = key.replaceAll(' ', '-')
  if (known[slug]) return slug
  return `lore:${String(name).replace(/\s+lore$/i, '').replaceAll('.', '')}`
}

/** One export through all three checks. The import is the expensive part and is shared. */
export async function checkFile(file) {
  const { book, handler } = await corpus()
  const original = readExport(file)
  const { character, report } = readPathbuilder(structuredClone(original), book)
  const session = new Session(book, character)
  const { file: exported, losses } = session.pathbuilder()
  const sheet = await sheetOf(handler, exported)
  const context = { file, book, report, losses, session, exported, original }
  const items = [...roundTripItems(original, exported, context), ...sheetItems(sheet, session, exported)]
  const actual = {}
  const unexplained = []
  for (const item of items) {
    const reason = reasonFor(item, context)
    if (!reason) { unexplained.push(item); continue }
    ;(actual[reason] ??= []).push(item.sig)
  }
  return { items, actual, unexplained, session, report, sheet, exported, losses }
}

export { SHARDS, exportFiles, readExport }

/** Assigned by every shard the same way #806's all-exports shards are. */
export function filesForShard(index) { return shardFiles(index) }

const normalized = (map) => Object.fromEntries(Object.keys(map).sort().map((reason) => [reason, [...new Set(map[reason])].sort()]))

/** One shard of the check, for the test files. */
export function runShard(index) {
  test(`every export's file and sheet agree (shard ${index + 1}/${SHARDS})`, async () => {
    const failures = []
    for (const file of filesForShard(index)) {
      const run = await checkFile(file)
      if (run.unexplained.length) {
        failures.push(`${file}: ${run.unexplained.length} unexplained difference(s)\n${run.unexplained.slice(0, 12).map((item) => `  ${item.sig}`).join('\n')}`)
        continue
      }
      for (const reason of Object.keys(run.actual)) {
        if (!DIFFERENCES.reasons?.[reason] && !IMPORT_REASONS[reason] && !REASONS[reason]) failures.push(`${file}: reason ${reason} needs a citation`)
      }
      const got = normalized(run.actual)
      const want = normalized((DIFFERENCES.exports || {})[file] || {})
      if (json(got) !== json(want)) {
        const extra = []
        const stale = []
        for (const reason of new Set([...Object.keys(got), ...Object.keys(want)])) {
          const a = got[reason] || []
          const b = want[reason] || []
          for (const sig of a) if (!b.includes(sig)) extra.push(`${reason}: ${sig}`)
          for (const sig of b) if (!a.includes(sig)) stale.push(`${reason}: ${sig}`)
        }
        failures.push(`${file}: differences changed\nNew:\n${extra.slice(0, 20).map((x) => `  ${x}`).join('\n') || '  (none)'}\nStale:\n${stale.slice(0, 20).map((x) => `  ${x}`).join('\n') || '  (none)'}`)
      }
    }
    assertNoFailures(failures)
  })
}

function assertNoFailures(failures) {
  if (failures.length) throw new Error(failures.join('\n\n'))
}

// The reasons this check adds to #806's import reasons.
const REASONS = {
  'eidolon-innate': {
    citation: 'Pathfinder Impossible Magic, Summoner Evolution Feats (innate spells): the eidolon\'s spells are read onto its card, not as a caster of the character, and written back as Pathbuilder\'s Eidolon caster without what no feat has room for (#1048).',
  },
  'sheet-abp-679': {
    citation: 'Issue #679 (open 2026-12-26): Pathfinder GM Core, Automatic Bonus Progression (p. 83) makes a potency bonus to saves, Perception and skills; the sheet function drops "Potency Bonus" from build.mods, so its numbers are lower. Remove this reason and its entries when #679 is fixed.',
  },
  'sheet-focus-688': {
    citation: 'Issue #688 (open 2026-12-26): Pathfinder Player Core, Focus Spells: each focus spell uses the attack and DC of the tradition that grants it; the sheet function uses one entry for the whole focus block. Remove this reason and its entries when #688 is fixed.',
  },
  'sheet-kept-content': {
    citation: 'Spec #714 content boundary and #800/#801: Pathbuilder content the rules bundle does not model is kept by name (Unsupported); the sheet function reads the name and shows a number the engine does not compute.',
  },
  'sheet-exported-number': {
    citation: 'Spec #714 export section (#677): the file carries the rules numbers for what Pathbuilder has a field for; the sheet function recomputes them. A listed import difference (#806) explains the difference.',
  },
  'pathbuilder-name': {
    citation: 'Spec #677 owner ruling and #714 export section: `name` is the real item name, and the export uses the rules entry name where Pathbuilder wrote a shorthand, a placeholder or a variant label.',
  },
  'granted-feat': {
    citation: 'Pathfinder Player Core, Feats and class features: a class, ancestry or feature grants a feat without a feat slot; the editor shows it as an awarded feat, so the export writes it where Pathbuilder left it out.',
  },
  'exported-granted-spell': {
    citation: 'Spec #714 export section (faults fixed): granted, vessel and focus spells are written under their real tradition, and the whole spellbook is included; Pathbuilder exports omit some of them.',
  },
  'spell-placement': {
    citation: 'Spec #714 export section and #800: the import restores the level plan and reports where it guessed (a spell learned at a level, prepared from an empty book); the export writes the source\u2019s book and preparation separately.',
  },
  'focus-source': {
    citation: 'Spec #714 export section (faults fixed): focus spells are written under their real tradition, and an imported block names the tradition the rules leave open (a summoner\u2019s eidolon).',
  },
  'feat-choice': {
    citation: 'Pathfinder Player Core, Feats and backgrounds: a feat or background option is the player\u2019s choice; Pathbuilder leaves the option blank or writes its own label, and the editor writes the chosen one (Spec #677).',
  },
  'feat-count': {
    citation: 'Pathfinder Player Core, Feats: a feat is taken once unless it says it can be taken more than once; Pathbuilder lists the same awarded feat on more than one row, and the editor lists the grants once.',
  },
  'familiar-options': {
    citation: 'Spec #714 export section (Simplified: familiar options) and #801: a familiar ability\u2019s option (a movement type, a skill) is not a field of its own in Pathbuilder\u2019s list; the editor writes the ability.',
  },
  'familiar-granted': {
    citation: 'Pathfinder Player Core, Familiars: a familiar\u2019s feat or master grants abilities without a pick; the editor lists them, so the export writes them where Pathbuilder\u2019s file left them out.',
  },
  'construct-option': {
    citation: 'Spec #714 export section and #801: a construct modification\u2019s chosen damage type is part of its name in the editor; Pathbuilder has no separate field, so the export writes the modification.',
  },
  'gear-classification': {
    citation: 'Spec #714 export section (#677) and Pathfinder Player Core, Armor: the editor writes armor in `armor[]` and other gear in `equipment[]`; Pathbuilder files unarmored clothing such as Explorer\u2019s Clothing under equipment.',
  },
  'unarmed-attack': {
    citation: 'Spec #714 export section (#802) and Pathfinder Player Core, Unarmed Attacks: the editor writes every Strike the rules give, natural and unarmed attacks included; Pathbuilder leaves some out of `weapons[]` or files them as gear.',
  },
  'ritual-kept': {
    citation: 'Spec #714 content boundary: rituals have no place in the character model, so the import keeps Pathbuilder\u2019s list and the export repeats it.',
  },
  'pathbuilder-name-placeholder': {
    citation: 'Pathbuilder placeholders ("Raised by Belief [PlaceHolder]", "None selected") are not content; the export writes the real entry name and list (Spec #677).',
  },
}
