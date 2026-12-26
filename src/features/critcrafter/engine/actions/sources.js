// Spellcasting sources of the player's own, the spells chosen for an item, and what is spent of a source's charges. Only the
// player's own sources can be changed or deleted: what the rules give (a class, an archetype, a staff or wand) follows them.
//   addSource { name, kind: 'prepared'|'spontaneous'|'charges'|'uses', tradition, ability, charges? }
//   updateSource { source, name, tradition, ability, charges? }     the kind is fixed once added
//   deleteSource { source }
//   addSourceSpell { source, spell, rank? } / removeSourceSpell { source, index }     charges and uses sources
//   setSourceSlots { source, rank, count }                                            prepared and spontaneous sources
//   setItemSpells { uid, spells: null | { kind: 'staff'|'wand', attached?, tradition?, charges?, spells: [{ spell, rank? }] } }
//   setStaffExtra { source, extra }  table state: a staff's charges from expended spells (Staff Nexus), until the next night
//   useCharges { source, used }      table state: how many charges or uses are spent; `item:<uid>` for a staff or a wand
import { spellRef, spellRank } from '../casting/spells.js'
import { sourceOf } from '../casting/casters.js'
import { omit } from '../omit.js'

const KINDS = ['prepared', 'spontaneous', 'charges', 'uses']
const charged = (type) => type === 'charges' || type === 'uses'
const count = (n) => Math.max(1, Math.trunc(Number(n)) || 1)

function own(character, key) {
  const found = sourceOf(character, key)
  if (found?.kind !== 'custom') throw new Error(`"${key}" is not a source of your own`)
  return found
}
function spell(view, id, rank) {
  const entry = view.book.get(id)
  if (!entry) throw new Error(`No spell ${id} in the rules`)
  return { spell: spellRef(entry), rank: rank ?? spellRank(entry) }
}
const withSources = (character, sources) => ({ ...character, spellcasting: { ...character.spellcasting, sources: [...sources].sort((a, b) => (a.key < b.key ? -1 : 1)) } })
const replace = (character, next) => withSources(character, [...character.spellcasting.sources.filter((s) => s.key !== next.key), next])

export function addSource(character, { name, kind, tradition, ability, charges }) {
  if (!KINDS.includes(kind)) throw new Error(`addSource: no kind "${kind}"`)
  const taken = character.spellcasting.sources.map((s) => Number(s.key.match(/^custom:(\d+)$/)?.[1] || 0))
  const source = { key: `custom:${Math.max(0, ...taken) + 1}`, kind: 'custom', name: name.trim(), type: kind, tradition, ability, ...(charged(kind) && { charges: count(charges) }) }
  return { character: replace(character, source), label: `Add ${source.name}` }
}

export function updateSource(character, { source, name, tradition, ability, charges }) {
  const had = own(character, source)
  const next = { ...had, name: name.trim(), tradition, ability, ...(charged(had.type) && { charges: count(charges) }) }
  return { character: replace(character, next), label: `Change ${next.name}` }
}

export function deleteSource(character, { source }) {
  const had = own(character, source)
  const next = withSources(character, character.spellcasting.sources.filter((s) => s.key !== source))
  const about = [`spell-slots:${source}:`, `charges:${source}`]
  return {
    character: {
      ...next,
      modifiers: character.modifiers.filter((m) => !(m.stat.startsWith(about[0]) || m.stat === about[1])),
      table: { ...character.table, casting: omit(character.table.casting || {}, source) },
    },
    label: `Delete ${had.name}`,
  }
}

export function addSourceSpell(character, { source, spell: id, rank }, view) {
  const had = own(character, source)
  const added = spell(view, id, rank)
  if (had.spells?.some((s) => s.spell.id === id && s.rank === added.rank)) return { character, label: '' }
  return { character: replace(character, { ...had, spells: [...(had.spells || []), added] }), label: `Add ${added.spell.name} to ${had.name}` }
}

export function removeSourceSpell(character, { source, index }) {
  const had = own(character, source)
  const gone = had.spells?.[index]
  if (!gone) return { character, label: '' }
  const spells = had.spells.filter((_, i) => i !== index)
  return { character: replace(character, spells.length ? { ...had, spells } : omit(had, 'spells')), label: `Delete ${gone.spell.name} from ${had.name}` }
}

export function setSourceSlots(character, { source, rank, count: n }) {
  const had = own(character, source)
  const slots = { ...had.slots, [rank]: Math.max(0, Math.trunc(n) || 0) }
  if (!slots[rank]) delete slots[rank]
  return { character: replace(character, Object.keys(slots).length ? { ...had, slots } : omit(had, 'slots')), label: `${had.name} rank ${rank} slots: ${slots[rank] || 0}` }
}

export function setItemSpells(character, { uid, spells }, view) {
  const found = character.inventory.items.find((it) => it.uid === uid)
  if (!found) throw new Error(`setItemSpells: no item "${uid}"`)
  let next = omit(found, 'spells')
  if (spells?.spells.length) {
    const { kind, attached, tradition, charges } = spells
    const list = spells.spells.map((s) => spell(view, s.spell, s.rank))
    next = {
      ...next,
      spells: {
        kind, ...(attached && { attached: true }), ...(tradition && { tradition }),
        ...(kind === 'staff' && charges && { charges: count(charges) }), spells: kind === 'wand' ? list.slice(0, 1) : list,
      },
    }
  }
  const items = character.inventory.items.map((it) => (it === found ? next : it))
  const name = found.nickname || found.item.name
  return { character: { ...character, inventory: { ...character.inventory, items } }, label: next.spells ? `Set the spells of ${name}` : `Remove the spells of ${name}` }
}

/** Staff Nexus: the charges a staff has from the spells expended at today's preparations. */
export function setStaffExtra(character, { source, extra }, view) {
  const stat = view.sheet.stats[`charges:${source}`]
  if (!stat) throw new Error(`No charges on "${source}"`)
  const n = Math.max(0, Math.trunc(Number(extra)) || 0)
  const casting = { ...character.table.casting, [source]: { ...omit(character.table.casting?.[source] || {}, 'extra'), ...(n && { extra: n }) } }
  if (!Object.keys(casting[source]).length) delete casting[source]
  return { character: { ...character, table: { ...character.table, casting } }, label: `${stat.label}: ${n} from expended spells` }
}

export function useCharges(character, { source, used }, view) {
  const stat = view.sheet.stats[`charges:${source}`]
  if (!stat) throw new Error(`No charges on "${source}"`)
  const n = Math.max(0, Math.min(Math.trunc(used) || 0, stat.value))
  const rest = omit(character.table.casting?.[source] || {}, 'charges')
  const casting = { ...character.table.casting, [source]: { ...rest, ...(n && { charges: n }) } }
  if (!Object.keys(casting[source]).length) delete casting[source]
  return { character: { ...character, table: { ...character.table, casting } }, label: `${stat.label}: ${n} used` }
}
