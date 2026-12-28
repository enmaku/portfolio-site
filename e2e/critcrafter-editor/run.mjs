/**
 * npm run test:critcrafter-editor [test files]
 *
 * Starts the Firebase emulators and a dev server of its own on free ports, runs the browser tests, and stops both.
 * `firebase emulators:exec` owns the emulators and runs this file again, with --inner, once they are up.
 */
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { PROJECT } from './harness.mjs'

const SELF = fileURLToPath(import.meta.url)
const HERE = join(SELF, '..')
const ROOT = join(HERE, '../..')

/** `count` different ports that nothing is listening on. */
async function freePorts(count) {
  const held = await Promise.all(
    Array.from({ length: count }, () => new Promise((done) => { const s = createServer().listen(0, () => done(s)) })),
  )
  const ports = held.map((s) => s.address().port)
  await Promise.all(held.map((s) => new Promise((done) => s.close(done))))
  return ports
}

const exit = (child) =>
  new Promise((done, fail) => {
    child.on('error', fail)
    child.on('exit', (code) => done(code ?? 1))
  })

async function outer(files) {
  const [auth, firestore, websocket, hub, logging, functions] = await freePorts(6)
  const dir = mkdtempSync(join(tmpdir(), 'critcrafter-e2e-'))
  const config = join(dir, 'firebase.json')
  // The repo's own rules, so the suite runs against what is deployed.
  copyFileSync(join(ROOT, 'firestore.rules'), join(dir, 'firestore.rules'))
  // The CLI wants the functions under the config's own folder.
  symlinkSync(join(ROOT, 'functions'), join(dir, 'functions'))
  writeFileSync(config, JSON.stringify({ firestore: { rules: 'firestore.rules' }, functions: { source: 'functions' }, emulators: { functions: { port: functions }, auth: { port: auth }, firestore: { port: firestore, websocketPort: websocket }, hub: { port: hub }, logging: { port: logging }, ui: { enabled: false } } }))
  const inner = [process.execPath, SELF, '--inner', ...files].map((a) => JSON.stringify(a)).join(' ')
  // Ctrl-C reaches the children too; wait for them to stop instead of leaving them behind.
  process.on('SIGINT', () => {})
  // The other functions' secrets: without a value the emulator would look for them in the cloud.
  const env = { ...process.env, GAME_MANAGER_API_KEY: 'demo-key' }
  try {
    return await exit(spawn('firebase', ['emulators:exec', '--config', config, '--project', PROJECT, '--only', 'auth,firestore,functions', inner], { cwd: dir, env, stdio: 'inherit' }))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    console.error('The Firebase emulators need the Firebase CLI: npm install -g firebase-tools (and a Java runtime).')
    return 1
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** The dev server's environment: the demo project, and none of this checkout's own settings. */
function appEnv(auth, firestore, functions) {
  const names = readdirSync(ROOT)
    .filter((f) => f.startsWith('.env') && existsSync(join(ROOT, f)))
    .flatMap((f) => [...readFileSync(join(ROOT, f), 'utf8').matchAll(/^\s*(?:export\s+)?(VITE_\w+)\s*=/gm)].map((m) => m[1]))
  const inherited = Object.keys(process.env).filter((k) => k.startsWith('VITE_'))
  return {
    ...process.env,
    // Blank, not absent: a variable the shell sets wins over .env.
    ...Object.fromEntries([...names, ...inherited].map((name) => [name, ''])),
    VITE_FIREBASE_AUTH_EMULATOR_HOST: auth,
    VITE_FIREBASE_FIRESTORE_EMULATOR_HOST: firestore,
    VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST: functions,
    VITE_FIREBASE_API_KEY: 'demo-key',
    VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
    VITE_FIREBASE_DATABASE_URL: `https://${PROJECT}-default-rtdb.firebaseio.com`,
    VITE_FIREBASE_PROJECT_ID: PROJECT,
    VITE_FIREBASE_APP_ID: '1:1:web:demo',
    CRITCRAFTER_E2E: '1',
  }
}

/** Start our own dev server and resolve with the address it says it took, which is never one that was in use. */
async function startApp(auth, firestore, functions) {
  const [port] = await freePorts(1)
  const child = spawn(join(ROOT, 'node_modules/.bin/quasar'), ['dev', '--port', String(port)], {
    cwd: ROOT,
    env: appEnv(auth, firestore, functions),
    detached: true, // its own process group, so stop() takes its workers too
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const stop = () => { try { process.kill(-child.pid, 'SIGTERM') } catch { /* already gone */ } }
  let log = ''
  const url = new Promise((done, fail) => {
    const gaveUp = setTimeout(() => fail(new Error(`The dev server didn't start in 3 minutes:\n${log}`)), 180000)
    const read = (chunk) => {
      log = (log + stripVTControlCharacters(String(chunk))).slice(-8000)
      const found = log.match(/App URL\.*\s+(http:\/\/[^\s/]+)/)
      if (found) { clearTimeout(gaveUp); done(found[1]) }
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('error', fail)
    child.on('exit', (code) => { clearTimeout(gaveUp); fail(new Error(`The dev server stopped (${code}):\n${log}`)) })
  })
  return { url, stop }
}

async function inner(files) {
  const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const firestore = process.env.FIRESTORE_EMULATOR_HOST
  // The hub knows where the functions emulator listens.
  const running = await (await fetch(`http://${process.env.FIREBASE_EMULATOR_HUB}/emulators`)).json()
  const app = await startApp(auth, firestore, `127.0.0.1:${running.functions.port}`)
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { app.stop(); process.exit(1) })
  try {
    const env = { ...process.env, E2E_APP_URL: await app.url, E2E_AUTH_EMULATOR_HOST: auth, E2E_FIRESTORE_EMULATOR_HOST: firestore }
    console.log(`App ${env.E2E_APP_URL}, Auth emulator ${auth}, Firestore emulator ${firestore}`)
    // One file at a time: they share the emulators.
    const tests = files.length ? files : [join(HERE, '*.test.mjs')]
    return await exit(spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-timeout=300000', ...tests], { env, stdio: 'inherit' }))
  } finally {
    app.stop()
  }
}

const args = process.argv.slice(2)
process.exitCode = args[0] === '--inner' ? await inner(args.slice(1)) : await outer(args.map((f) => resolve(f)))
