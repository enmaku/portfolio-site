// The export's weapons, armor, shields, gear, containers and coins as the character's inventory (#799). Pathbuilder's rows are
// labels rather than items, so each name is resolved against the rules; what the rules don't have is kept by name (an
// `unsupported` ref), a container included, and the runes any such item had are reported as not brought over (#909). A rune
// the rules lack on an item they do have is reported as not brought over, on that item (#917). Four of the export's own ways are put right here:
//   - every armor row carries the worn armor's name, so an unworn row is read from its label (`display`) (#676);
//   - "Invested" is written on items that can't be invested, so it is only read on one that can;
//   - an unrecognised container still holds its contents, as a container of its own;
//   - under automatic bonus progression a weapon's or armor's potency and striking are the rule's numbers, not runes.
// Property runes keep the export's order, so those past the item's slots read as dormant (gear/runes.js).
import { containerOf, isBuckler, isInvestable, isStackable } from '../gear/items.js'
import { cleanCoins } from '../gear/money.js'
import { ENERGY, hasRunes, isFundamental, ownRunes, runeHost } from '../gear/runes.js'
import { matching, nameKey } from './names.js'
import { pathbuilderLabel } from './write.js'

const list = (v) => (Array.isArray(v) ? v : [])
const text = (v) => String(v ?? '').trim()
const count = (v) => Math.max(0, Math.floor(Number(v) || 0))
/** A rune's name without the word Pathbuilder leaves out: "Reinforcing (Lesser)" is the Reinforcing Rune (Lesser). */
const runeKey = (name) => nameKey(name).replace(/\brune\b/g, '').replace(/\s+/g, ' ').trim()
const ENERGY_TYPE = Object.fromEntries(ENERGY.map((type) => [nameKey(type), type]))
const REINFORCING = ['minor', 'lesser', 'moderate', 'greater', 'major', 'supreme']

/** The ends of a Pathbuilder label, longest first: "+1 Striking Merciful Longsword" ends with the Longsword's name. */
function tails(said) {
  const words = text(said).split(' ').filter(Boolean)
  return words.map((_, i) => words.slice(i).join(' '))
}

/** The entry of `entries` a name of the export means, or null: the rules' own name, or an alias of it. */
const named = (book, entries, said) => matching(book, entries, said)[0] || null

/** The entry a label means: Pathbuilder's labels end with the item's name ("… Raiment Explorer's Clothing"). */
function labelled(book, entries, said) {
  for (const name of tails(said)) {
    const entry = named(book, entries, name)
    if (entry) return entry
  }
  return null
}

/**
 * "Scroll of <Spell>" as the rules' scroll of the spell's rank (#1047), or null. A cantrip, a focus spell and a ritual go on no scroll,
 * and a name with a qualifier may say a rank of its own.
 */
function scrollOf(book, said) {
  const [, spell] = said.match(/^scroll of ([^()]+)$/i) || []
  const entry = spell && named(book, book.list('spell'), spell)
  if (!entry || entry.system.ritual || ['cantrip', 'focus'].some((t) => entry.system.traits.value.includes(t))) return null
  const rank = entry.system.level.value
  return book.list('equipment').find((e) => e.name === `Scroll of ${rank}${['st', 'nd', 'rd'][rank - 1] || 'th'}-rank Spell`) || null
}

/** 1 to 3 for "Striking", "greaterStriking", "Striking (Greater)" …; 0 for none. */
export function tier(said) {
  const key = nameKey(said)
  if (!/striking|resilient/.test(key)) return 0
  return /major/.test(key) ? 3 : /greater/.test(key) ? 2 : 1
}

/** The rune "Energy Resistant (Greater) - Cold" names, and the damage type after the dash. */
function splitType(said) {
  const [, name, type] = text(said).match(/^(.*?)\s*[-–]\s*(\w+)$/) || []
  return name && ENERGY_TYPE[nameKey(type)] ? { name: name.trim(), damageType: ENERGY_TYPE[nameKey(type)] } : { name: text(said) }
}

/** 1 to 6 for "Reinforcing (Lesser)" …; 0 for a name that is no reinforcing rune. */
function reinforcingOf(said) {
  const key = runeKey(said)
  const name = key.startsWith('reinforcing') ? key.slice('reinforcing'.length).trim() : key
  return REINFORCING.indexOf(name) + 1
}

/** A property rune of `host` ('weapon' or 'armor') by the export's name, or null for one the rules don't have. */
function propertyRune(book, host, said) {
  const { name, damageType } = splitType(said)
  const entries = book.list('equipment').filter((e) => runeHost(e) === host && !isFundamental(e.id))
  const entry = entries.find((e) => runeKey(e.name) === runeKey(name)) || entries.find((e) => nameKey(e.name) === nameKey(name))
  return entry ? { id: entry.id, name: entry.name, ...(damageType ? { selections: { damageType } } : {}) } : null
}

/** What runes a kept item's row names, worded as Pathbuilder's label does without the item ("+1 Striking Merciful"), or '' for none. */
function lostRunes(host, row, abp) {
  const parts = []
  if (!abp) {
    const potency = count(row.pot)
    if (potency) parts.push(`+${potency}`)
    const value = host === 'shield' ? 0 : tier(host === 'armor' ? row.res : row.str)
    if (value) parts.push(`${host === 'armor' ? 'Resilient' : 'Striking'}${['', '', ' (Greater)', ' (Major)'][value]}`)
  }
  for (const said of list(row.runes)) if (text(said)) parts.push(text(said))
  return parts.join(' ')
}

/** Armor or shield: every armor row carries the worn armor's name, so an unworn row is named by its label (#676). */
function armorEntry(book, row) {
  const shield = row.prof === 'shield'
  const entries = book.list('equipment').filter((e) => e.foundry.type === (shield ? 'shield' : 'armor'))
  const fits = (e) => shield || !row.prof || e.system.category === row.prof
  for (const said of [row.display, row.name]) {
    for (const entry of [labelled(book, entries, said), named(book, entries, said)]) if (entry && fits(entry)) return entry
  }
  return null
}

/** What an armor row is called: the worn row's name is its own, an unworn row's its label. */
const armorName = (row) => (!row.worn && text(row.display) ? text(row.display) : text(row.name))

/** `[name, qty, container?, "Invested"?]`, read by value rather than by place: a uuid is a container, "Invested" the flag. */
function tuple(row) {
  const [name, qty, ...rest] = row
  const bucket = rest.find((x) => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(x)) || null
  return { name: text(name), qty: Math.max(1, count(qty) || 1), bucket, invested: rest.includes('Invested') }
}

/**
 * The export's gear as the character's inventory.
 * @returns {{ kept: string[], lost: Map<string, string>, runesLost: { name: string, item: string }[] }} what the rules don't
 *   have, kept by name (items, runes and containers); the runes each kept item had that could not be brought over, by its
 *   name; and the runes the rules lack on items they do have, each with the item it was on
 */
export function readGear(reading) {
  const { book } = reading
  const build = reading.build
  const abp = Boolean(reading.c.variants.abp)
  const kept = []
  const lost = new Map()
  const runesLost = []
  const keep = (name) => { if (name && !kept.includes(name)) kept.push(name) }
  /** A rune the rules lack on an item they do have: nothing to put it on, so it is not brought over (#917). */
  const lose = (item, said) => {
    if (!text(said)) return
    // A row that names no item leaves nothing to name the rune's host, so the rune is kept by name as before.
    if (!item) { keep(text(said)); return }
    if (!runesLost.some((x) => x.name === text(said) && x.item === item)) runesLost.push({ name: text(said), item })
  }
  const rows = []
  let made = 0
  const nextUid = () => `i${++made}`

  /** A row's item: the rules' entry where they have one, else its name kept, with how the export uses it (`use`). */
  const itemOf = (entry, name, use) => (entry ? { id: entry.id, name: entry.name } : { name, unsupported: { kind: 'item', ...(use ? { use } : {}) } })

  /** The runes of a weapon, armor or shield: the export's own, less those the item has built in, and none under ABP. */
  const runesOf = ({ host, entry, row, item }) => {
    // An item the rules don't have keeps its name only: there is nothing to put a rune on.
    if (!entry) return null
    const own = ownRunes(entry, book)
    const runes = {}
    if (!abp) {
      const potency = count(row.pot)
      if (potency > own.potency) runes.potency = potency
      const slot = host === 'armor' ? 'resilient' : 'striking'
      const value = host === 'shield' ? 0 : tier(host === 'armor' ? row.res : row.str)
      if (value > (own[slot] || 0)) runes[slot] = value
    }
    const property = []
    for (const said of list(row.runes)) {
      if (host === 'shield') {
        const value = reinforcingOf(said)
        if (!value) lose(item, said)
        else if (value > (own.reinforcing || 0)) runes.reinforcing = value
        continue
      }
      const ref = propertyRune(book, host, said)
      if (!ref) { lose(item, said); continue }
      // A specific item's own runes come with the item.
      if ((own.property || []).some((r) => r.id === ref.id)) continue
      property.push(ref)
    }
    if (property.length) runes.property = property
    return Object.keys(runes).length ? runes : null
  }

  /** One row each for what doesn't stack, a quantity for what does (#673). */
  const rowEach = (entry, qty) => (entry && isStackable(entry) ? [qty] : Array.from({ length: qty }, () => 1))

  /* ---------- weapons ---------- */
  const weapons = book.list('equipment').filter((e) => e.foundry.type === 'weapon')
  for (const w of list(build.weapons)) {
    // A weapon's `name` is the real item name, never the worn item's (#676): there is nothing to read off its label.
    const entry = named(book, weapons, w.name)
    if (!entry) {
      keep(text(w.name))
      const runes = lostRunes('weapon', w, abp)
      if (runes) lost.set(text(w.name), runes)
    }
    const runes = runesOf({ host: 'weapon', entry, row: w, item: text(w.name) })
    const display = text(w.display)
    for (const qty of rowEach(entry, Math.max(1, count(w.qty) || 1))) rows.push({ uid: nextUid(), entry, ref: itemOf(entry, text(w.name)), qty, runes, display })
  }

  /* ---------- armor and shields ---------- */
  let wore = false
  let held = false
  for (const a of list(build.armor)) {
    const shield = a.prof === 'shield'
    const entry = armorEntry(book, a)
    if (!entry) {
      const name = armorName(a)
      keep(name)
      const runes = lostRunes(shield ? 'shield' : 'armor', a, abp)
      if (runes) lost.set(name, runes)
    }
    const runes = runesOf({ host: shield ? 'shield' : 'armor', entry, row: a, item: armorName(a) })
    // Something is always worn and one shield is held: a second row that says so is one Pathbuilder couldn't show otherwise.
    const worn = !!a.worn && !shield && !wore && (wore = true)
    const inHand = !!a.worn && shield && !held && (held = true)
    for (const qty of rowEach(entry, Math.max(1, count(a.qty) || 1))) {
      rows.push({
        uid: nextUid(), entry, ref: itemOf(entry, armorName(a), shield ? 'shield' : 'armor'), qty, runes,
        ...(worn ? { worn: true } : {}),
        // Armor or a shield the rules lack has no AC to give or hand to take, so it is kept worn: the screens offer it one worn toggle (#913).
        ...(inHand ? (entry && !isBuckler(entry) ? { held: 1 } : { worn: true }) : {}),
        // Runed armor is invested with wearing it (GM Core p. 224; #736).
        ...(worn && hasRunes(runes) ? { invested: true } : {}),
      })
    }
  }

  /* ---------- everything else, and its containers ---------- */
  const buckets = Object.entries(build.equipmentContainers || {}).map(([id, c]) => ({ id, name: text(c?.containerName), extradimensional: !!c?.bagOfHolding, backpack: !!c?.backpack }))
  const bucketNames = new Set(buckets.map((b) => nameKey(b.name)))
  const others = list(build.equipment).filter(Array.isArray).map((row) => {
    const t = tuple(row)
    const listed = named(book, book.list('equipment'), t.name)
    const scroll = listed ? null : scrollOf(book, t.name)
    const entry = listed || scroll
    if (!entry) keep(t.name)
    // A scroll keeps the export's name, which says its spell, as its nickname.
    return { ...t, entry, ref: itemOf(entry, t.name), runes: null, ...(scroll ? { scrollName: t.name } : {}) }
  })
  for (const o of others) {
    // "Invested" is on every row Pathbuilder writes; it only means something on an item that can be.
    const invested = o.invested && !!o.entry && isInvestable(o.entry)
    for (const qty of rowEach(o.entry, o.qty)) rows.push({ uid: nextUid(), entry: o.entry, ref: o.ref, qty, bucket: o.bucket, scrollName: o.scrollName, ...(invested ? { invested: true } : {}) })
  }
  // Pathbuilder's containers are named buckets, not items (#676): pair each with an item of that name, else with the only
  // container item left over, else a container of its own, so that what is in it stays in it.
  const pairs = new Map()
  const inside = new Set(others.map((o) => o.bucket).filter(Boolean))
  const holds = (row) => (row.entry ? !!containerOf(row.entry) : bucketNames.has(nameKey(row.ref.name)))
  const taken = () => new Set(pairs.values())
  const containerRows = () => rows.filter((row) => !row.bucket && !taken().has(row.uid) && holds(row))
  for (const b of buckets) {
    const same = containerRows().find((row) => nameKey(row.ref.name) === nameKey(b.name))
    if (same) pairs.set(b.id, same.uid)
  }
  const unpaired = () => buckets.filter((b) => !pairs.has(b.id))
  const spare = containerRows()
  const left = unpaired()
  if (left.length === 1 && spare.length === 1) {
    // One bucket naming nothing and one container item left over: they are each other, the bucket's name a nickname on it.
    pairs.set(left[0].id, spare[0].uid)
    spare[0].nickname = left[0].name
  }
  for (const b of unpaired()) {
    if (!inside.has(b.id)) continue
    const row = { uid: nextUid(), ref: { name: b.name || 'Container', unsupported: { kind: 'item', container: { capacity: 0, ignored: 0, extradimensional: b.extradimensional } } }, qty: 1, bucket: null }
    rows.push(row)
    pairs.set(b.id, row.uid)
    keep(row.ref.name)
  }
  for (const row of rows) if (row.bucket && pairs.has(row.bucket)) row.in = pairs.get(row.bucket)
  // The container says whether it is worn on the back (`backpack`): worn, it ignores its first Bulk (Player Core, "Bulk", #914).
  for (const b of buckets) {
    if (!b.backpack) continue
    const row = rows.find((x) => x.uid === pairs.get(b.id))
    if (row) row.worn = true
  }
  // A container the export names and the rules don't have still holds what was in it.
  for (const b of buckets) {
    const row = rows.find((x) => x.uid === pairs.get(b.id))
    if (!row?.ref.unsupported || row.ref.unsupported.container) continue
    row.ref = { ...row.ref, unsupported: { ...row.ref.unsupported, container: { capacity: 0, ignored: 0, extradimensional: b.extradimensional } } }
  }

  /* ---------- stored, with the nickname a weapon's label isn't ---------- */
  const items = rows.map((row) => ({
    uid: row.uid, item: row.ref, qty: row.qty, in: row.in ?? null,
    ...(row.worn ? { worn: true } : {}), ...(row.held ? { held: row.held } : {}), ...(row.invested ? { invested: true } : {}),
    ...(row.runes ? { runes: row.runes } : {}), ...(row.scrollName ? { nickname: row.scrollName } : {}),
  }))
  reading.c = { ...reading.c, inventory: { items, money: cleanCoins(build.money || {}) } }
  // A weapon's `display` that isn't the label Pathbuilder makes is the nickname (#676).
  const displayed = new Map(rows.filter((row) => row.display).map((row) => [row.uid, row.display]))
  if (displayed.size) {
    const from = reading.view
    for (const g of from.gear) {
      const shown = displayed.get(g.uid)?.replace(/ \(2h\)$/, '')
      if (!shown || !g.entry || shown === pathbuilderLabel({ ...g, qty: g.qty ?? 1 }, from.runesOn(g.uid), 'weapon')) continue
      reading.c = { ...reading.c, inventory: { ...reading.c.inventory, items: reading.c.inventory.items.map((it) => (it.uid === g.uid ? { ...it, nickname: shown } : it)) } }
    }
  }
  return { kept, lost, runesLost }
}
