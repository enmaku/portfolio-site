// A character written as a Pathbuilder export, `{ success, build }`, with only the fields Pathbuilder writes, and what that
// format leaves out (`out`) or simplifies (`alt`). Shapes from real exports (research/pathbuilder-probe-captures and
// docs/critcrafter/fixtures/pathbuilder-exports); Pathbuilder's own faults (stale armor names and ABP bonuses, "Invested" on
// everything, rune resistances of unworn armor) are not repeated. Spellcasting is in spells.js, pets
// in pets.js.
import { View } from '../view.js'
import { gearAt } from '../numbers/stats/index.js'
import { boostGroups, taken } from '../build/boostGroups.js'
import { ATTRIBUTES, ATTRIBUTE_LABEL, SKILLS, capital, isLore, signed, skillName, words } from '../text/labels.js'
import { isEquipped, NOT_CARRIED, shownName } from '../gear/inventory.js'
import { isHandwraps, RUNESTONE } from '../gear/runes.js'
import { traitValue } from '../gear/items.js'
import { abpAt } from '../abp.js'
import { parseStatKey } from '../statKeys.js'
import { writeSpells } from './spells.js'
import { writePets } from './write-pets.js'

const SIZES = { tiny: [0, 'Tiny'], sm: [1, 'Small'], med: [2, 'Medium'], lg: [3, 'Large'] }
const STRIKING = ['', 'striking', 'greaterStriking', 'majorStriking']
const RESILIENT = ['', 'resilient', 'greaterResilient', 'majorResilient']
const STRIKING_LABEL = ['', 'Striking', 'Striking (Greater)', 'Striking (Major)']
const RESILIENT_LABEL = ['', 'Armor Resilient', 'Armor Resilient (Greater)', 'Armor Resilient (Major)']
const SENSES = { 'low-light-vision': 'Low-Light Vision', scent: 'Imprecise Scent' }
const BONUS = { item: 'Item Bonus', status: 'Status Bonus', circumstance: 'Circumstance Bonus', untyped: 'Untyped Bonus', potency: 'Potency Bonus' }
const AC_KEYS = ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Unarmored']
const MODIFICATION = /-innovation-modification$/

const counting = (stat) => (stat?.lines || []).filter((l) => !l.struck)
const sum = (lines) => lines.reduce((t, l) => t + l.value, 0)
const rankOf = (rank) => (rank || 0) * 2
const out = (name, note) => ({ kind: 'out', name, note })
const alt = (name, note) => ({ kind: 'alt', name, note })

// --- runes -----------------------------------------------------------------

/** A property rune as Pathbuilder names it: "Flaming (Greater)", "Energy Resistant (Greater) - Cold". */
function runeLabel(rune) {
  const name = rune.entry?.name || rune.ref.name
  const type = rune.ref.selections?.damageType
  return type ? `${name.replace('Energy-Resistant', 'Energy Resistant')} - ${capital(type)}` : name
}
const activeFirst = (runes) => [...runes].sort((a, b) => (b.status === 'active') - (a.status === 'active'))
/** The stored property runes, active first. A specific item's own come with its name. */
const writtenRunes = (runes) => activeFirst((runes?.property || []).filter((r) => r.index !== null || runes.via)).map(runeLabel)

/** The label Pathbuilder makes for a weapon or armor without a nickname. Read back on import to tell a nickname apart. */
export function pathbuilderLabel(g, runes, host) {
  const { potency = 0, striking = 0, resilient = 0 } = runes?.counts || {}
  const named = (runes?.property || []).filter((r) => r.status === 'active' && r.index !== null).map(runeLabel)
  const parts = [potency && `+${potency}`, host === 'weapon' ? STRIKING_LABEL[striking] : RESILIENT_LABEL[resilient], ...named, g.material?.material?.name, g.name]
  const more = `${g.qty > 1 ? ` (x${g.qty})` : ''}${host === 'weapon' && g.held === 2 && traitValue(g.entry, 'two-hand') ? ' (2h)' : ''}`
  return parts.filter(Boolean).join(' ') + more
}

// --- weapons, armor, the rest ------------------------------------------------

/** "1d6 Fire", "+1 Acid", "1d6 Persistent Bleed" */
const extraText = (x) => [x.number && x.faces ? `${x.number}d${x.faces}${x.bonus ? signed(x.bonus) : ''}` : signed(x.bonus || 0), x.category && capital(x.category), capital(x.type || '')].filter(Boolean).join(' ')

/** The weapons as rows. `numbers` is a view in which every weapon is carried, so that one set aside still has its numbers. */
function weaponRows(view, numbers, innovation, written) {
  const actor = numbers.build.at(view.level)
  const { stats } = numbers.sheet
  const modified = (uid) => view.character.modifiers.some((m) => m.stat === `strike:${uid}` || m.stat === `strike-damage:${uid}`)
  return gearAt(numbers.build, actor)
    .filter((g) => g.kind === 'weapon' && !isHandwraps(g.entry) && stats[`strike:${g.uid}`])
    // An attack that isn't an item is listed when the character has it for good; the fist only when something is on it.
    .filter((g) => !g.granted || (!g.situational && (g.uid !== 'unarmed:fist' || !!g.etched?.via || modified(g.uid))))
    .map((g) => {
      written.add(g.uid)
      const dealt = stats[`strike-damage:${g.uid}`]
      const own = g.granted ? null : view.runesOn(g.uid)
      // Runes lent by handwraps or doubling rings are on the Strike, not on the item.
      const runes = g.etched?.via ? g.etched : own
      const { potency = 0, striking = 0 } = runes?.counts || (actor.abp ? { potency: actor.abp.attack, striking: actor.abp.dice - 1 } : {})
      const { category, damage } = g.entry.system
      return {
        name: g.name, qty: g.qty ?? 1, prof: category, die: dealt?.damage.faces ? `d${dealt.damage.faces}` : damage.die || `d${damage.dice || 1}`,
        pot: potency, str: STRIKING[striking] || '', mat: null,
        display: g.nickname || pathbuilderLabel({ ...g, qty: g.qty ?? 1 }, runes, 'weapon'), runes: writtenRunes(runes),
        damageType: (damage.damageType || '').charAt(0).toUpperCase(),
        attack: stats[`strike:${g.uid}`].value,
        // A blowgun's plain 1 is its die ("d1"), not a bonus.
        damageBonus: sum(counting(dealt).filter((l) => l.type !== 'base')), extraDamage: (dealt?.damage.extra || []).map(extraText),
        increasedDice: false, isInventor: !!g.id && g.id === innovation, grade: '',
      }
    })
}

function armorRows(view) {
  const wearing = view.gear.filter((g) => g.kind === 'armor' || g.kind === 'shield')
  const order = (g) => (g.kind === 'shield' ? 2 : g.worn ? 0 : 1)
  return [...wearing].sort((a, b) => order(a) - order(b)).map((g) => {
    const runes = view.runesOn(g.uid)
    const shield = g.kind === 'shield'
    const reinforcing = shield && runes?.counts.reinforcing
    return {
      name: g.name, qty: g.qty, prof: shield ? 'shield' : g.entry.system.category, pot: shield ? 0 : runes?.counts.potency || 0,
      res: shield ? '' : RESILIENT[runes?.counts.resilient || 0], mat: null,
      display: shield ? '' : pathbuilderLabel(g, runes, 'armor'), worn: shield ? isEquipped(g) : g.worn,
      runes: [...(reinforcing ? [`Reinforcing (${['Minor', 'Lesser', 'Moderate', 'Greater', 'Major', 'Supreme'][reinforcing - 1]})`] : []), ...(shield ? [] : writtenRunes(runes))],
      grade: '',
    }
  })
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const inEquipment = (g) => !['weapon', 'armor', 'shield'].includes(g.kind) || isHandwraps(g.entry)

/** A scroll nicknamed "Scroll of <Spell>" is written under that name, which the import reads back (#1047). */
const scrollName = (g) => (g.entry?.system?.traits?.value?.includes('scroll') && /^scroll of /i.test(g.nickname || '') ? g.nickname : null)

/** The other items as tuples `[name, qty, container?, "Invested"?]`, and Pathbuilder's containers: named buckets, one per item that holds things. */
function equipmentRows(gear) {
  const items = gear.filter(inEquipment)
  const holders = items.filter((g) => g.container)
  const ids = new Map(holders.map((g, i) => [g.uid, uuid(i + 1)]))
  const containers = Object.fromEntries(holders.map((g) => [ids.get(g.uid), {
    containerName: shownName(g), bagOfHolding: !!g.container.extradimensional, backpack: !g.container.extradimensional && g.container.ignored > 0, augmentations: false,
  }]))
  if (items.some((g) => g.in === NOT_CARRIED)) {
    ids.set(NOT_CARRIED, uuid(0))
    containers[uuid(0)] = { containerName: 'Not carried', bagOfHolding: false, backpack: false, augmentations: false }
  }
  // Pathbuilder has one row for an item in one place, with its quantity.
  const rows = new Map()
  for (const g of items) {
    const name = scrollName(g) || g.name
    const rest = [...(ids.has(g.in) ? [ids.get(g.in)] : []), ...(g.invested && g.investable ? ['Invested'] : [])]
    const key = JSON.stringify([name, rest, g.container ? g.uid : null])
    const row = rows.get(key)
    if (row) row[1] += g.qty
    else rows.set(key, [name, g.qty, ...rest])
  }
  return { equipment: [...rows.values()], equipmentContainers: containers }
}

// --- feats and features --------------------------------------------------------

const SLOT_TYPES = { class: 'Class Feat', skill: 'Skill Feat', general: 'General Feat', ancestry: 'Ancestry Feat', archetype: 'Archetype Feat' }

/** The one answer of a feat's own choice, as Pathbuilder writes it beside the name. A Lore is named elsewhere. */
function optionOf(entry, names) {
  const labels = Object.values(entry.labels).filter((l) => typeof l === 'string' && !names.has(l) && !/ lore$/i.test(l))
  return labels.length === 1 ? labels[0] : null
}

function featRows(view) {
  const { build, level } = view
  const entries = build.inPlay(level)
  const names = new Set(entries.map((e) => e.entry.name))
  const byHome = new Map(entries.map((e) => [e.home, e]))
  const ancestry = entries.find((e) => e.entry.category === 'ancestry')?.entry.name
  const cls = entries.find((e) => e.entry.category === 'class')?.entry.name
  const rows = new Map() // entry instance -> row

  /** The label and type of the slot a feat was picked for, or null for one that came by itself. */
  const placeOf = (e) => {
    const slot = build.bySlot.get(e.home)
    if (!slot) return null
    if (e.home === 'heritage') return { type: 'Heritage', label: 'Heritage Feat' }
    if (slot.daily) {
      const feature = entries.find((x) => x.entry.id.split(':')[1] === slot.id.split(':')[1])
      return { type: `${cls} Feat`, label: feature?.entry.name || slot.label }
    }
    if (slot.id.startsWith('granted:')) {
      let above = e.parent
      while (above && !['feat', 'heritage'].includes(above.entry.category)) above = above.parent
      const parent = above && placeOf(above)
      if (parent) return { type: SLOT_TYPES[slot.category] || 'Class Feat', label: `${above.entry.name} ${SLOT_TYPES[slot.category] || 'Class Feat'}${parent.label}`, parent: above, under: parent.label }
      // A feature's own feats are named after it: "Evolution Feat 1", of type "Summoner Evolution Feat".
      return e.parent ? { type: / Feat$/.test(e.parent.entry.name) ? `${cls} ${e.parent.entry.name}` : SLOT_TYPES[slot.category] || 'Class Feat', label: `${e.parent.entry.name} ${slot.level}` } : null
    }
    if (slot.id.startsWith('ancestry-paragon-')) return { type: 'Ancestry Feat', label: `Ancestry Paragon ${slot.level}` }
    if (slot.id.startsWith('archetype-')) return { type: 'Archetype Feat', label: `Free Archetype ${slot.level}` }
    const from = { class: cls, ancestry, skill: 'Skill', general: 'General' }[slot.category]
    return from ? { type: SLOT_TYPES[slot.category], label: `${from} Feat ${slot.level}` } : null
  }

  for (const e of entries) {
    if (e.entry.category !== 'feat' && e.home !== 'heritage') continue
    const at = placeOf(e)
    const option = optionOf(e, names)
    if (!at) { rows.set(e, [e.entry.name, option, 'Awarded Feat', e.level]); continue }
    const slotLevel = build.bySlot.get(e.home).level
    rows.set(e, [e.entry.name, option, at.type, at.type === 'Heritage' ? 1 : slotLevel, at.label, at.parent ? 'childChoice' : 'standardChoice', at.under || null])
    const above = at.parent && rows.get(byHome.get(at.parent.home))
    if (above?.length === 7) above[5] = 'parentChoice'
  }
  // A pick the rules don't have is kept by its name.
  for (const [id, stored] of Object.entries(view.character.slots)) {
    const slot = build.bySlot.get(id)
    if (!stored.value?.unsupported || !slot || slot.dormant || slot.level > level || !SLOT_TYPES[slot.category]) continue
    rows.set(id, [stored.value.name, null, SLOT_TYPES[slot.category], slot.level])
  }
  return [...rows.values()]
}

/** Features, the options chosen inside them, senses and the deity, by name. */
function specialNames(view, deity) {
  const found = []
  for (const e of view.build.inPlay(view.level)) {
    if (['classFeature', 'ancestryFeature', 'heritage'].includes(e.entry.category) && !MODIFICATION.test(tagOf(e.entry))) found.push(e.entry.name.replace(/ \((?!.*Doctrine)[A-Z][a-z]+\)$/, ''))
    if (e.entry.category !== 'feat') found.push(...Object.values(e.labels).filter((l) => typeof l === 'string'))
  }
  for (const s of view.sheet.senses) found.push(SENSES[s.type] || s.label.split(' ').map(capital).join(' '))
  if (deity) found.push(deity)
  return [...new Set(found)]
}
const tagOf = (entry) => (entry.system.traits?.otherTags || []).find((t) => MODIFICATION.test(t)) || ''
/** Weapon and armor innovation modifications (Guns & Gears): initial at 1, breakthrough at 7, revolutionary at 15. */
const inventorMods = (view) => view.build.inPlay(view.level).filter((e) => tagOf(e.entry)).map((e) => ({
  ref: `${e.level < 7 ? 'Initial' : e.level < 15 ? 'Breakthrough' : 'Revolutionary'} Modification`, selection: e.entry.name, level: e.level,
}))

// --- numbers ------------------------------------------------------------------

function abilities(view, actor) {
  const breakdown = { ancestryFree: [], ancestryBoosts: [], ancestryFlaws: [], backgroundBoosts: [], classBoosts: [], mapLevelledBoosts: {} }
  const named = (list) => list.map((a) => ATTRIBUTE_LABEL[a])
  for (const slot of view.build.slots.filter((s) => s.kind === 'boosts' && s.level <= view.level)) {
    const value = view.character.slots[slot.id]?.value || {}
    const groups = boostGroups(view.build, slot, value)
    for (const g of groups) {
      const picked = named(taken(g, value, groups))
      breakdown.ancestryFlaws.push(...named(g.flaws))
      if (g.key === 'ancestry') { breakdown.ancestryBoosts.push(...named(g.fixed)); breakdown.ancestryFree.push(...picked) }
      if (g.key.startsWith('background')) breakdown.backgroundBoosts.push(...named(g.fixed), ...picked)
      if (g.key === 'class') breakdown.classBoosts.push(...named(g.fixed), ...picked)
      if (g.key === 'free' && picked.length) breakdown.mapLevelledBoosts[slot.level] = picked
    }
  }
  const scores = Object.fromEntries(ATTRIBUTES.map((k) => [k, 10 + 2 * actor.attributes[k].modifier + (actor.attributes[k].partial ? 1 : 0)]))
  return { ...scores, breakdown }
}

/** The bonuses Pathbuilder keeps by the name of what they are on. */
function bonuses(view, stats) {
  const mods = {}
  const add = (key, lines) => {
    for (const l of lines) {
      // Pathbuilder leaves the armor's check penalty to the reader.
      if (!BONUS[l.type] || (l.type === 'untyped' && !l.custom && /check penalty/.test(l.label))) continue
      const at = (mods[key] ??= {})
      at[BONUS[l.type]] = (at[BONUS[l.type]] || 0) + l.value
    }
  }
  add('Perception', counting(stats.perception))
  for (const save of ['fortitude', 'reflex', 'will']) add(capital(save), counting(stats[`save:${save}`]))
  for (const [key, s] of Object.entries(stats)) {
    if (!key.startsWith('skill:')) continue
    const id = key.slice(6)
    add(isLore(id) ? `Lore: ${id.slice(5)}` : skillName(id), counting(s))
  }
  const onAc = view.character.modifiers.find((m) => m.stat === 'ac')
  if (onAc) for (const key of AC_KEYS) add(key, [{ type: 'untyped', value: onAc.amount, custom: true }])
  const potency = view.character.variants.abp ? abpAt(view.level).attack : 0
  if (potency) add('Kineticist Impulse Attack', [{ type: 'potency', value: potency }])
  return Object.fromEntries(Object.entries(mods).map(([key, types]) => [key, Object.fromEntries(Object.entries(types).filter(([, v]) => v))]).filter(([, types]) => Object.keys(types).length))
}

function hitPoints(view, actor, stats) {
  const entry = (category) => view.build.entries.find((e) => e.entry.category === category)?.entry
  const ancestryhp = actor.data.system.attributes.ancestryhp ?? entry('ancestry')?.system.hp ?? 0
  const classhp = entry('class')?.system.hp ?? 0
  const rest = (stats.hp?.value || 0) - ancestryhp - (classhp + actor.attributes.con.modifier) * view.level
  // Toughness and its like add the level: Pathbuilder keeps those per level.
  const perLevel = counting(stats.hp).filter((l) => !['base', 'ability'].includes(l.type) && !l.custom && (l.label === 'Toughness' || (view.level > 1 && l.value === view.level))).length
  return { ancestryhp, classhp, bonushp: rest - perLevel * view.level, bonushpPerLevel: perLevel }
}

function speeds(view, stats) {
  const lines = counting(stats.speed)
  const gear = view.gear.filter((g) => g.kind === 'armor' || g.kind === 'shield').map(shownName)
  const speed = lines.find((l) => l.type === 'base')?.value || 0
  // Armor's and a shield's penalties are the reader's to take off.
  return { speed, speedBonus: sum(lines.filter((l) => l.type !== 'base' && !(l.type === 'untyped' && !l.custom && l.value < 0 && gear.includes(l.label)))) }
}

function armorClass(view, stats) {
  const lines = counting(stats.ac).filter((l) => !l.custom)
  const of = (...types) => sum(lines.filter((l) => types.includes(l.type)))
  const shield = view.gear.find((g) => g.kind === 'shield' && isEquipped(g))
  return {
    acProfBonus: of('proficiency', 'level'), acAbilityBonus: of('ability'), acItemBonus: of('item', 'potency'), acTotal: sum(lines),
    shieldBonus: shield ? String(shield.entry.system.acBonus || 0) : null,
  }
}

/** Weapons known better than their category. */
function specificProficiencies(view, weapons) {
  const found = { trained: [], expert: [], master: [], legendary: [] }
  const ids = new Map(view.gear.filter((g) => g.kind === 'weapon').map((g) => [g.name, g.id]))
  for (const w of weapons) {
    const id = ids.get(w.name)
    const rank = id && view.rankWith(id)?.rank
    const bucket = Object.keys(found)[rank - 1]
    if (bucket && rank > (view.sheet.proficiencies.attacks[w.prof] ?? 0) && !found[bucket].includes(w.name)) found[bucket].push(w.name)
  }
  return found
}

function resistances(view) {
  // One from a rune has only its label.
  const found = new Map(view.sheet.defences.resistances.map((r) => [r.type || r.label.toLowerCase(), r]))
  for (const m of view.character.modifiers) {
    const key = parseStatKey(m.stat)
    if (key?.stat !== 'resistance' || key.pet) continue
    found.set(key.of, { type: key.of, value: (found.get(key.of)?.value || 0) + m.amount })
  }
  return [...found].filter(([, r]) => r.value > 0).map(([type, r]) => `${type.replaceAll('-', ' ')} ${r.value}${r.exceptions?.length ? ` (except ${r.exceptions.join(', ')})` : ''}`)
}

// --- what is lost --------------------------------------------------------------

// The stats a custom modifier has a place for. Speed is the land Speed only.
const PLACED = ['hp', 'ac', 'perception', 'speed', 'save', 'skill', 'strike', 'strike-damage', 'resistance', 'spell-slots', 'focus-pool']

function lost(view, weapons, written, stats) {
  const { character } = view
  const found = []
  const { variants } = character
  if (variants.noBulkTracking) found.push(out('No bulk tracking', 'House rule'))
  if (variants.weightlessCoins) found.push(out('Weightless coins', 'House rule'))
  if (variants.proficiencyWithoutLevel && (variants.untrainedPenalty ?? -2) === -2) found.push(out('Untrained −2', 'Proficiency without level'))
  for (const s of view.plan) if (s.dormant && s.value !== undefined && s.text) found.push(out(s.text, 'Dormant pick'))

  const byUid = new Map(view.gear.map((g) => [g.uid, g]))
  for (const g of view.gear) {
    const weapon = g.kind === 'weapon' && !isHandwraps(g.entry)
    const gear = !inEquipment(g)
    if (g.nickname && !weapon && !g.container && !scrollName(g)) found.push(out(`“${g.nickname}”`, `Nickname of ${g.name}`))
    if (g.id === RUNESTONE && g.runes?.property?.length) found.push(out(shownName(g), 'The rune it holds'))
    if (g.material) {
      const what = `${g.material.material?.name || 'Material'} ${g.name}`
      found.push((weapon && !g.nickname) || g.kind === 'armor' ? alt(what, 'Material only in the item label') : out(what, 'Precious material'))
    }
    const holder = byUid.get(g.in)
    if (holder && !gear && g.container) found.push(alt(`${shownName(g)} in ${shownName(holder)}`, 'As two separate containers'))
    if (gear && (holder || g.in === NOT_CARRIED)) found.push(alt(shownName(g), holder ? `Listed without its place in ${shownName(holder)}` : 'Listed as carried'))
  }
  const wraps = view.gear.find((g) => isHandwraps(g.entry))
  const onWraps = wraps && view.runesOn(wraps.uid)
  if (onWraps && (onWraps.potency || onWraps.striking || onWraps.property.some((r) => r.index !== null)) && !weapons.some((w) => w.prof === 'unarmed' && (w.pot || w.str || w.runes.length))) found.push(out(shownName(wraps), 'Its runes'))

  for (const m of character.modifiers) {
    const key = parseStatKey(m.stat)
    const name = `${stats[m.stat]?.label || words(m.stat.replace(/^pet:[^:]+:/, '').replaceAll(':', ' '))} ${signed(m.amount)}`
    if (key?.pet) { found.push(out(name, 'Pet modifier')); continue }
    const attack = key?.stat === 'strike' || key?.stat === 'strike-damage'
    const placed = PLACED.includes(key?.stat) && !(key.stat === 'speed' && key.of) && (!attack || written.has(key.of))
    if (!placed) found.push(out(name, 'Custom modifier'))
    else if (m.note) found.push(alt(name, 'Without its note'))
  }
  return found
}

// --- the file -------------------------------------------------------------------

/** Pathbuilder writes a background's chosen skill or Lore in its parentheses ("Scholar (Arcana)", "Noble (Genealogy)"). */
function backgroundLabel(character, name) {
  const chosen = character.slots.background?.value?.selections || {}
  const pick = chosen.skill || Object.entries(chosen).find(([k]) => k === 'lore')?.[1] || Object.values(chosen).find((v) => typeof v === 'string' && v)
  if (!name || typeof pick !== 'string' || !pick) return name
  const label = pick.startsWith('lore:') ? pick.slice(5) : skillName(pick)
  return `${name} (${capital(label.replaceAll('-', ' '))})`
}

/**
 * @param {View} view a character without table state
 * @returns {{ file: { success: true, build: object }, losses: { kind: 'out'|'alt', name: string, note: string }[] }}
 */
export function writePathbuilder(view) {
  const { character, level, book } = view
  const numbers = new View({ ...character, inventory: { ...character.inventory, items: character.inventory.items.map((it) => (book.get(it.item.id)?.foundry?.type === 'weapon' ? { ...it, in: null } : it)) } }, book)
  const actor = view.build.at(level)
  const { sheet } = view
  const { stats } = sheet
  const named = (slot) => { const v = character.slots[slot]?.value; return v?.name || null }
  const details = character.details || {}
  const deity = view.deity?.name || details.deity || null
  const [size, sizeName] = SIZES[sheet.size] || SIZES.med
  const written = new Set() // uids of the attacks listed
  const weapons = weaponRows(view, numbers, view.build.inPlay(level).map((e) => e.selections?.weaponInnovation ?? e.selected?.weaponInnovation).find(Boolean), written)
  const languages = sheet.languages.map((l) => l.name || l.custom).filter(Boolean)
  const spells = writeSpells(view)
  const animals = writePets(view)
  const skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, rankOf(actor.skills[id])]))
  const { attacks, defenses } = sheet.proficiencies
  const classSlug = character.slots.class?.value?.id?.split(':')[1]
  const build = {
    name: character.name, class: named('class'), dualClass: null, level, xp: Number(details.xp) || 0,
    ancestry: named('ancestry'), heritage: named('heritage'), background: backgroundLabel(character, named('background')),
    alignment: 'N', gender: details.gender || 'Not set', age: details.age ? String(details.age) : 'Not set', deity: deity || 'Not set',
    size, sizeName, keyability: sheet.keyAttribute, languages: languages.length ? languages : ['None selected'],
    rituals: [...(character.spellcasting?.kept?.rituals || [])],
    resistances: resistances(view), inventorMods: [...inventorMods(view), ...animals.inventorMods], abilities: abilities(view, actor),
    attributes: { ...hitPoints(view, actor, stats), ...speeds(view, stats) },
    proficiencies: {
      classDC: rankOf(actor.data.system.proficiencies.classDCs[classSlug]?.rank ?? stats['class-dc']?.rank), perception: rankOf(stats.perception?.rank),
      ...Object.fromEntries(['fortitude', 'reflex', 'will'].map((s) => [s, rankOf(stats[`save:${s}`]?.rank)])),
      ...Object.fromEntries(['heavy', 'medium', 'light', 'unarmored'].map((k) => [k, rankOf(defenses[k])])),
      ...Object.fromEntries(['advanced', 'martial', 'simple', 'unarmed'].map((k) => [k, rankOf(attacks[k])])),
      ...spells.casting, ...skills, piloting: 0, computers: 0,
    },
    mods: bonuses(view, stats),
    feats: featRows(view),
    specials: [...new Set([...specialNames(view, deity), ...animals.specials])],
    lores: Object.entries(actor.skills).filter(([id]) => isLore(id)).map(([id, rank]) => [id.slice(5), rankOf(rank)]),
    ...(({ equipment, equipmentContainers }) => ({ equipmentContainers, equipment }))(equipmentRows(view.gear)),
    specificProficiencies: specificProficiencies(view, weapons),
    weapons,
    money: (({ cp = 0, sp = 0, gp = 0, pp = 0 }) => ({ cp, sp, gp, pp }))(character.inventory.money),
    armor: armorRows(view),
    spellCasters: spells.spellCasters, focusPoints: spells.focusPoints, focus: spells.focus, formula: [],
    acTotal: armorClass(view, stats),
    pets: animals.pets, familiars: animals.familiars,
  }
  return { file: JSON.parse(JSON.stringify({ success: true, build })), losses: [...lost(view, weapons, written, stats), ...spells.losses, ...animals.losses] }
}
