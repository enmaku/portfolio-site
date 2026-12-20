/**
 * Movie Vote debug communications log.
 *
 * Wraps the RTDB primitives the session uses so every packet this client sends (set, remove,
 * onDisconnect registration) and receives (onValue / onChildAdded snapshots, get results) is
 * recorded. Recording only reaches the sink while a room debug log is active; before that,
 * entries sit in a bounded pre-roll buffer that is flushed on activation, so a guest's join
 * handshake (sent before it learns the room is in debug mode) is still captured.
 *
 * The sink is injected so this module stays free of Firestore imports and is unit-testable.
 */

/** Pre-roll entries kept while no debug log is active. */
export const DEBUG_LOG_PREROLL_MAX = 300

/** Debounce between sink flushes. */
export const DEBUG_LOG_FLUSH_MS = 750

/** Longest payload JSON stored per entry; longer payloads are truncated and flagged. */
export const DEBUG_LOG_MAX_PAYLOAD_CHARS = 200_000

/**
 * @typedef {object} MovieVoteDebugLogEntry
 * @property {number} seq Per-client monotonic counter (survives activation changes).
 * @property {number} clientTs `Date.now()` on this client when the packet was recorded.
 * @property {'send' | 'recv'} dir
 * @property {string} op e.g. `set`, `remove`, `onDisconnect.set`, `onValue`, `onChildAdded`, `get`
 * @property {string} path RTDB path, e.g. `/movieVoteRooms/ABC123/state`
 * @property {string} payloadJson JSON of the value sent / received (`null` for removes)
 * @property {boolean} [truncated]
 * @property {string} [error] Set on `*_error` ops.
 * @property {boolean} [preroll] Recorded before this client saw the debug flag.
 * @property {string} clientId
 * @property {string} role `host` | `guest` | `idle`
 * @property {string} name
 * @property {string | null} suffix
 */

/**
 * @typedef {object} MovieVoteDebugLogContext
 * @property {string} clientId
 * @property {string} role
 * @property {string} name
 * @property {string | null} suffix
 */

/**
 * @param {unknown} value
 * @returns {string}
 */
export function parseDebugLogFlag(value) {
  if (!value || typeof value !== 'object') return ''
  const logId = /** @type {{ logId?: unknown }} */ (value).logId
  return typeof logId === 'string' && isValidDebugLogId(logId) ? logId : ''
}

/**
 * @param {string} logId
 * @returns {boolean}
 */
export function isValidDebugLogId(logId) {
  return typeof logId === 'string' && /^[A-Za-z0-9_-]{4,80}$/.test(logId)
}

/**
 * Human-readable, roughly sortable log id: `<SUFFIX>-2026-12-17T19-30-00-000Z`.
 * @param {string} suffix
 * @param {number} nowMs
 * @returns {string}
 */
export function makeDebugLogId(suffix, nowMs) {
  const stamp = new Date(nowMs).toISOString().replace(/[:.]/g, '-')
  return `${suffix}-${stamp}`
}

/**
 * @param {unknown} ref
 * @returns {string}
 */
export function debugLogRefPath(ref) {
  if (!ref) return '?'
  try {
    return decodeURIComponent(new URL(String(ref)).pathname)
  } catch {
    const key = /** @type {{ key?: unknown }} */ (ref).key
    return typeof key === 'string' ? key : String(ref)
  }
}

/**
 * @param {unknown} value
 * @returns {{ payloadJson: string, truncated: boolean }}
 */
function encodePayload(value) {
  let json
  try {
    json = JSON.stringify(value === undefined ? null : value)
  } catch (e) {
    json = JSON.stringify({ unserializable: String(e) })
  }
  if (typeof json !== 'string') json = 'null'
  if (json.length > DEBUG_LOG_MAX_PAYLOAD_CHARS) {
    return { payloadJson: json.slice(0, DEBUG_LOG_MAX_PAYLOAD_CHARS), truncated: true }
  }
  return { payloadJson: json, truncated: false }
}

/**
 * @param {unknown} snap
 * @returns {unknown}
 */
function snapshotValue(snap) {
  try {
    const s = /** @type {{ val?: () => unknown }} */ (snap)
    return typeof s?.val === 'function' ? s.val() : null
  } catch {
    return null
  }
}

/**
 * @param {{
 *   sink: (logId: string, entries: MovieVoteDebugLogEntry[]) => Promise<void>,
 *   getContext: () => MovieVoteDebugLogContext,
 *   now?: () => number,
 *   scheduleFlush?: (fn: () => void, ms: number) => unknown,
 *   cancelFlush?: (handle: unknown) => void,
 *   prerollMax?: number,
 *   flushMs?: number,
 * }} deps
 */
export function createMovieVoteDebugLogger(deps) {
  const now = deps.now ?? (() => Date.now())
  const scheduleFlush = deps.scheduleFlush ?? ((fn, ms) => setTimeout(fn, ms))
  const cancelFlush = deps.cancelFlush ?? ((h) => clearTimeout(/** @type {any} */ (h)))
  const prerollMax = deps.prerollMax ?? DEBUG_LOG_PREROLL_MAX
  const flushMs = deps.flushMs ?? DEBUG_LOG_FLUSH_MS

  let seq = 0
  /** @type {string} */
  let activeLogId = ''
  /** @type {MovieVoteDebugLogEntry[]} */
  let preroll = []
  /** @type {MovieVoteDebugLogEntry[]} */
  let pending = []
  /** @type {unknown} */
  let flushHandle = null

  /** @returns {MovieVoteDebugLogContext} */
  function safeContext() {
    try {
      return deps.getContext()
    } catch {
      return { clientId: '?', role: '?', name: '', suffix: null }
    }
  }

  /**
   * @param {'send' | 'recv'} dir
   * @param {string} op
   * @param {unknown} ref
   * @param {unknown} value
   * @param {string} [error]
   */
  function record(dir, op, ref, value, error) {
    const { payloadJson, truncated } = encodePayload(value)
    /** @type {MovieVoteDebugLogEntry} */
    const entry = {
      seq: ++seq,
      clientTs: now(),
      dir,
      op,
      path: debugLogRefPath(ref),
      payloadJson,
      ...safeContext(),
    }
    if (truncated) entry.truncated = true
    if (error) entry.error = error
    if (activeLogId) {
      pending.push(entry)
      armFlush()
    } else {
      entry.preroll = true
      preroll.push(entry)
      if (preroll.length > prerollMax) preroll.splice(0, preroll.length - prerollMax)
    }
  }

  function armFlush() {
    if (flushHandle != null) return
    flushHandle = scheduleFlush(() => {
      flushHandle = null
      void flush()
    }, flushMs)
  }

  /** @returns {Promise<void>} */
  async function flush() {
    if (flushHandle != null) {
      cancelFlush(flushHandle)
      flushHandle = null
    }
    if (!activeLogId || pending.length === 0) return
    const logId = activeLogId
    const batch = pending
    pending = []
    try {
      await deps.sink(logId, batch)
    } catch (e) {
      console.warn('[movie-vote debug log] write failed', e)
    }
  }

  /**
   * @param {string} logId
   */
  function activate(logId) {
    if (!isValidDebugLogId(logId)) return
    if (activeLogId === logId) return
    if (activeLogId) void flush()
    activeLogId = logId
    if (preroll.length) {
      pending.push(...preroll)
      preroll = []
    }
    armFlush()
  }

  /** Flushes what is pending to the current log, then stops sending to the sink. */
  function deactivate() {
    if (!activeLogId) return
    const done = flush()
    activeLogId = ''
    return done
  }

  /** Drops buffered pre-roll (call when this tab starts a new, unrelated session). */
  function resetPreroll() {
    preroll = []
  }

  /**
   * @template {Record<string, any>} T
   * @param {T & {
   *   get: (ref: any) => Promise<any>,
   *   setRtdb: (ref: any, value: unknown) => Promise<void>,
   *   remove: (ref: any) => Promise<void>,
   *   onValue: (ref: any, cb: (snap: any) => void, ...rest: any[]) => () => void,
   *   onChildAdded: (ref: any, cb: (snap: any, prev?: any) => void, ...rest: any[]) => () => void,
   *   onDisconnect: (ref: any) => any,
   * }} raw
   */
  function wrapRtdb(raw) {
    /**
     * @param {string} op
     * @param {unknown} ref
     * @param {Promise<any>} p
     */
    function trackSendError(op, ref, p) {
      return p.catch((e) => {
        record('send', `${op}_error`, ref, null, String(e?.message ?? e))
        throw e
      })
    }

    return {
      get(ref) {
        return raw.get(ref).then(
          (snap) => {
            record('recv', 'get', ref, snapshotValue(snap))
            return snap
          },
          (e) => {
            record('recv', 'get_error', ref, null, String(e?.message ?? e))
            throw e
          },
        )
      },
      setRtdb(ref, value) {
        record('send', 'set', ref, value)
        return trackSendError('set', ref, raw.setRtdb(ref, value))
      },
      remove(ref) {
        record('send', 'remove', ref, null)
        return trackSendError('remove', ref, raw.remove(ref))
      },
      onValue(ref, cb, ...rest) {
        return raw.onValue(
          ref,
          (snap) => {
            record('recv', 'onValue', snap?.ref ?? ref, snapshotValue(snap))
            cb(snap)
          },
          ...rest,
        )
      },
      onChildAdded(ref, cb, ...rest) {
        return raw.onChildAdded(
          ref,
          (snap, prev) => {
            record('recv', 'onChildAdded', snap?.ref ?? ref, snapshotValue(snap))
            cb(snap, prev)
          },
          ...rest,
        )
      },
      onDisconnect(ref) {
        const od = raw.onDisconnect(ref)
        return {
          set(value) {
            record('send', 'onDisconnect.set', ref, value)
            return od.set(value)
          },
          remove() {
            record('send', 'onDisconnect.remove', ref, null)
            return od.remove()
          },
          cancel() {
            record('send', 'onDisconnect.cancel', ref, null)
            return od.cancel()
          },
        }
      },
    }
  }

  return {
    wrapRtdb,
    record,
    activate,
    deactivate,
    flush,
    resetPreroll,
    getActiveLogId: () => activeLogId,
  }
}
