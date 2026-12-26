// For engine tests: a session on the committed rules bundle, answered by name.
import { loadBundleFromDisk } from '../editor/rules/bundleFromDisk.js'
import { openSession } from './index.js'
import { View } from './view.js'
import { MAX_LEVEL } from './build/levels.js'

let bundle = null
export async function open(options = {}) {
  bundle ??= await loadBundleFromDisk()
  return openSession({ bundle, ...options })
}

/** Answer slots in order: { ancestry: 'Human', 'class#fighterSkill': 'athletics', 'boosts-1': {…} }. A name is looked up in what the slot offers. */
export function choose(session, answers) {
  for (const [slot, answer] of Object.entries(answers)) {
    let value = answer
    if (typeof answer === 'string') {
      const named = session.view.choice(slot)?.options?.filter((o) => o.name === answer || o.id === answer) || []
      if (named.length > 1) throw new Error(`${slot}: "${answer}" is ambiguous (${named.map((o) => o.id).join(', ')})`)
      if (named.length) value = named[0].id
    }
    session.apply({ type: 'choose', slot, value })
  }
  return session
}

/** Add items under uids of your own: { sword: 'equipment:longsword' }. */
export function give(session, items) {
  for (const [uid, id] of Object.entries(items)) session.apply({ type: 'addItem', uid, item: id })
  return session
}
export const item = (session, uid) => session.view.gear.find((g) => g.uid === uid)

export const stat = (session, key) => session.view.sheet.stats[key]
export const value = (session, key) => stat(session, key)?.value
export const ids = (session, level = 1) => session.view.plan.filter((s) => s.level === level).map((s) => s.id)
export const status = (session, slot) => session.view.slot(slot)?.status

/** A level 1 human fighter: Str +4, Dex +2, Con +2, Wis +1 (Player Core numbers worked out by hand in fighter.test.js). */
export const HUMAN_FIGHTER = {
  ancestry: 'Human', heritage: 'Versatile Human', background: 'Farmhand', class: 'Fighter', 'class#fighterSkill': 'Acrobatics',
  'boosts-1': { ancestry: ['str', 'dex'], background: ['con'], backgroundFree: ['str'], class: ['str'], free: ['str', 'dex', 'con', 'wis'] },
}

/** Answers without the Fighter's own skill, to build another class from the same origin. */
export const withoutSkill = (answers) => Object.fromEntries(Object.entries(answers).filter(([slot]) => slot !== 'class#fighterSkill'))

/** The character with entries it didn't pick, for what their rules do to the numbers: { view }. `setup` changes the character first. */
export function having(session, ids, { level = 1, setup = (c) => c } = {}) {
  const view = new View(setup(session.view.character), session.view.book)
  const { build } = view
  ids.forEach((id, i) => {
    const entry = view.book.get(id)
    if (!entry) throw new Error(`no entry ${id}`)
    build.level = level
    build.add(entry, { home: `test:${i}`, phase: 0 })
  })
  build.level = MAX_LEVEL
  build.changed(1)
  return { view }
}
