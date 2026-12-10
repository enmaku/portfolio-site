#!/usr/bin/env node
/**
 * CritCrafter pet base-data extraction (docs/critcrafter/SPEC.md "Pet base tables and licence",
 * ADR 0032). Hand-run, never in CI. Re-running at the pinned commits reproduces the committed
 * tables byte for byte.
 *
 * Fetches (or reads from local checkouts) three pinned sources, builds the tables with
 * scripts/critcrafter-pets-extract-lib.mjs, and writes:
 *   functions/critcrafter/data/pets/*.json     tables, licence-review table, gap rows, cross-check snapshot
 *   docs/critcrafter/pets-licence-review.md    the review table, human-readable
 *   docs/critcrafter/LICENCE.md                Section 15 block refreshed from the distinct OGL titles
 *
 * Usage:
 *   node scripts/critcrafter-pets-extract.mjs            # fetch pinned sources into .tmp-critcrafter-pets/, write
 *   node scripts/critcrafter-pets-extract.mjs --check    # same, but fail if the committed files would change
 *   --module-dir <dir>     use a local checkout of TikaelSol/PF2e-Animal-Companions (HEAD must equal the pin)
 *   --foundry-dir <dir>    use a local foundryvtt/pf2e checkout (HEAD must equal the pin)
 *   --pf2etools-dir <dir>  use a local Pf2eTools checkout (HEAD must equal the pin)
 *
 * Updating a pin: change the SHA below, re-run, review the diff and the review table, commit.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildTables, refreshSection15 } from './critcrafter-pets-extract-lib.mjs'

export const PINS = {
  module: { repo: 'TikaelSol/PF2e-Animal-Companions', sha: 'd73c3f6ed507c582a454217c713b3466019f57d6' },
  foundry: { repo: 'foundryvtt/pf2e', sha: 'a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc' },
  pf2eTools: { repo: 'Pf2eTools/Pf2eTools', sha: '9fab2be36f4e8f036e868b67c055ebee68d2acc9' },
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CACHE = path.join(ROOT, '.tmp-critcrafter-pets')
const OUT_DIR = path.join(ROOT, 'functions/critcrafter/data/pets')
const REVIEW_MD = path.join(ROOT, 'docs/critcrafter/pets-licence-review.md')
const LICENCE_MD = path.join(ROOT, 'docs/critcrafter/LICENCE.md')

const OUT_FILES = {
  animalCompanions: 'animal-companions.json',
  eidolons: 'eidolons.json',
  legacyEidolons: 'legacy-eidolons.json',
  construct: 'construct.json',
  review: 'licence-review.json',
  gaps: 'gaps.json',
  crosscheck: 'crosscheck.json',
}

function parseArgs(argv) {
  const o = { check: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--check') o.check = true
    else if (a === '--module-dir') o.moduleDir = argv[++i]
    else if (a === '--foundry-dir') o.foundryDir = argv[++i]
    else if (a === '--pf2etools-dir') o.pf2eToolsDir = argv[++i]
    else throw new Error(`unknown argument ${a}`)
  }
  return o
}

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

function assertPinned(dir, pin) {
  const head = git(dir, 'rev-parse', 'HEAD')
  if (head !== pin.sha) throw new Error(`${dir} is at ${head}, expected ${pin.repo} ${pin.sha}`)
}

/** Shallow-fetch one commit into the cache (small repos only). */
function fetchRepo(pin) {
  const dir = path.join(CACHE, pin.repo.replace('/', '__'))
  if (!existsSync(path.join(dir, '.git'))) {
    mkdirSync(dir, { recursive: true })
    git(dir, 'init', '-q')
    git(dir, 'remote', 'add', 'origin', `https://github.com/${pin.repo}.git`)
  }
  try {
    assertPinned(dir, pin)
  } catch {
    git(dir, 'fetch', '-q', '--depth', '1', 'origin', pin.sha)
    git(dir, 'checkout', '-q', '--detach', pin.sha)
  }
  return dir
}

async function rawFile(pin, repoPath) {
  const url = `https://raw.githubusercontent.com/${pin.repo}/${pin.sha}/${repoPath}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  return res.text()
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const readDir = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ file: f, doc: readJson(path.join(dir, f)) }))

async function loadSources(opts) {
  const moduleDir = opts.moduleDir ?? fetchRepo(PINS.module)
  if (opts.moduleDir) assertPinned(moduleDir, PINS.module)
  const packs = path.join(moduleDir, 'packs')
  const features = readDir(path.join(packs, 'ac-features')).map((x) => x.doc)
  const constructDocs = readDir(path.join(packs, 'ac-construct-companions'))
  const eidolons = readDir(path.join(packs, 'ac-eidolons')).map((x) => x.doc)

  const construct = {
    ancestry: constructDocs.find((x) => x.doc.name === 'Prototype Construct').doc,
    feature: features.find((d) => d.name === 'Construct Companion'),
    strikes: ['Unarmed Strike 1', 'Unarmed Strike 2'].map((n) => constructDocs.find((x) => x.doc.name === n).doc),
  }

  const foundryEidolons = new Map()
  for (const e of eidolons) {
    const rel = `packs/pf2e/class-features/summoner/${e.name.toLowerCase().replace(/\s+/g, '-')}.json`
    const text = opts.foundryDir
      ? readFileSync(path.join(opts.foundryDir, rel), 'utf8')
      : await rawFile(PINS.foundry, rel)
    foundryEidolons.set(e.name, JSON.parse(text))
  }
  const constructRel = 'packs/pf2e/feats/class/inventor/level-1/prototype-companion.json'
  const constructText = opts.foundryDir
    ? readFileSync(path.join(opts.foundryDir, constructRel), 'utf8')
    : await rawFile(PINS.foundry, constructRel)
  if (opts.foundryDir) assertPinned(opts.foundryDir, PINS.foundry)

  const tools = async (rel) =>
    JSON.parse(opts.pf2eToolsDir ? readFileSync(path.join(opts.pf2eToolsDir, rel), 'utf8') : await rawFile(PINS.pf2eTools, rel))
  if (opts.pf2eToolsDir) assertPinned(opts.pf2eToolsDir, PINS.pf2eTools)

  return {
    pins: PINS,
    module: {
      ancestries: readDir(path.join(packs, 'ac-ancestries-and-class')).map((x) => x.doc),
      maneuvers: readDir(path.join(packs, 'ac-advanced-maneuvers')).map((x) => x.doc),
      eidolons,
      sharedEidolon: features.find(
        (d) => d.name === 'Eidolon' && (d.system.rules ?? []).some((r) => r.flag === 'eidolonKAS'),
      ),
      construct,
    },
    foundryEidolons,
    foundryConstructRef: { what: 'Prototype Companion feat', doc: JSON.parse(constructText) },
    pf2eTools: {
      companionsfamiliars: await tools('data/companionsfamiliars.json'),
      sources: await tools('data/sources.json'),
    },
  }
}

function reviewMarkdown(review, gaps) {
  const lines = [
    '# CritCrafter pet base tables: licence-tag review',
    '',
    'Generated by `scripts/critcrafter-pets-extract.mjs`; do not edit by hand. One row per animal, eidolon and construct row.',
    'Verdicts: `confirmed` (two independent sources agree), `single-source` (one source, consistent across the book),',
    "`corrected` (module tag replaced by Foundry's publication), `mismatch` (unresolved; the structure test fails on any).",
    '',
    '| Kind | Row | Book | Licence | Verdict | Note |',
    '| --- | --- | --- | --- | --- | --- |',
    ...review.map((r) => `| ${r.kind} | ${r.name} | ${r.title} | ${r.license} | ${r.verdict} | ${r.note} |`),
    '',
    '## Gap rows',
    '',
    ...gaps.rows.map((g) => `- ${g.name}: ${g.reason}`),
    '',
    '## Excluded rows',
    '',
    'Rows the module carries that cannot ship because their tag is not a reviewable ORC or OGL book. They get the minimal card like a gap row.',
    '',
    ...gaps.excluded.map((g) => `- ${g.name}: ${g.reason}`),
    '',
    '## Aliases',
    '',
    ...gaps.aliases.map((a) => `- \`${a.alias}\` aliases \`${a.target}\``),
    '',
  ]
  return lines.join('\n')
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const tables = buildTables(await loadSources(opts))

  const writes = []
  for (const [key, file] of Object.entries(OUT_FILES)) {
    writes.push([path.join(OUT_DIR, file), `${JSON.stringify(tables[key], null, 2)}\n`])
  }
  writes.push([REVIEW_MD, reviewMarkdown(tables.review.rows, tables.gaps)])
  writes.push([LICENCE_MD, refreshSection15(readFileSync(LICENCE_MD, 'utf8'), tables.oglTitles)])

  let changed = 0
  for (const [file, content] of writes) {
    const same = existsSync(file) && readFileSync(file, 'utf8') === content
    if (!same) changed += 1
    if (opts.check) {
      if (!same) console.error(`would change: ${path.relative(ROOT, file)}`)
      continue
    }
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  const counts = `${tables.animalCompanions.rows.length} animals, ${tables.eidolons.rows.length} eidolons, ${tables.legacyEidolons.rows.length} legacy eidolons, ${tables.construct.rows.length} construct, ${tables.gaps.rows.length} gap rows`
  console.log(`${opts.check ? 'checked' : 'wrote'}: ${counts}; ${changed} file(s) ${opts.check ? 'differ' : 'changed'}`)
  if (opts.check && changed) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
