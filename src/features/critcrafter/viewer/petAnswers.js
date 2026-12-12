/**
 * Stored pet answers (spec #653): the user's choices for what the Pathbuilder export leaves out, kept in
 * the browser per character (Pathbuilder id, or `sot:<slug>`) beside, but apart from, the table state, so
 * Reset tracking never touches them. Shape, versioned: `{ v: 1, pets: { [petKey]: { id, ...answers } } }`.
 * `id` is the pet's identity fingerprint from the sheet (`pet.answerId`); answers only count while it matches.
 * The viewer holds no rules about which choices exist: a question names the `path` its answer lives at.
 */
import { safeLocalStorage } from '../safeLocalStorage.js'

/** provide/inject key for the page's answer actions `{ answer, clearAnswer, clearPet, answering, error }`. */
export const PET_ANSWERS_KEY = 'critcrafterPetAnswers'
export const PET_ANSWERS_KEY_PREFIX = 'critcrafter:petAnswers:'
const VERSION = 1

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])
/** A dotted path from the sheet; segments that could reach Object.prototype are refused. */
function pathKeys(path) {
  const keys = String(path).split('.')
  if (keys.some((k) => !k || UNSAFE.has(k))) throw new Error('unsafe answer path')
  return keys
}

function setPath(obj, path, value) {
  const keys = pathKeys(path)
  let at = obj
  for (const k of keys.slice(0, -1)) {
    if (!isObj(at[k])) at[k] = {}
    at = at[k]
  }
  at[keys[keys.length - 1]] = value
}

/** Delete a path and any parent object it leaves empty. */
function deletePath(obj, path) {
  const keys = pathKeys(path)
  const chain = [obj]
  for (const k of keys.slice(0, -1)) {
    if (!isObj(chain[chain.length - 1][k])) return
    chain.push(chain[chain.length - 1][k])
  }
  delete chain[chain.length - 1][keys[keys.length - 1]]
  for (let i = chain.length - 1; i > 0; i--) {
    if (Object.keys(chain[i]).length === 0) delete chain[i - 1][keys[i - 1]]
  }
}

/** Every stored answer path of a pet record (strings and arrays are leaves), ids excluded. */
function leafPaths(rec) {
  const out = []
  const walk = (o, prefix) => {
    for (const [k, v] of Object.entries(o)) {
      if (!prefix && k === 'id') continue
      const p = prefix ? `${prefix}.${k}` : k
      if (isObj(v)) walk(v, p)
      else out.push(p)
    }
  }
  walk(rec, '')
  return out
}

const hasAnswers = (rec) => leafPaths(rec).length > 0

/** @param {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null} [storage] */
export function createPetAnswerStorage(storage = safeLocalStorage()) {
  /** The memory copy carries the session when storage is unavailable, and is the read cache otherwise. */
  const memory = new Map()
  const key = (id) => `${PET_ANSWERS_KEY_PREFIX}${id}`

  function read(id) {
    if (memory.has(id)) return memory.get(id)
    let pets = {}
    try {
      const raw = storage?.getItem(key(id))
      const rec = raw ? JSON.parse(raw) : null
      if (isObj(rec) && rec.v === VERSION && isObj(rec.pets)) pets = rec.pets
    } catch {
      // unreadable: start empty
    }
    memory.set(id, pets)
    return pets
  }

  function write(id, pets) {
    memory.set(id, pets)
    try {
      if (Object.keys(pets).length === 0) storage?.removeItem(key(id))
      else storage?.setItem(key(id), JSON.stringify({ v: VERSION, pets }))
    } catch {
      // storage unavailable: the memory copy carries this session
    }
  }

  const copy = (v) => JSON.parse(JSON.stringify(v))

  return {
    /** @returns {Record<string, any>} Per-pet records, as posted to the function as `petAnswers`. */
    answers: (id) => copy(read(id)),

    /** Save one answer. A record under another fingerprint belonged to a different pet: it starts over. */
    set(id, petKey, answerId, path, value) {
      const pets = copy(read(id))
      if (!isObj(pets[petKey]) || pets[petKey].id !== answerId) pets[petKey] = { id: answerId }
      setPath(pets[petKey], path, value)
      write(id, pets)
    },

    /** Clear one answer; a pet left with no answers is removed. */
    clear(id, petKey, path) {
      const pets = copy(read(id))
      if (!isObj(pets[petKey])) return
      deletePath(pets[petKey], path)
      if (!hasAnswers(pets[petKey])) delete pets[petKey]
      write(id, pets)
    },

    clearPet(id, petKey) {
      const pets = copy(read(id))
      if (!(petKey in pets)) return
      delete pets[petKey]
      write(id, pets)
    },

    /**
     * Prune against a sheet built with these answers: a record whose fingerprint no longer matches, or whose
     * pet has no questions, goes; an answer the sheet reports as unanswered (the function found it invalid)
     * goes. Pets the sheet does not list are left alone.
     */
    reconcile(id, sheet) {
      const pets = copy(read(id))
      let changed = false
      for (const pet of sheet?.pets ?? []) {
        const rec = pets[pet.key]
        if (!isObj(rec)) continue
        if (pet.answerId !== rec.id || !Array.isArray(pet.questions)) {
          delete pets[pet.key]
          changed = true
          continue
        }
        for (const path of leafPaths(rec)) {
          const q = pet.questions.find((x) => x.path === path)
          if (!q || q.answer == null) {
            deletePath(rec, path)
            changed = true
          }
        }
        if (!hasAnswers(rec)) delete pets[pet.key]
      }
      if (changed) write(id, pets)
    },
  }
}

let shared = null
/** The app-wide instance over `localStorage`. */
export function defaultPetAnswerStorage() {
  shared ??= createPetAnswerStorage()
  return shared
}
