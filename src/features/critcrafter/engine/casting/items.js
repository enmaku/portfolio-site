// Spellcasting sources that run on charges or uses: staves, wands, items with spells attached, and the player's own. A published
// staff's or wand's spells come from its entry; spells chosen for an item are kept on it (`spells` of the stored item).
//
// GM Core, "Staves" and "Wands": a staff is prepared, and its spells cast, by someone with them on their spell list; it has charges
// equal to the rank of the highest spell slot, a spell costs its rank in charges and a cantrip none; a wand casts once a day.
import { castersOf, perDay, pickSlotId } from './casters.js'
import { traditionsOf, spellRank } from './spells.js'

const parsed = new WeakMap()
const LINE = /<li>\s*(?:<p>)?\s*<strong>(Cantrips?|(\d+)(?:st|nd|rd|th))<\/strong>(.*?)<\/li>/gs
const LINK = /data-ref="Compendium\.pf2e\.spells-srd\.Item\.([^"]+)"/g

/** A published staff's spells as [{ id, name, rank }], 0 for a cantrip. The packs give them only in its text, one line a rank. */
export function staffSpells(book, entry) {
  if (!parsed.has(entry)) {
    const byName = new Map(book.list('spell').map((s) => [s.name, s.id]))
    const text = entry.description || ''
    let spells = [...text.matchAll(LINE)].flatMap(([, , rank, links]) => [...links.matchAll(LINK)]
      .filter((m) => byName.has(m[1])).map((m) => ({ id: byName.get(m[1]), name: m[1], rank: Number(rank || 0) })))
    // A relic that "functions as" another staff names it and lists nothing.
    const as = !spells.length && text.match(/functions as a[^<]*(?:<[^a][^>]*>)*<a data-ref="Compendium\.pf2e\.equipment-srd\.Item\.([^"]+)"/)?.[1]
    const other = as && book.list('equipment').find((e) => e.name === as)
    if (other) spells = staffSpells(book, other)
    parsed.set(entry, spells)
  }
  return parsed.get(entry)
}

const trait = (entry, t) => !!entry?.system.traits?.value?.includes(t)

/**
 * What an item casts, or null when it is no staff or wand: { kind: 'staff'|'wand', attached, tradition, charges, spells, choose }.
 * `tradition` and `charges` are set only where the player chose the spells; `choose` is the rank of the spell an empty wand takes.
 */
export function magicOf(book, stored, entry) {
  const saved = stored.spells
  const blank = entry && trait(entry, 'wand') && !entry.system.spell
  const choose = blank ? Number(entry.id.match(/-(\d+)(?:st|nd|rd|th)-rank-spell$/)?.[1]) || null : null
  if (saved && (saved.kind === 'staff' || saved.kind === 'wand')) {
    const spells = saved.spells.map(({ spell, rank }) => ({ id: spell.id, name: spell.name, rank }))
    return { kind: saved.kind, attached: !!saved.attached, tradition: saved.tradition || null, charges: saved.charges || null, spells, choose }
  }
  if (!entry) return null
  const own = (kind, spells) => ({ kind, attached: false, tradition: null, charges: null, spells, choose })
  if (trait(entry, 'staff')) return own('staff', staffSpells(book, entry))
  if (!trait(entry, 'wand')) return null
  const s = entry.system.spell
  return own('wand', s ? [{ id: s.uuid, name: s.name, rank: s.rank }] : [])
}

/** The traditions the character casts with slots or cantrips, and the rank of the highest slot (0 with none). */
function castingPower(build, level) {
  const traditions = new Set()
  let top = 0
  for (const caster of castersOf(build, level)) {
    if (caster.tradition) traditions.add(caster.tradition)
    const day = perDay(caster, level)
    const prefix = `spell-slots:${caster.key}:`
    const ranks = { ...day.slots }
    for (const [r, n] of Object.entries(day.curriculum)) ranks[r] = (ranks[r] || 0) + n
    for (const m of build.character.modifiers) if (m.stat.startsWith(prefix)) ranks[m.stat.slice(prefix.length)] = (ranks[m.stat.slice(prefix.length)] || 0) + m.amount
    for (const [r, n] of Object.entries(ranks)) if (n > 0) top = Math.max(top, Number(r))
  }
  return { traditions, top }
}

function whyNot(book, g, magic, traditions) {
  if (!magic.spells.length) return 'No spells yet'
  if (!g.carried) return 'Not carried'
  if (magic.tradition) return traditions.has(magic.tradition) ? '' : `You don’t cast ${magic.tradition} spells`
  return magic.spells.some((s) => listed(book, s, traditions)) ? '' : 'You don’t cast spells on its list'
}
const listed = (book, spell, traditions) => !book.get(spell.id) || traditionsOf(book.get(spell.id)).some((t) => traditions.has(t))
const byRank = (spells) => [...spells].sort((a, b) => a.rank - b.rank)

function offList(book, spells, tradition) {
  return spells.filter((s) => !listed(book, s, new Set([tradition]))).map((s) => `${s.name} is not on the ${tradition} list`)
}

/**
 * { items: { uid: magic with `why` }, sources }: what each item casts and why it gives no source ('' when it does), and the
 * sources in the order they are shown, without their charges: each staff, one section for all wands, the player's own.
 */
export function itemCasting(build, level = build.level) {
  const { book, character } = build
  // Worked out once, and only where something casts.
  let found = null
  const power = () => (found ??= castingPower(build, level))
  const stored = new Map(character.inventory.items.map((it) => [it.uid, it]))
  const items = {}
  const staves = []
  const wands = []
  for (const g of build.gear) {
    const magic = magicOf(book, stored.get(g.uid), g.entry)
    if (!magic) continue
    const { traditions, top } = power()
    const why = whyNot(book, g, magic, traditions)
    items[g.uid] = { ...magic, why }
    if (why) continue
    const name = g.nickname || g.name
    const own = magic.tradition ? [magic.tradition] : [...traditions].filter((t) => magic.spells.some((s) => book.get(s.id) && traditionsOf(book.get(s.id)).includes(t)))
    const flags = magic.tradition ? offList(book, magic.spells, magic.tradition)
      : magic.spells.filter((s) => !listed(book, s, traditions)).map((s) => `${s.name} is not on your spell list`)
    const key = `item:${g.uid}`
    if (magic.kind === 'wand') {
      wands.push(...magic.spells.slice(0, 1).map((s) => ({ ...s, key, uid: g.uid, item: name, tradition: own.join(', '), issues: flags })))
      continue
    }
    const high = magic.spells.filter((s) => s.rank > top).map((s) => `${s.name} (rank ${s.rank}) is above your highest slot rank`)
    staves.push({
      key, kind: 'staff', uid: g.uid, name, tradition: own.join(', '), attached: magic.attached, spells: byRank(magic.spells), issues: [...new Set([...flags, ...high])],
      base: magic.charges ? { label: 'Set on the item', value: magic.charges } : { label: 'Highest spell slot rank', value: top },
    })
  }
  // Staff Nexus: the thesis's own staff, and the spells expended at daily preparations as charges of any staff.
  const sources = [...staves]
  for (const caster of castersOf(build, level)) {
    for (const pick of (caster.picks || []).filter((p) => p.staff)) {
      const spells = caster.picked[pick.id].map((r) => ({ id: r.id, name: r.name, rank: book.get(r.id) ? spellRank(book.get(r.id)) : 0 }))
      sources.unshift({
        key: pickSlotId(pick, caster.key), kind: 'nexus', name: pick.staff.name, tradition: caster.tradition, ability: caster.ability, spells: byRank(spells), issues: [],
        base: { label: 'Charges it holds by itself', value: 0 },
      })
      const count = pick.staff.expend.filter((x) => level >= x.level).at(-1).spells
      // As many spells as that, of the highest ranks there are slots for.
      const day = Object.entries(perDay(caster, level).slots).flatMap(([rank, n]) => Array(n).fill(Number(rank))).sort((a, b) => b - a)
      const most = day.slice(0, count).reduce((t, r) => t + r, 0)
      for (const s of sources) if (s.kind === 'staff' || s.kind === 'nexus') s.expend = { spells: count, most }
    }
  }
  if (wands.length) {
    sources.push({ key: 'wands', kind: 'wands', name: 'Wands', tradition: [...new Set(wands.flatMap((w) => w.tradition.split(', ')))].join(', '), spells: wands, issues: [...new Set(wands.flatMap((w) => w.issues))] })
  }
  for (const s of character.spellcasting.sources) {
    if (s.kind !== 'custom' || (s.type !== 'charges' && s.type !== 'uses')) continue
    const spells = (s.spells || []).map(({ spell, rank }, index) => ({ id: spell.id, name: spell.name, rank, index }))
    sources.push({
      key: s.key, kind: 'custom', type: s.type, name: s.name, tradition: s.tradition, ability: s.ability, spells: byRank(spells), issues: offList(book, spells, s.tradition),
      base: { label: 'Added by you', value: s.charges || 1 },
    })
  }
  return { items, sources }
}
