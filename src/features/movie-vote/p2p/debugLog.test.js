import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createMovieVoteDebugLogger,
  makeDebugLogId,
  parseDebugLogFlag,
} from './debugLog.js'

function fakeRef(path) {
  return { toString: () => `https://example.firebaseio.com${path}`, key: path.split('/').pop() }
}

function fakeSnap(path, value) {
  return { ref: fakeRef(path), val: () => value }
}

function setup(opts = {}) {
  /** @type {Array<{ logId: string, entries: any[] }>} */
  const written = []
  /** @type {Array<() => void>} */
  const timers = []
  let t = 1000
  const logger = createMovieVoteDebugLogger({
    sink: async (logId, entries) => {
      written.push({ logId, entries })
    },
    getContext: () => ({ clientId: 'CLIENT1', role: 'guest', name: 'Ann', suffix: 'ABC123' }),
    now: () => ++t,
    scheduleFlush: (fn) => {
      timers.push(fn)
      return timers.length
    },
    cancelFlush: () => {},
    ...opts,
  })
  /** @type {Record<string, (snap: any) => void>} */
  const listeners = {}
  const raw = {
    get: async (ref) => fakeSnap(String(ref).replace('https://example.firebaseio.com', ''), { v: 1 }),
    setRtdb: async () => {},
    remove: async () => {},
    onValue: (ref, cb) => {
      listeners[String(ref)] = cb
      return () => {}
    },
    onChildAdded: (ref, cb) => {
      listeners[`child:${String(ref)}`] = cb
      return () => {}
    },
    onDisconnect: () => ({ set: async () => {}, remove: async () => {}, cancel: async () => {} }),
  }
  const port = logger.wrapRtdb(raw)
  const allEntries = () => written.flatMap((w) => w.entries)
  return { logger, port, written, listeners, allEntries }
}

test('parseDebugLogFlag accepts a well-formed logId only', () => {
  assert.equal(parseDebugLogFlag({ logId: 'ABC123-2026' }), 'ABC123-2026')
  assert.equal(parseDebugLogFlag(null), '')
  assert.equal(parseDebugLogFlag({ logId: 'bad/id' }), '')
  assert.equal(parseDebugLogFlag(true), '')
})

test('makeDebugLogId is a valid, readable id', () => {
  const id = makeDebugLogId('ABC123', Date.UTC(2026, 11, 17, 19, 30, 0))
  assert.equal(id, 'ABC123-2026-12-17T19-30-00-000Z')
  assert.equal(parseDebugLogFlag({ logId: id }), id)
})

test('nothing reaches the sink while inactive', async () => {
  const { logger, port, written } = setup()
  await port.setRtdb(fakeRef('/movieVoteRooms/ABC123/inbox/C1'), { t: 'hello' })
  await logger.flush()
  assert.equal(written.length, 0)
})

test('pre-roll is flushed on activation, marked preroll, in order', async () => {
  const { logger, port, allEntries } = setup()
  await port.setRtdb(fakeRef('/movieVoteRooms/ABC123/inbox/C1'), { t: 'hello' })
  await port.get(fakeRef('/movieVoteRooms/ABC123/state'))
  logger.activate('ABC123-log')
  await port.remove(fakeRef('/movieVoteRooms/ABC123/kicked/C1'))
  await logger.flush()
  const entries = allEntries()
  assert.deepEqual(
    entries.map((e) => [e.dir, e.op, e.path, Boolean(e.preroll)]),
    [
      ['send', 'set', '/movieVoteRooms/ABC123/inbox/C1', true],
      ['recv', 'get', '/movieVoteRooms/ABC123/state', true],
      ['send', 'remove', '/movieVoteRooms/ABC123/kicked/C1', false],
    ],
  )
  assert.equal(entries[0].payloadJson, '{"t":"hello"}')
  assert.equal(entries[0].clientId, 'CLIENT1')
  assert.equal(entries[0].name, 'Ann')
  assert.deepEqual(
    entries.map((e) => e.seq),
    [1, 2, 3],
  )
})

test('received snapshots are logged before the handler runs, with the child path', async () => {
  const { logger, port, listeners, allEntries } = setup()
  logger.activate('ABC123-log')
  const seen = []
  port.onChildAdded(fakeRef('/movieVoteRooms/ABC123/inbox'), (snap) => {
    seen.push(snap.val())
    port.setRtdb(fakeRef('/movieVoteRooms/ABC123/state'), { seq: 2 })
  })
  listeners['child:https://example.firebaseio.com/movieVoteRooms/ABC123/inbox'](
    fakeSnap('/movieVoteRooms/ABC123/inbox/G1', { t: 'draft' }),
  )
  await logger.flush()
  assert.deepEqual(seen, [{ t: 'draft' }])
  assert.deepEqual(
    allEntries().map((e) => [e.dir, e.op, e.path]),
    [
      ['recv', 'onChildAdded', '/movieVoteRooms/ABC123/inbox/G1'],
      ['send', 'set', '/movieVoteRooms/ABC123/state'],
    ],
  )
})

test('onDisconnect registrations and failed writes are logged', async () => {
  const { logger, allEntries } = setup()
  const failing = logger.wrapRtdb({
    get: async () => fakeSnap('/x', null),
    setRtdb: async () => {
      throw new Error('PERMISSION_DENIED')
    },
    remove: async () => {},
    onValue: () => () => {},
    onChildAdded: () => () => {},
    onDisconnect: () => ({ set: async () => {}, remove: async () => {}, cancel: async () => {} }),
  })
  logger.activate('ABC123-log')
  await failing.onDisconnect(fakeRef('/movieVoteRooms/ABC123/guestOnline/C1')).set(false)
  await assert.rejects(failing.setRtdb(fakeRef('/movieVoteRooms/ABC123/state'), {}))
  await logger.flush()
  const ops = allEntries().map((e) => e.op)
  assert.deepEqual(ops, ['onDisconnect.set', 'set', 'set_error'])
  assert.equal(allEntries()[2].error, 'PERMISSION_DENIED')
})

test('deactivate flushes pending entries; later packets go to pre-roll', async () => {
  const { logger, port, written } = setup()
  logger.activate('ABC123-log')
  await port.setRtdb(fakeRef('/a'), 1)
  await logger.deactivate()
  assert.equal(written.length, 1)
  await port.setRtdb(fakeRef('/b'), 2)
  await logger.flush()
  assert.equal(written.length, 1)
  logger.activate('ABC123-log')
  await logger.flush()
  assert.equal(written[1].entries[0].path, '/b')
})

test('resetPreroll drops entries from an earlier session', async () => {
  const { logger, port, allEntries } = setup()
  await port.setRtdb(fakeRef('/old'), 1)
  logger.resetPreroll()
  logger.activate('ABC123-log')
  await port.setRtdb(fakeRef('/new'), 2)
  await logger.flush()
  assert.deepEqual(
    allEntries().map((e) => e.path),
    ['/new'],
  )
})

test('pre-roll is bounded', async () => {
  const { logger, port, allEntries } = setup({ prerollMax: 3 })
  for (let i = 0; i < 5; i++) await port.setRtdb(fakeRef(`/p${i}`), i)
  logger.activate('ABC123-log')
  await logger.flush()
  assert.deepEqual(
    allEntries().map((e) => e.path),
    ['/p2', '/p3', '/p4'],
  )
})
