#!/usr/bin/env node
/**
 * scan-bundle.mjs — research pass for wayfinder ticket #812 (repo enmaku/portfolio-site).
 *
 * Reads the committed CritCrafter rules bundle (public/critcrafter/rules/) and lists every entry
 * whose rules open a further UI choice or a grant, with the choice/grant shape, the engine rule
 * element that handles it, and the editor surface it reaches.
 *
 * Run from the worktree root:
 *   node docs/research/ui-sweep-code-paths/scan-bundle.mjs
 *
 * Writes docs/research/ui-sweep-code-paths/bundle-scan.json. The engine's own logic is re-read,
 * not restated: the modelled rule-element keys come from
 * src/features/critcrafter/engine/rules/elements/index.js (+ numeric.js), which of them have a
 * walk handler from their own files, and the named choice lists from the CONFIG literal in
 * choiceSet.js. The choice/grant reading follows choiceSet.js (`flagOf`, `granted`, `listable`) and
 * grantItem.js (`DEPTH`).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const OUT = path.join(HERE, 'bundle-scan.json')

const MANIFEST = 'public/critcrafter/rules/manifest.json'
const ELEMENTS_DIR = 'src/features/critcrafter/engine/rules/elements'
const ELEMENTS = `${ELEMENTS_DIR}/index.js`
const NUMERIC = `${ELEMENTS_DIR}/numeric.js`
const CHOICE_SET = `${ELEMENTS_DIR}/choiceSet.js`
const GRANT_ITEM = `${ELEMENTS_DIR}/grantItem.js`
const STEP_DIALOG = 'src/features/critcrafter/editor/plan/StepDialog.vue'
const SLOT_KINDS = 'src/features/critcrafter/editor/store/slots.js'

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const readJson = (rel) => JSON.parse(read(rel))

/** The `Key: ident` pairs a `const NAME = { ... }` literal gives, its own level only. */
function literalPairs(text, startPattern) {
  const at = text.search(startPattern)
  if (at < 0) throw new Error(`scan-bundle: no ${startPattern} in the engine source`)
  const open = text.indexOf('{', at)
  const out = []
  let depth = 0
  for (let i = open + 1; i < text.length; i++) {
    const c = text[i]
    if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      if (c === '}' && depth === 0) break
      depth--
    } else if (depth === 0 && /[A-Za-z_$]/.test(c) && (i === open + 1 || /[{\s,]/.test(text[i - 1]))) {
      const m = /^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)?/.exec(text.slice(i))
      if (m && !out.some(([k]) => k === m[1])) out.push([m[1], m[2] || null])
    }
  }
  return out
}

// ---- what the engine models ----------------------------------------------------------------

const numericPairs = literalPairs(read(NUMERIC), /export const NUMERIC\s*=/)
const handlerPairs = literalPairs(read(ELEMENTS), /const HANDLERS\s*=/)
const MODELLED = new Set([...numericPairs, ...handlerPairs].map(([k]) => k))
/** The module behind each key: its ident's `import ... from './file.js'` in index.js or numeric.js. */
function moduleOf(key) {
  const ident = [...handlerPairs, ...numericPairs].find(([k]) => k === key)?.[1]
  if (!ident) return null
  const file = new RegExp(`import\\s+${ident}\\s+from\\s+'\\./([\\w.]+)'`).exec(read(ELEMENTS) + read(NUMERIC))?.[1]
  return file ? `${ELEMENTS_DIR}/${file}` : null
}
/** The elements with a walk handler (index.js `const WALK = pick('walk')`): the ones that open choices or grants. */
const WALKERS = new Set([...MODELLED].filter((key) => {
  const file = moduleOf(key)
  return file && /^\s{2}walk\(/m.test(read(file))
}))
/** The choice lists choiceSet.js names instead of listing (`CONFIG` keys). */
const CONFIG_KEYS = new Set(literalPairs(read(CHOICE_SET), /const CONFIG\s*=/).map(([k]) => k))
/** grantItem.js DEPTH: how many grants of grants the engine follows. */
const DEPTH = Number(/const DEPTH = (\d+)/.exec(read(GRANT_ITEM))?.[1] ?? 8)

// ---- the engine's own reading of a choice (choiceSet.js) ----------------------------------

const camel = (s) => {
  const w = s.split(/[^A-Za-z0-9]+/).filter(Boolean)
  return w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x[0].toLowerCase() + x.slice(1))).join('')
}
const atoms = (p) => (typeof p === 'string' ? [p] : Array.isArray(p) ? p.flatMap(atoms) : p && typeof p === 'object' ? Object.entries(p).flatMap(([k, v]) => (k === 'nor' || k === 'not' ? [] : atoms(v))) : [])
const mentions = (value, flag) => typeof value === 'string' && value.includes(`rulesSelections.${flag}}`)

/** choiceSet.js `granted()`: what a choice that grants its answer holds — a feat, or a pick of some category. */
function grantedKind(rule) {
  const c = rule.choices
  const said = atoms(c?.filter || [])
  if (typeof c === 'string' || Array.isArray(c) || said.some((s) => s.startsWith('item:tag:') || s === 'item:type:feature')) return { kind: 'pick', category: 'feature' }
  if (c?.itemType && c.itemType !== 'feat') return { kind: 'pick', category: c.itemType }
  const category = said.find((s) => s.startsWith('item:category:'))?.split(':')[2] || (said.includes('item:trait:general') ? 'general' : said.includes('item:trait:skill') ? 'skill' : said.includes('item:trait:archetype') ? 'archetype' : null)
  return { kind: 'feat', category }
}

/** rulebook.js `TYPES` (+ `GEAR`): the item types a filter's pool can come from. */
const FILTER_TYPES = new Set(['feat', 'heritage', 'ancestry', 'action', 'spell', 'background', 'deity', 'weapon', 'armor', 'shield', 'equipment'])
/** choiceSet.js `listable()` with no build: which shapes the engine can list, which need the character, which it can't list. */
function listable(rule) {
  const c = rule.choices
  if (typeof c === 'string') return CONFIG_KEYS.has(c) ? 'yes' : 'runtime'
  if (Array.isArray(c)) return 'yes'
  if (c?.ownedItems) return 'runtime'
  if (c?.config) return CONFIG_KEYS.has(c.config) ? 'yes' : 'no'
  if (c?.filter) return !c.itemType || FILTER_TYPES.has(c.itemType) ? 'yes' : 'no'
  return 'no'
}

function choiceShape(rule) {
  const c = rule.choices
  if (typeof c === 'string') return { shape: CONFIG_KEYS.has(c) ? `config:${c}` : 'data-path', config: CONFIG_KEYS.has(c) ? c : null, path: CONFIG_KEYS.has(c) ? null : c }
  if (Array.isArray(c)) return { shape: 'listed', optionCount: c.length }
  if (c?.ownedItems) return { shape: 'owned-items', itemType: (c.ownedItems.types || []).join('|') || null }
  if (c?.config) return { shape: `config:${c.config}`, config: c.config }
  if (c?.filter) return { shape: 'filter', itemType: c.itemType || null, pool: atoms(c.filter).filter((s) => /^item:(trait|category|type|ancestry):/.test(s)).slice(0, 12) }
  return { shape: 'unknown' }
}

/** choiceSet.js `flagOf()`: the flag a choice is kept under, a second choice of the entry going by its own name or a number. */
function flagsOf(entry) {
  const rules = (entry.system.rules || []).filter((r) => r.key === 'ChoiceSet')
  const out = new Map()
  const taken = []
  for (const r of rules) {
    const own = camel(r.flag || r.slug || entry.id.split(':')[1])
    let name = !taken.includes(own) ? own : camel(r.rollOption || own)
    for (let n = 2; taken.includes(name); n++) name = own + n
    taken.push(name)
    out.set(r, name)
  }
  return out
}

// ---- surfaces (editor/plan/StepDialog.vue panelType; editor/store/slots.js KIND) -----------

/** The panel StepDialog opens for the slot kind a rule's walk adds (choiceSet.js, build/sources). */
const PANEL = {
  feat: 'FeatPicker (editor/plan/FeatPicker.vue)',
  pick: 'FeatPicker (editor/plan/FeatPicker.vue)',
  choice: 'SubChoice in ChoicePanel (editor/plan/SubChoice.vue; editor/store/slots.js shows kind "choice" as "sub")',
  skill: 'SkillList in PickerModal (editor/plan/SkillList.vue)',
  skills: 'SkillList in PickerModal (editor/plan/SkillList.vue)',
  languages: 'LangPicker in PickerModal (editor/plan/LangPicker.vue)',
  spells: 'SpellLearn in ChoicePanel (editor/plan/SpellLearn.vue)',
  runes: 'RuneLearn in ChoicePanel (editor/plan/RuneLearn.vue)',
  details: 'DetailsForm in ChoicePanel (editor/plan/DetailsForm.vue)',
  boosts: 'BoostGroups in PickerModal (editor/plan/BoostGroups.vue)',
}

// ---- scan ----------------------------------------------------------------------------------

const manifest = readJson(MANIFEST)
const SKIP = {
  alias: 'id/name redirects for Pathbuilder import (from → to), no rules of their own',
  table: 'roll tables, not entries: scanned separately under "tables" for the slots they grant',
}

const entries = []
const files = []
for (const f of manifest.files) {
  if (SKIP[f.category]) {
    files.push({ path: f.path, category: f.category, license: f.license, entries: f.entries, scanned: false, why: SKIP[f.category] })
    continue
  }
  const data = readJson(`public/critcrafter/rules/${f.path}`)
  files.push({ path: f.path, category: f.category, license: f.license, entries: f.entries, scanned: true })
  for (const e of data.entries) entries.push(e)
}

const byId = new Map(entries.map((e) => [e.id, e]))

/** The hand-written coverage classification (scripts/critcrafter-hand-authored/coverage; spec #714). An id neither
 * classified by hand nor pending is one the engine models automatically: checkCoverage requires every entry to be in one
 * of the three (scripts/critcrafter-coverage-lib.mjs). */
const COVERAGE = 'scripts/critcrafter-hand-authored/coverage'
const byHand = new Map()
for (const file of fs.readdirSync(path.join(ROOT, COVERAGE, 'classified')).filter((f) => f.endsWith('.json'))) {
  for (const group of readJson(`${COVERAGE}/classified/${file}`)) for (const id of group.ids) byHand.set(id, { as: group.as, file, reason: group.reason })
}
const pending = new Map()
for (const file of fs.readdirSync(path.join(ROOT, COVERAGE, 'pending')).filter((f) => f.endsWith('.txt'))) {
  for (const id of read(`${COVERAGE}/pending/${file}`).split('\n').map((x) => x.trim()).filter(Boolean)) pending.set(id, file.replace(/\.txt$/, ''))
}
const coverageOf = (id) => byHand.get(id) || (pending.has(id) ? { as: 'pending', file: `pending/${pending.get(id)}.txt` } : { as: 'modelled (automatic)', file: 'coverage' })

/** The entry a GrantItem names: a plain id, or (a `{...}` template) the answer to a choice. */
function grantTarget(uuid) {
  if (typeof uuid !== 'string') return { dynamic: false, target: null, missing: true }
  if (/\{[^}]+\}/.test(uuid)) return { dynamic: true, target: null, template: uuid }
  return { dynamic: false, target: byId.has(uuid) ? uuid : null, missing: !byId.has(uuid) }
}

/** Everything an entry grants up to DEPTH hops (grantItem.js), and whether any of it holds a choice. */
function grantTree(entry, seen = new Set(), depth = 0) {
  if (depth >= DEPTH) return { depth, cut: true, targets: [], choices: [] }
  const targets = []
  const choices = []
  for (const r of (entry.system.rules || []).filter((x) => x.key === 'GrantItem')) {
    const g = grantTarget(r.uuid)
    if (!g.target || seen.has(g.target)) continue
    seen.add(g.target)
    const target = byId.get(g.target)
    targets.push(g.target)
    for (const flag of flagsOf(target).values()) choices.push(`${g.target}#${flag}`)
    const deeper = grantTree(target, seen, depth + 1)
    targets.push(...deeper.targets)
    choices.push(...deeper.choices)
  }
  return { depth, targets, choices }
}

/** overlap.js `literalSkills` + `SAYS_SO`: an entry whose text says it trains a skill already had gets a "trained instead" step. */
const SAYS_SO = /already (be )?trained|would (automatically )?become trained/i
const namedSkill = (rule) => (rule.key === 'ActiveEffectLike' && (rule.path || '').match(/^system\.skills\.([^.{]+)\.rank$/)?.[1]) || null
function literalSkills(entry) {
  const { rules = [], trainedSkills } = entry.system
  return [
    ...(trainedSkills?.value || []),
    ...(trainedSkills?.lore || []),
    ...rules.filter((r) => r.value === 1 && !r.predicate).map(namedSkill).filter(Boolean),
    ...rules.filter((r) => r.key === 'GrantItem').map((r) => r.preselectChoices?.lore).filter((l) => typeof l === 'string' && l.startsWith('lore:')),
  ]
}

/** What an ancestry, background or class hands out with itself (build/handOut.js; build/sources/origin.js `features`). */
function dataGrants(entry) {
  return Object.values(entry.system.items || {}).map((it) => ({ uuid: it.uuid, name: it.name, level: it.level ?? null, present: byId.has(it.uuid) }))
}

/** Every flag a ChoiceSet of some entry defines, and which entries define it (`flagOf`). */
const FLAG_OWNERS = new Map()
for (const e of entries) for (const flag of flagsOf(e).values()) {
  if (!FLAG_OWNERS.has(flag)) FLAG_OWNERS.set(flag, new Set())
  FLAG_OWNERS.get(flag).add(e.id)
}
const referencedFlags = (rules) => [...new Set([...JSON.stringify(rules).matchAll(/rulesSelections\.([A-Za-z0-9_]+)/g)].map((m) => m[1]))]

const scan = []
for (const entry of entries) {
  const rules = entry.system.rules || []
  const kinds = [...new Set(rules.map((r) => r.key))]
  const unmodelled = kinds.filter((k) => !MODELLED.has(k))
  const flags = flagsOf(entry)
  const choices = []
  const grants = []
  const patterns = new Set()
  const surfaces = new Set()

  for (const rule of flags.keys()) {
    const flag = flags.get(rule)
    const isGrant = rules.some((r) => r.key === 'GrantItem' && mentions(r.uuid, flag))
    const what = grantedKind(rule)
    const rec = {
      flag, prompt: rule.prompt || null, ...choiceShape(rule),
      predicate: rule.predicate ?? null,
      optionsGatedByChoice: JSON.stringify(rule.choices ?? null).includes('rulesSelections'),
      rollOption: rule.rollOption || null,
      actorFlag: !!rule.actorFlag,
      allowCustom: !!rule.allowCustom,
      listable: listable(rule),
      isGrantSlot: isGrant,
      slotKind: isGrant ? what.kind : 'choice',
      grantedCategory: isGrant ? what.category : null,
    }
    rec.surface = PANEL[rec.slotKind] || PANEL.choice
    patterns.add(isGrant ? 'grant-slot' : 'choice')
    surfaces.add(rec.surface)
    choices.push(rec)
  }

  for (const rule of rules.filter((r) => r.key === 'GrantItem')) {
    const g = grantTarget(rule.uuid)
    const target = g.target ? byId.get(g.target) : null
    const rec = {
      uuid: typeof rule.uuid === 'string' ? rule.uuid : null,
      dynamic: g.dynamic,
      template: g.template || null,
      target: g.target || null,
      targetName: target?.name || null,
      targetCategory: target?.category || null,
      missing: !!g.missing,
      predicate: rule.predicate ?? null,
      predicateGated: !!rule.predicate,
      mentionsLevel: JSON.stringify(rule.predicate ?? null).includes('self:level'),
      allowDuplicate: rule.allowDuplicate ?? null,
      preselect: rule.preselectChoices || null,
    }
    if (target) {
      const targetFlags = [...flagsOf(target).values()]
      rec.targetChoices = targetFlags
      const deeper = grantTree(target)
      rec.targetGrants = deeper.targets
      rec.deeperDepth = deeper.depth
      if (targetFlags.length) {
        patterns.add('nested-choice')
        rec.opens = targetFlags.map((f) => `a choice under the granted ${target.id}#${f}`)
      } else if (deeper.targets.length) patterns.add('grant-chain')
    }
    patterns.add(g.dynamic ? 'grant-dynamic' : 'grant')
    grants.push(rec)
  }

  for (const rule of rules.filter((r) => r.key === 'SkillIncrease')) {
    patterns.add('skill-increase')
    surfaces.add(PANEL.skill)
  }

  const languageSlots = entry.system.subfeatures?.languages?.slots || 0
  if (languageSlots) {
    patterns.add('language-step')
    surfaces.add(PANEL.languages)
  }

  const trainedSkills = literalSkills(entry)
  const trainedInstead = !!trainedSkills.length && SAYS_SO.test(entry.description || '')
  if (trainedInstead) {
    patterns.add('trained-instead')
    surfaces.add(PANEL.skills)
  }

  // Foundry's RollOption can carry a choice of its own: `suboptions` as a config to pick from, or a fixed list.
  // The engine skips those (rollOption.js: `if (rule.toggleable || rule.suboptions?.length) return`).
  const rollOptionSubchoices = rollOptionSubchoicesOf(entry)
  const handed = dataGrants(entry)
  if (handed.length) {
    patterns.add('data-grant')
    for (const it of handed) if (it.present && flagsOf(byId.get(it.uuid)).size) patterns.add('nested-choice')
  }

  const choiceGatedRules = rules.filter((r) => r.key !== 'ChoiceSet' && JSON.stringify(r).includes('rulesSelections'))
  const flagsUsed = referencedFlags(choiceGatedRules)
  const ownFlags = new Set(flags.values())
  const foreign = flagsUsed.filter((f) => !ownFlags.has(f) && FLAG_OWNERS.has(f))
  const unwritten = flagsUsed.filter((f) => !ownFlags.has(f) && !FLAG_OWNERS.has(f))
  if (choiceGatedRules.length && !choices.length) patterns.add(foreign.length ? 'gated-by-another-entrys-choice' : 'unwritten-choice-flag')
  else if (choiceGatedRules.length) patterns.add('choice-gated-follow-ups')
  else if (unwritten.length) patterns.add('unwritten-choice-flag')

  if (!patterns.size) continue
  scan.push({
    id: entry.id,
    name: entry.name,
    category: entry.category,
    license: entry.license,
    remaster: entry.remaster,
    title: entry.title,
    level: entry.system.level?.value ?? entry.system.level ?? null,
    ruleKinds: kinds,
    unmodelledKinds: unmodelled,
    coverage: coverageOf(entry.id),
    walkerKinds: kinds.filter((k) => WALKERS.has(k)),
    patterns: [...patterns].sort(),
    surfaces: [...surfaces],
    choices,
    grants,
    dataGrants: handed,
    rollOptionSubchoices,
    skillIncreaseRules: rules.filter((r) => r.key === 'SkillIncrease').length,
    languageSlots,
    trainedInstead: trainedInstead ? trainedSkills : null,
    choiceGatedRules: choiceGatedRules.map((r) => r.key),
    choiceFlagsUsed: flagsUsed,
    choiceFlagsFromElsewhere: foreign,
    choiceFlagsNeverSet: unwritten,
    classFeatureItems: entry.system.items ? Object.keys(entry.system.items).length : 0,
  })
}

/** Foundry's RollOption can carry a choice of its own: `suboptions` as a config to pick from, or a fixed list. The engine
 * skips those (rollOption.js: `if (rule.toggleable || rule.suboptions?.length) return`), so they never open a step. */
function rollOptionSubchoicesOf(entry) {
  return (entry.system.rules || []).filter((r) => r.key === 'RollOption' && r.suboptions && (Array.isArray(r.suboptions) || r.suboptions.config || r.suboptions.options))
    .map((r) => ({ option: typeof r.option === 'string' ? r.option : null, shape: Array.isArray(r.suboptions) ? 'fixed' : `config:${r.suboptions.config || 'custom'}`, optionCount: Array.isArray(r.suboptions) ? r.suboptions.length : (r.suboptions.options || []).length || null }))
}
const listed = new Set(scan.map((s) => s.id))
const skippedChoiceEntries = entries.filter((e) => !listed.has(e.id) && rollOptionSubchoicesOf(e).length > 0).map((e) => ({
  id: e.id, name: e.name, category: e.category, license: e.license, title: e.title,
  subchoices: rollOptionSubchoicesOf(e), coverage: coverageOf(e.id),
}))

// ---- what a grant reaches, and whether anything is reachable at all --------------------------

const chosen = new Set(scan.map((s) => s.id))
const inbound = new Map()
for (const s of scan) {
  for (const g of s.grants) {
    if (!g.target) continue
    if (!inbound.has(g.target)) inbound.set(g.target, new Set())
    inbound.get(g.target).add(s.id)
  }
}
const grantTargets = [...inbound].map(([id, from]) => {
  const entry = byId.get(id)
  return { id, name: entry?.name || null, category: entry?.category || null, license: entry?.license || null, grantedBy: [...from].sort(), hasOwnScan: chosen.has(id) }
})

/** Categories the player picks directly (build/sources/origin.js slots, every feat slot, gear, familiar abilities). */
const ROOTS = new Set(['ancestry', 'heritage', 'background', 'class', 'feat', 'spell', 'equipment', 'familiarAbility'])
/** rulebook.js `TYPES`: what an item type in a choice filter stands for, as bundle categories. */
const TYPES = {
  feat: ['feat', 'classFeature', 'ancestryFeature'], heritage: ['heritage'], ancestry: ['ancestry'], action: ['action'],
  spell: ['spell'], background: ['background'], deity: [],
}
const reachable = new Set(entries.filter((e) => ROOTS.has(e.category)).map((e) => e.id))
for (let changed = true; changed;) {
  changed = false
  const add = (id) => { if (byId.has(id) && !reachable.has(id)) { reachable.add(id); changed = true } }
  for (const id of [...reachable]) {
    const entry = byId.get(id)
    for (const it of dataGrants(entry)) add(it.uuid)
    for (const r of (entry.system.rules || []).filter((x) => x.key === 'GrantItem')) {
      const g = grantTarget(r.uuid)
      if (g.target) { add(g.target); continue }
      if (!g.dynamic) continue
      // A grant whose id is a choice's answer: any entry the choice's item type can list may be reached.
      for (const cr of (entry.system.rules || []).filter((x) => x.key === 'ChoiceSet')) {
        for (const cat of TYPES[cr.choices?.itemType] || []) for (const e of entries) if (e.category === cat) add(e.id)
      }
    }
  }
}
const unreachable = entries.filter((e) => !reachable.has(e.id))
const unreachableByCategory = {}
for (const e of unreachable) (unreachableByCategory[e.category] ??= []).push(e.id)

// ---- tables (roll tables, scanned separately) ----------------------------------------------

const TABLE_USE = [
  [/^table:feat-slots-/, 'feat slot: what the entry in `from` gives, a FeatPicker step limited by trait and level'],
  [/^table:spellcasting-/, 'spell slots: SpellLearn steps for a class or archetype caster'],
  [/^table:apparitions/, 'apparition picks: attunement and primary apparition (build/sources/attunement.js)'],
  [/^table:tactics-/, 'prepared tactic picks (build/sources/tactics.js)'],
  [/^table:deities/, 'deity entries: rows become "deity" entries at runtime (engine/deities.js), the pool of the cleric/champion Deity choice'],
  [/^table:runesmith-runes/, 'rune entries: the runes a runesmith knows (engine/runesmith.js)'],
  [/^table:runic-repertoire/, 'rune repertoire: which runes an entry adds (engine/runesmith.js)'],
  [/^table:light-mortar/, 'light mortar modification picks (build/sources/lightMortar.js)'],
  [/^table:thralls-necromancer/, 'thrall statistics in play, no editor step (engine/thralls.js)'],
  [/^table:key-attributes-/, 'key attribute a choice adds (build/boostGroups.js), no step of its own'],
  [/^table:formulas-/, 'how many formulas a class and its feats give (engine/numbers/formulas.js), no step of its own'],
  [/^table:take-levels-/, 'levels at which a repeatable feat may be taken again (rulebook.takeLevels), no step of its own'],
  [/^table:prerequisites-/, 'hand-written prerequisite predicates (rulebook.prerequisites), judged on a pick, no step of its own'],
  [/^table:critical-specializations/, 'critical specialization text per weapon group, read on a Strike'],
]
const SLOT_TABLE = (id) => /^table:(feat-slots-|spellcasting-|apparitions|tactics-|light-mortar)/.test(id)

const tables = []
for (const f of manifest.files.filter((x) => x.category === 'table')) {
  for (const t of readJson(`public/critcrafter/rules/${f.path}`).entries) {
    const use = TABLE_USE.find(([re]) => re.test(t.id))?.[1] || 'not read by the engine build'
    const rows = t.rows || t.apparitions || []
    const rec = { id: t.id, name: t.name, license: t.license, rows: rows.length, opensStep: SLOT_TABLE(t.id), use }
    if (t.casting) rec.casting = { type: t.casting, class: t.class || null, key: t.key || null, picks: (t.picks || []).length }
    if (/^table:feat-slots-/.test(t.id)) {
      rec.from = [...new Set(rows.map((r) => r.from).filter(Boolean))].map((id) => ({ id, present: byId.has(id), daily: rows.some((r) => r.from === id && r.daily), maxLevel: rows.find((r) => r.from === id)?.maxLevel ?? null }))
    }
    if (/^table:tactics-|^table:apparitions/.test(t.id)) rec.from = [...new Set(rows.map((r) => r.from).filter(Boolean))].map((id) => ({ id, present: byId.has(id) }))
    if (t.id === 'table:deities') rec.from = rows.map((r) => ({ id: r.id, name: r.name }))
    tables.push(rec)
  }
}

// ---- counts --------------------------------------------------------------------------------

const count = (predicate) => scan.filter(predicate).length
const perCategory = {}
for (const e of entries) perCategory[e.category] ??= { total: 0, listed: 0, choiceSet: 0, choice: 0, grantSlot: 0, grant: 0, dataGrant: 0 }
for (const e of entries) perCategory[e.category].total++
for (const s of scan) {
  perCategory[s.category].listed++
  if (s.choices.length) perCategory[s.category].choiceSet++
  if (s.choices.some((c) => !c.isGrantSlot)) perCategory[s.category].choice++
  if (s.choices.some((c) => c.isGrantSlot)) perCategory[s.category].grantSlot++
  if (s.grants.length) perCategory[s.category].grant++
  if (s.dataGrants.length) perCategory[s.category].dataGrant++
}
const tally = (iter) => {
  const out = {}
  for (const x of iter) out[x] = (out[x] || 0) + 1
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]))
}
const ruleKindCounts = {}
for (const e of entries) for (const k of new Set((e.system.rules || []).map((r) => r.key))) ruleKindCounts[k] = (ruleKindCounts[k] || 0) + 1
const orderedKindCounts = Object.fromEntries(Object.entries(ruleKindCounts).sort((a, b) => b[1] - a[1]))
const allGrants = scan.flatMap((s) => s.grants)

const out = {
  generatedFor: 'wayfinder research ticket #812 (CritCrafter Desktop UI sweep: which entries open real code paths)',
  repo: 'enmaku/portfolio-site',
  generatedAt: new Date().toISOString(),
  bundle: { id: manifest.bundle, version: manifest.version, foundry: manifest.foundry },
  sources: {
    manifest: MANIFEST, ruleElements: ELEMENTS, numericElements: NUMERIC, choiceElement: CHOICE_SET, grantElement: GRANT_ITEM,
    uiPanels: STEP_DIALOG, slotKinds: SLOT_KINDS,
  },
  engine: {
    modelledKeys: [...MODELLED].sort(),
    keysWithWalk: [...WALKERS].sort(),
    namedChoiceLists: [...CONFIG_KEYS].sort(),
    keysPresentButUnmodelled: Object.keys(orderedKindCounts).filter((k) => !MODELLED.has(k)),
    grantDepth: DEPTH,
  },
  files,
  totals: {
    entriesInBundle: entries.length,
    entriesListed: scan.length,
    entriesOpeningSomething: count((s) => s.choices.length > 0 || s.grants.length > 0 || s.skillIncreaseRules > 0 || s.languageSlots > 0 || !!s.trainedInstead),
    entriesGatedByAnotherEntrysChoice: count((s) => s.patterns.includes('gated-by-another-entrys-choice')),
    entriesReadingAnUnsetChoiceFlag: count((s) => s.patterns.includes('unwritten-choice-flag')),
    entriesWithRollOptionSubchoice: entries.filter((e) => rollOptionSubchoicesOf(e).length > 0).length,
    entriesWhoseOnlyChoiceIsASkippedRollOption: skippedChoiceEntries.length,
    rollOptionSubchoicesWithConfig: entries.reduce((n, e) => n + rollOptionSubchoicesOf(e).filter((r) => r.shape.startsWith('config:')).length, 0),
    rollOptionSubchoicesFixed: entries.reduce((n, e) => n + rollOptionSubchoicesOf(e).filter((r) => r.shape === 'fixed').length, 0),
    entriesWithChoiceSet: count((s) => s.choices.length > 0),
    entriesWithGrantSlotChoice: count((s) => s.choices.some((c) => c.isGrantSlot)),
    entriesWithOnlyGrantSlotChoices: count((s) => s.choices.length > 0 && s.choices.every((c) => c.isGrantSlot)),
    choiceRules: scan.reduce((n, s) => n + s.choices.length, 0),
    entriesWithGrantItem: count((s) => s.grants.length > 0),
    grantRules: allGrants.length,
    grantsStatic: allGrants.filter((g) => !g.dynamic).length,
    grantsDynamic: allGrants.filter((g) => g.dynamic).length,
    grantsMissingTarget: allGrants.filter((g) => g.missing).length,
    grantsWithPredicate: allGrants.filter((g) => g.predicateGated).length,
    grantsMentioningLevel: allGrants.filter((g) => g.mentionsLevel).length,
    staticGrantsWithPredicate: allGrants.filter((g) => g.predicateGated && !g.dynamic).length,
    grantsWithPreselect: allGrants.filter((g) => g.preselect).length,
    grantRulesReachingAChoice: allGrants.filter((g) => g.targetChoices?.length).length,
    entriesWithNestedChoice: count((s) => s.patterns.includes('nested-choice')),
    entriesWithDataGrant: count((s) => s.dataGrants.length > 0),
    entriesWithSkillIncrease: count((s) => s.skillIncreaseRules > 0),
    entriesWithLanguageStep: count((s) => s.languageSlots > 0),
    entriesTrainedInstead: count((s) => !!s.trainedInstead),
    grantTargets: grantTargets.length,
    grantTargetsNotListed: grantTargets.filter((g) => !g.hasOwnScan).length,
    unreachableEntries: unreachable.length,
    tablesOpeningSteps: tables.filter((t) => t.opensStep).length,
    tablesOpeningByKind: {
      featSlots: tables.filter((t) => /^table:feat-slots-/.test(t.id)).length,
      spellcasting: tables.filter((t) => /^table:spellcasting-/.test(t.id)).length,
      other: tables.filter((t) => t.opensStep && !/^table:(feat-slots-|spellcasting-)/.test(t.id)).map((t) => t.id),
    },
    choicesListableYes: scan.reduce((n, s) => n + s.choices.filter((c) => c.listable === 'yes').length, 0),
    choicesListableRuntime: scan.reduce((n, s) => n + s.choices.filter((c) => c.listable === 'runtime').length, 0),
    choiceShapes: tally(scan.flatMap((s) => s.choices.map((c) => c.shape))),
    runtimeLikelyShapes: tally(scan.flatMap((s) => s.choices.filter((c) => c.listable === 'runtime').map((c) => c.shape))),
    choicesGatedByAnEarlierChoice: scan.reduce((n, s) => n + s.choices.filter((c) => c.optionsGatedByChoice).length, 0),
    choicesWithPredicate: scan.reduce((n, s) => n + s.choices.filter((c) => c.predicate).length, 0),
    choicesWithRollOption: scan.reduce((n, s) => n + s.choices.filter((c) => c.rollOption).length, 0),
    choicesAllowCustom: scan.reduce((n, s) => n + s.choices.filter((c) => c.allowCustom).length, 0),
    dataPathPools: tally(scan.flatMap((s) => s.choices.filter((c) => c.shape === 'data-path').map((c) => c.path))),
  },
  perCategory,
  perPattern: tally(scan.flatMap((s) => s.patterns)),
  perSurface: tally(scan.flatMap((s) => s.surfaces)),
  coverageCrossTab: Object.fromEntries(Object.entries(scan.reduce((acc, s) => {
    const k = s.coverage.as
    acc[k] ??= { listed: 0, inBundle: 0 }
    acc[k].listed++
    return acc
  }, {})).map(([k, v]) => [k, { ...v, inBundle: entries.filter((e) => coverageOf(e.id).as === k).length }])),
  ruleKindCounts: orderedKindCounts,
  unreachableByCategory: Object.fromEntries(Object.entries(unreachableByCategory).map(([k, v]) => [k, v.sort()])),
  entries: scan,
  engineSkippedChoices: skippedChoiceEntries,
  grantTargets,
  tables,
}
fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`)

const n = (x) => String(x).padStart(5)
console.log(`bundle ${manifest.bundle} v${manifest.version} (foundry ${manifest.foundry.sha.slice(0, 8)})`)
console.log(`entries in bundle ${n(entries.length)} · listed ${n(scan.length)} · grant targets ${n(grantTargets.length)} · unreachable ${n(unreachable.length)}`)
console.log(`ChoiceSet ${n(out.totals.entriesWithChoiceSet)} (grant slots ${out.totals.entriesWithGrantSlotChoice}, only grant slots ${out.totals.entriesWithOnlyGrantSlotChoices}) · GrantItem ${n(out.totals.entriesWithGrantItem)} rules ${allGrants.length} (static ${out.totals.grantsStatic}, dynamic ${out.totals.grantsDynamic}) · nested choice ${n(out.totals.entriesWithNestedChoice)}`)
console.log(`modelled keys ${MODELLED.size}, with walk: ${[...WALKERS].sort().join(', ')}`)
console.log(`unmodelled keys present: ${out.engine.keysPresentButUnmodelled.join(', ')}`)
console.log(`named choice lists: ${[...CONFIG_KEYS].sort().join(', ')}`)
console.log('\nper category: total / listed / ChoiceSet / choice (not a grant slot) / grant slot / GrantItem / data grant')
for (const [c, v] of Object.entries(perCategory)) console.log(`  ${c.padEnd(18)} ${n(v.total)} ${n(v.listed)} ${n(v.choiceSet)} ${n(v.choice)} ${n(v.grantSlot)} ${n(v.grant)} ${n(v.dataGrant)}`)
console.log('\nper pattern:')
for (const [p, v] of Object.entries(out.perPattern)) console.log(`  ${p.padEnd(34)} ${n(v)}`)
console.log('\nper surface:')
for (const [p, v] of Object.entries(out.perSurface)) console.log(`  ${n(v)}  ${p}`)
console.log(`\nwrote ${path.relative(ROOT, OUT)}`)
