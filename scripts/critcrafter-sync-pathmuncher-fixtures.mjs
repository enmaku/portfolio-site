#!/usr/bin/env node
// Copies Pathmuncher's real Pathbuilder exports (MIT, github.com/MrPrimate/pathmuncher,
// tests/fixtures/pathbuilder/) into docs/critcrafter/fixtures/pathmuncher/, pinned to one commit.
//
//   npm run critcrafter:sync-pathmuncher-fixtures                 # their main branch, as of now
//   npm run critcrafter:sync-pathmuncher-fixtures -- --ref <sha>  # a specific commit or branch
//
// The exports folder is replaced wholesale, and source.json records the commit, so a refresh shows up as
// an ordinary diff. Re-running at the same commit changes nothing. Only .json files are copied, and each
// must parse; their fixtures README and licence are copied beside them.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = 'MrPrimate/pathmuncher'
const UPSTREAM_DIR = 'tests/fixtures/pathbuilder'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const PATHMUNCHER_DIR = path.join(root, 'docs/critcrafter/fixtures/pathmuncher')
export const PATHMUNCHER_EXPORTS_DIR = path.join(PATHMUNCHER_DIR, 'exports')
const HEADERS = { 'User-Agent': 'portfolio-site-fixture-sync', Accept: 'application/vnd.github+json' }

function parseArgs(argv) {
  const i = argv.indexOf('--ref')
  return { ref: i >= 0 ? argv[i + 1] : 'main' }
}

async function resolveCommit(ref) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${encodeURIComponent(ref)}`, { headers: HEADERS })
  if (!res.ok) throw new Error(`Could not resolve ${REPO}@${ref}: HTTP ${res.status}`)
  const body = await res.json()
  return { sha: body.sha, committedAt: body.commit.committer.date }
}

/** Every .json file under dir, as paths relative to it, sorted. */
export function listJson(dir) {
  return fs
    .readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.json') && fs.statSync(path.join(dir, f)).isFile())
    .sort()
}

async function main() {
  const { ref } = parseArgs(process.argv.slice(2))
  const { sha, committedAt } = await resolveCommit(ref)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pathmuncher-'))
  try {
    const tarball = path.join(tmp, 'repo.tar.gz')
    const res = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${sha}`, { headers: HEADERS })
    if (!res.ok) throw new Error(`Could not download ${REPO}@${sha}: HTTP ${res.status}`)
    fs.writeFileSync(tarball, Buffer.from(await res.arrayBuffer()))
    const extracted = path.join(tmp, 'x')
    fs.mkdirSync(extracted)
    const top = `pathmuncher-${sha}`
    execFileSync('tar', ['-xzf', tarball, '-C', extracted, `${top}/${UPSTREAM_DIR}`, `${top}/tests/fixtures/README.md`, `${top}/LICENSE.md`])
    const src = path.join(extracted, top)

    const files = listJson(path.join(src, UPSTREAM_DIR))
    if (files.length === 0) throw new Error(`No exports found under ${UPSTREAM_DIR} at ${sha}`)
    fs.rmSync(PATHMUNCHER_EXPORTS_DIR, { recursive: true, force: true })
    for (const f of files) {
      const text = fs.readFileSync(path.join(src, UPSTREAM_DIR, f), 'utf8')
      JSON.parse(text) // refuse anything that is not JSON
      const dest = path.join(PATHMUNCHER_EXPORTS_DIR, f)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
    }
    fs.copyFileSync(path.join(src, 'LICENSE.md'), path.join(PATHMUNCHER_DIR, 'LICENSE.md'))
    fs.copyFileSync(path.join(src, 'tests/fixtures/README.md'), path.join(PATHMUNCHER_DIR, 'UPSTREAM-README.md'))
    const source = { repository: `https://github.com/${REPO}`, path: UPSTREAM_DIR, commit: sha, committedAt, exports: files.length }
    fs.writeFileSync(path.join(PATHMUNCHER_DIR, 'source.json'), `${JSON.stringify(source, null, 2)}\n`)
    console.log(`Copied ${files.length} exports from ${REPO}@${sha.slice(0, 7)} (${committedAt}).`)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
