// Putting things in hand and on: two hands, one body armor, one shield. Whatever no longer fits is put away: weapons and other held items first,
// earliest first, then the shield (a buckler is only lowered).
import { omit } from '../omit.js'
import { gearOf, handsInUse, withItems, inPlay, playOf, equippedShield, shownName, MAX_HANDS } from './inventory.js'

/**
 * A change to what is in use, made step by step.
 * `set(uid, { held, worn, in })` changes how an item is used: table state, but for armor, whose wearing is saved with the character.
 * `keep` changes the saved item.
 * A falsy `held` or `worn` leaves the field out.
 */
export class Loadout {
  constructor(character, book) { this.character = character; this.book = book; this.putAway = [] }
  get gear() { return gearOf(this.character, this.book) }
  find(uid) { return this.gear.find((g) => g.uid === uid) }

  set(uid, fields) {
    if (this.find(uid).kind === 'armor') return this.keep(uid, fields)
    // Investment is build data, whatever else changes with it.
    if ('invested' in fields) this.keep(uid, { invested: fields.invested })
    const stored = this.character.inventory.items.find((it) => it.uid === uid)
    const use = { ...this.character.table.use }
    const play = playOf(stored, { ...inPlay(stored, this.character.table), ...fields })
    if (play) use[uid] = play
    else delete use[uid]
    this.table({ use })
    // A shield no longer in use isn't raised.
    this.character = withItems(this.character, this.character.inventory.items)
  }
  /** Change the saved item: where it is kept, investment and armor worn are build data. What play said of these fields goes. */
  keep(uid, fields) {
    const use = { ...this.character.table.use }
    const left = omit(use[uid] || {}, ...Object.keys(fields))
    if (Object.keys(left).length) use[uid] = left
    else delete use[uid]
    this.table({ use })
    const items = this.character.inventory.items.map((it) => {
      if (it.uid !== uid) return it
      const next = { ...it, ...fields }
      return omit(next, ...['held', 'worn', 'invested'].filter((k) => !next[k]))
    })
    this.character = withItems(this.character, items)
  }
  table(change) { this.character = { ...this.character, table: { ...this.character.table, ...change } } }

  /** Free the hands for `uid`, which stays as it is. */
  fit(uid) {
    const full = () => handsInUse(this.gear) > MAX_HANDS
    for (const g of this.gear) {
      if (!full()) return
      if (g.uid === uid || !g.held || g.kind === 'shield') continue
      this.release(g)
      this.putAway.push({ uid: g.uid, lowered: false })
    }
    const shield = equippedShield(this.gear)
    if (!full() || !shield || shield.uid === uid) return
    if (shield.buckler) this.table({ raised: null })
    else this.set(shield.uid, { held: 0 })
    this.putAway.push({ uid: shield.uid, lowered: shield.buckler })
  }
  /** Out of the hands, remembering an unusual grip. */
  release(g) {
    this.set(g.uid, { held: 0 })
    if (g.canRegrip) this.table({ grips: { ...this.character.table.grips, [g.uid]: g.held } })
  }
  /** What an action returns. */
  done(label) { return { character: this.character, label, ...(this.putAway.length ? { putAway: this.putAway } : {}) } }
}

/** For an action on one item: { load, item, name }, or null when the character doesn't have it. */
export function handle(character, view, uid) {
  const load = new Loadout(character, view.book)
  const item = load.find(uid)
  return item ? { load, item, name: shownName(item) } : null
}
