#!/usr/bin/env node
/**
 * Print a Movie Vote debug communications log as one merged timeline across all clients.
 *
 *   node scripts/movie-vote-debug-log.mjs <logId>            # readable timeline
 *   node scripts/movie-vote-debug-log.mjs <logId> --full     # with complete payloads
 *   node scripts/movie-vote-debug-log.mjs <logId> --json     # raw entries as JSON
 *
 * The log id is shown in Movie Vote settings while Debug mode is on, and is the doc id under
 * `movieVoteDebugLogs` in the Firebase console. Uses the same VITE_FIREBASE_* vars as the app.
 * Ordering is by each client's clock (`clientTs`), then per-client `seq`; device clocks can
 * drift, so compare causality via paths/payloads when clients disagree by a few hundred ms.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { deleteApp, initializeApp } from 'firebase/app'
import { collection, doc, getDoc, getDocs, getFirestore } from 'firebase/firestore'

function loadDotEnv(envPath) {
  if (!existsSync(envPath)) return
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    if (!key || process.env[key] !== undefined) continue
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    process.env[key] = value
  }
}

const args = process.argv.slice(2)
const logId = args.find((a) => !a.startsWith('--'))
const full = args.includes('--full')
const asJson = args.includes('--json')

if (!logId) {
  console.error('Usage: node scripts/movie-vote-debug-log.mjs <logId> [--full | --json]')
  process.exit(2)
}

loadDotEnv(path.resolve(process.cwd(), '.env'))

const app = initializeApp({
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.VITE_FIREBASE_DATABASE_URL,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
})

try {
  const db = getFirestore(app)
  const [headerSnap, entriesSnap] = await Promise.all([
    getDoc(doc(db, 'movieVoteDebugLogs', logId)),
    getDocs(collection(db, 'movieVoteDebugLogs', logId, 'entries')),
  ])
  const entries = entriesSnap.docs
    .map((d) => {
      const data = d.data()
      return { ...data, serverTs: data.serverTs?.toMillis?.() ?? null }
    })
    .sort((a, b) => a.clientTs - b.clientTs || String(a.clientId).localeCompare(String(b.clientId)) || a.seq - b.seq)

  if (asJson) {
    process.stdout.write(`${JSON.stringify({ header: headerSnap.data() ?? null, entries }, null, 2)}\n`)
  } else {
    const header = headerSnap.data()
    if (header) {
      console.log(`Room ${header.suffix}, host ${header.hostName} (${header.hostClientId}), enabled ${new Date(header.enabledAt).toISOString()}`)
    }
    const clients = new Map()
    for (const e of entries) clients.set(e.clientId, `${e.name || '?'} (${e.role})`)
    console.log(`${entries.length} entries from ${clients.size} clients:`)
    for (const [id, label] of clients) console.log(`  ${id}  ${label}`)
    console.log('')
    const t0 = entries[0]?.clientTs ?? 0
    for (const e of entries) {
      const rel = `+${((e.clientTs - t0) / 1000).toFixed(3)}s`.padStart(10)
      const who = `${e.name || e.clientId}`.slice(0, 14).padEnd(14)
      const arrow = e.dir === 'send' ? '→' : '←'
      const roomPath = String(e.path).replace(/^\/movieVoteRooms\/[^/]+/, '') || '/'
      let payload = e.payloadJson ?? ''
      if (!full && payload.length > 160) payload = `${payload.slice(0, 160)}… (${payload.length} chars)`
      const flags = [e.preroll ? 'pre' : '', e.truncated ? 'TRUNC' : '', e.error ? `ERR ${e.error}` : '']
        .filter(Boolean)
        .join(' ')
      console.log(`${rel} ${who} ${arrow} ${e.op.padEnd(18)} ${roomPath.padEnd(28)} ${payload}${flags ? `  [${flags}]` : ''}`)
    }
  }
} finally {
  await deleteApp(app)
}
