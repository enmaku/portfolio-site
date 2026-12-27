// Putting a rune on an item: what it costs, what would refuse it, and the item with it.
import { FUNDAMENTAL, ENERGY, fundamentalName, runeHost, runeName, runeRef, usageProblem, isFundamental, gradeProblem, hasRunes } from './runes.js'
import { copperOf } from './money.js'
import { costOf } from './value.js'
import { isInvestable } from './items.js'
import { shownName } from './inventory.js'
import { omit } from '../omit.js'

/** The character with `change(runes)` as the runes of one item; what is empty is left out. */
export function withRunes(character, uid, change) {
  const items = character.inventory.items.map((it) => {
    if (it.uid !== uid) return it
    const next = Object.fromEntries(Object.entries(change(it.runes || {})).filter(([, v]) => (Array.isArray(v) ? v.length : v)))
    const rest = omit(it, 'runes')
    return Object.keys(next).length ? { ...rest, runes: next } : rest
  })
  return { ...character, inventory: { ...character.inventory, items } }
}

/**
 * Investment follows an armor's runes (GM Core p. 224): getting its first while worn invests it, losing its last uninvests one that
 * has no invested trait of its own. `before`: the view of the character as it was.
 */
export function settleArmor(character, before, uid) {
  const was = before.gear.find((g) => g.uid === uid)
  if (was?.kind !== 'armor' || isInvestable(was.entry)) return character
  const items = character.inventory.items.map((it) => {
    if (it.uid !== uid) return it
    if (!hasRunes(it.runes)) return omit(it, 'invested')
    return !hasRunes(was.runes) && it.worn ? { ...it, invested: true } : it
  })
  return { ...character, inventory: { ...character.inventory, items } }
}

const baseOf = (id) => id.replace(/-(greater|major)$/, '')

/** { cp, upgrade, name, on, from?, replaces?, ref? } for an etchRune action, or null when the item can't have that rune at all. */
export function runeCost(view, { uid, slot, value, index, selections }) {
  const g = view.gear.find((x) => x.uid === uid)
  const runes = g && view.runesOn(uid)
  if (!runes || runes.host === 'stone') return null
  const { book } = view
  let entry, now, ref
  if (slot === 'property') {
    entry = book.get(value)
    if (!entry || runeHost(entry) !== runes.host || runes.host === 'shield' || isFundamental(value)) return null
    now = index === undefined || index === null ? null : runes.property[index]?.entry
    ref = runeRef(book, value, selections)
  } else {
    const id = FUNDAMENTAL[runes.host][slot]?.[value]
    if (!id) return null
    entry = book.get(id)
    now = runes[slot] ? book.get(FUNDAMENTAL[runes.host][slot][runes[slot]]) : null
  }
  const price = costOf(entry)
  const sameLine = now && (slot !== 'property' || baseOf(now.id) === baseOf(entry.id))
  const upgrade = !!sameLine && price > costOf(now)
  const was = now && (slot === 'property' ? runes.property[index].name : runeName(now))
  return {
    cp: upgrade ? price - costOf(now) : price, upgrade, name: ref ? runeName(ref) : fundamentalName(book, runes.host, slot, value), on: shownName(g),
    ...(upgrade ? { from: was } : was ? { replaces: was } : {}), ...(ref ? { ref } : {}),
  }
}

const CAPITAL = (s) => s[0].toUpperCase() + s.slice(1)

/**
 * What can go in one place of an item, each with every reason it would be refused (`whys`, `k` the part of its row they strike).
 * `current` marks what is there now. Energy-resistant comes once for each damage type.
 */
export function runeChoices(view, uid, slot, index, free = false) {
  const g = view.gear.find((x) => x.uid === uid)
  const runes = g && view.runesOn(uid)
  if (!runes || runes.host === 'stone') return []
  const { book } = view
  const money = copperOf(view.character.inventory.money)
  let options
  if (slot === 'property') {
    if (runes.host === 'shield') return []
    options = book.list('equipment').filter((e) => runeHost(e) === runes.host && !isFundamental(e.id)).sort((a, b) => a.system.level.value - b.system.level.value || a.name.localeCompare(b.name))
      .flatMap((entry) => (/energy-resistant/.test(entry.id) ? ENERGY.map((damageType) => ({ entry, selections: { damageType }, value: entry.id })) : [{ entry, value: entry.id }]))
  } else options = (FUNDAMENTAL[runes.host][slot] || []).flatMap((id, value) => (id ? [{ entry: book.get(id), value }] : []))
  const there = slot === 'property' ? (index === undefined || index === null ? null : runes.property[index]?.ref) : runes[slot]
  return options.map(({ entry, value, selections }) => {
    const name = slot === 'property' ? runeName({ id: entry.id, name: entry.name, selections }) : runeName(entry)
    const current = slot === 'property' ? !!there && there.id === value && there.selections?.damageType === selections?.damageType : there === value
    const { cp } = runeCost(view, { uid, slot, value, index, selections })
    const level = entry.system.level.value
    const rarity = entry.system.traits.rarity || 'common'
    const whys = []
    if (!current) {
      if (level > view.level) whys.push({ k: 'level', text: `Rune ${level}, above your level` })
      if (rarity !== 'common') whys.push({ k: 'rarity', text: `${CAPITAL(rarity)}: needs access` })
      if (slot === 'property' && !selections && runes.property.some((r) => r.index !== index && !r.blessed && r.ref.id === entry.id)) whys.push({ k: 'name', text: 'Already on this item: a second copy would not count' })
      const usage = slot === 'property' ? usageProblem(g.entry, entry) : ''
      if (usage) whys.push({ k: 'usage', text: usage })
      const grade = gradeProblem(g, entry)
      if (grade) whys.push({ k: 'level', text: grade })
      if (slot !== 'property' && there && value < there) whys.push({ k: 'name', text: 'Lower than the rune on it' })
      if (!free && cp > money) whys.push({ k: 'cost', text: 'Not enough coins', cp })
    }
    return { id: entry.id, value, selections, name, lvl: level, price: costOf(entry), rarity, cost: cp, current, whys }
  })
}
