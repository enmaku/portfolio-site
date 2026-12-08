'use strict'
// Per-kind builder registry. Discovers every module in ./kinds that exports { kind, build }.
// Other pet tickets (animal companions, eidolons, constructs) add a file there; no shared file changes.
const fs = require('node:fs')
const path = require('node:path')

const KINDS_DIR = path.join(__dirname, 'kinds')

const builders = new Map()
for (const file of fs.readdirSync(KINDS_DIR).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js')).sort()) {
  const mod = require(path.join(KINDS_DIR, file))
  if (mod && typeof mod.kind === 'string' && typeof mod.build === 'function') builders.set(mod.kind, mod)
}

/** The builder module for a pet kind, or undefined while no ticket has delivered it. */
const builderFor = (kind) => builders.get(kind)

module.exports = { builderFor, registeredKinds: () => [...builders.keys()] }
