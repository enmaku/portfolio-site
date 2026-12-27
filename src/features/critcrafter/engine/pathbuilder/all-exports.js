// Every committed Pathbuilder export and what importing it differs on (#806). Shared by the all-exports tests and the
// script that writes accepted-differences.json.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readPathbuilder } from './read.js'
import { View } from '../view.js'
import { pathbuilderNumbers, whyDiffers } from './numbers.js'

export const FIXTURES = fileURLToPath(new URL('../../../../../docs/critcrafter/fixtures/', import.meta.url))

/** Every export under the fixtures: Pathmuncher's (handpicked, generated and edge) and the table characters. */
export function exportFiles(root = FIXTURES) {
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const at = path.join(dir, name)
    if (statSync(at).isDirectory()) return walk(at)
    if (!name.endsWith('.json') || name.endsWith('.answers.json') || name === 'source.json') return []
    return [path.relative(root, at).split(path.sep).join('/')]
  })
  return walk(root).filter((p) => p.startsWith('pathmuncher/') || p.startsWith('pathbuilder-exports/')).sort()
}

export const readExport = (file, root = FIXTURES) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))

/** The differences an import reports or shows against Pathbuilder's own numbers, each with a signature to list. */
export function differencesOf(json, book) {
  const build = json?.build || json
  const { character, report } = readPathbuilder(json, book)
  const view = new View(character, book)
  const stats = view.sheet.stats
  const numbers = pathbuilderNumbers(build, { pwl: Boolean(character.variants.proficiencyWithoutLevel) })
  const items = []
  const add = (kind, sig, more = {}) => items.push({ ...more, kind, sig })
  for (const l of report.left) add('left', `left ${l.name}${l.slot ? `@${l.slot}` : ''}`, { name: l.name, slot: l.slot, why: l.why })
  for (const u of report.unplaced) add('unplaced', `unplaced ${u.name}@${u.level}:${u.type}`, { name: u.name, level: u.level, type: u.type })
  for (const s of report.short) add('short', `short ${s.skill}:${s.ranks}`, { skill: s.skill, ranks: s.ranks })
  for (const d of report.differs) add('differs', `differs ${d.skill}:${d.rules}/${d.pathbuilder}`, { skill: d.skill, ...d })
  for (const u of report.unsupported) add('unsupported', `unsupported ${u.name}@${u.level}`, { name: u.name, level: u.level })
  for (const g of report.gearKept) add('gear', `gear ${g.name}`, { name: g.name })
  for (const k of report.petKept) add('pet', `pet ${k.pet}:${k.name}`, { pet: k.pet, name: k.name })
  for (const x of report.spells.differs) {
    const slots = Object.keys(x.slots || {}).sort((a, b) => Number(a) - Number(b)).map((r) => `${r}:${x.slots[r].rules}/${x.slots[r].pb}`).join(',')
    const cantrips = x.cantrips ? ` cantrips:${x.cantrips.rules}/${x.cantrips.pb}` : ''
    add('spelldiff', `spelldiff ${x.key} slots:${slots}${cantrips}`, { key: x.key, slots: x.slots, cantrips: x.cantrips, mods: x.mods })
  }
  for (const k of report.spells.kept) add('spellkept', `spellkept ${k.kind} ${k.name}${k.from ? ` from ${k.from}` : ''}${k.level !== undefined ? ` level ${k.level}` : ''}`, { ...k, sourceKind: k.kind })
  for (const [key, fact] of Object.entries(numbers)) {
    const e = stats[key]
    if (!e) { add('num', `num ${key} null/${fact.value}`, { key, ours: null, pb: fact.value, why: 'no engine stat', fact }); continue }
    const ours = e.value - (e.condDelta || 0)
    if (ours === fact.value) continue
    const why = whyDiffers(fact, { rank: e.rank === undefined ? undefined : e.rank * 2, modifier: fact.attribute ? view.sheet.attributes[fact.attribute].modifier : undefined })
    add('num', `num ${key} ${ours}/${fact.value}`, { key, ours, pb: fact.value, why, fact, rank: e.rank === undefined ? undefined : e.rank * 2 })
  }
  return { build, report, items }
}
