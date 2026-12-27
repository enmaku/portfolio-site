// Runes: what an item carries, how many property runes it has room for, which of them work, what they add and what they cost.
// An item stores `runes: { potency, striking | resilient, reinforcing, property: [ref] }`; a runestone holds one rune as property[0].
// Levels, prices, rarity and usage are read from the rules bundle. The effects aren't structured there: they are written out below.
import { abpAt } from '../abp.js'
import { isSpecific, traitValue, hasTrait } from './items.js'
import { costOf } from './value.js'

export const RUNESTONE = 'equipment:runestone'
export const ENERGY = ['acid', 'cold', 'electricity', 'fire', 'sonic']

const tiers = (first, ...more) => [null, first, ...more].map((s) => s && `equipment:${s}`)
/** The fundamental runes of each kind of item, by value (GM Core pp. 224-225). */
export const FUNDAMENTAL = {
  weapon: { potency: tiers('weapon-potency-1', 'weapon-potency-2', 'weapon-potency-3'), striking: tiers('striking', 'striking-greater', 'striking-major') },
  armor: { potency: tiers('armor-potency-1', 'armor-potency-2', 'armor-potency-3'), resilient: tiers('resilient', 'resilient-greater', 'resilient-major') },
  shield: { reinforcing: tiers(...['minor', 'lesser', 'moderate', 'greater', 'major', 'supreme'].map((t) => `reinforcing-rune-${t}`)) },
}
// GM Core p. 236, each Reinforcing Rune's text: Hardness and HP added, and the most each can reach.
export const REINFORCING = [null, [3, 44, 8, 64], [3, 52, 10, 80], [3, 64, 13, 104], [5, 80, 15, 120], [5, 84, 17, 136], [7, 108, 20, 160]]

// GM Core p. 224: the rules give all three striking tiers one opening sentence, naming the first tier's dice; each tier says its own.
const STRIKING_DICE = [null, 'two', 'three', 'four']
/** A striking rune's rule text for its value: two, three or four weapon damage dice. */
export const strikingText = (value) => (STRIKING_DICE[value] ? `A striking rune stores destructive magic in the weapon, increasing the weapon damage dice it deals to ${STRIKING_DICE[value]} instead of one.` : '')

// What property runes add, from each rune's GM Core text (pp. 224-236). The rest of what a rune does is prose.
const dice = (number, faces, type) => ({ number, faces, type })
const PROPERTY = {
  flaming: { damage: dice(1, 6, 'fire') }, frost: { damage: dice(1, 6, 'cold') }, shock: { damage: dice(1, 6, 'electricity') },
  corrosive: { damage: dice(1, 6, 'acid') }, thundering: { damage: dice(1, 6, 'sonic') }, decaying: { damage: dice(1, 4, 'void') },
  astral: { damage: dice(1, 6, 'spirit') }, brilliant: { damage: dice(1, 4, 'fire'), situational: ['1d4 spirit to fiends, 1d4 vitality to undead'] },
  wounding: { damage: { ...dice(1, 6, 'bleed'), category: 'persistent' } },
  holy: { damage: dice(1, 4, 'spirit'), situational: ['2d4 spirit instead against an unholy target'] },
  unholy: { damage: dice(1, 4, 'spirit'), situational: ['2d4 spirit instead against a holy target'] },
  vitalizing: { situational: ['1d6 persistent vitality to undead'] }, 'vitalizing-greater': { situational: ['2d6 persistent vitality to undead'] },
  shockwave: { splash: 'bludgeoning' },
  'energy-resistant': { resist: 5 }, 'energy-resistant-greater': { resist: 10 },
  shadow: { skill: ['stealth', 1] }, 'shadow-greater': { skill: ['stealth', 2] }, 'shadow-major': { skill: ['stealth', 3] },
  slick: { escape: 1 }, 'slick-greater': { escape: 2 }, 'slick-major': { escape: 3 },
  // Its own entry (GM Core): takes the place of two property runes. The shield repair and activations are play.
  'forgefathers-seal': { resist: 40, type: 'fire', noPenalties: true, ac: 1, takes: 2 },
  antimagic: { saves: '+1 status bonus to saves against magical effects (Antimagic rune)' },
  fortification: { heavier: 1 }, 'fortification-greater': { heavier: 1 },
}

// GM Core p. 253: the highest level of rune a precious material's grade holds; high grade holds any.
const GRADE_CAP = { low: 8, standard: 15 }
/** Why an item's material grade can't hold a rune of the bundle, or ''. */
export function gradeProblem(g, rune) {
  const grade = g.material?.grade
  return rune.system.level.value > GRADE_CAP[grade] ? `${sentence(grade)}-grade material holds runes up to level ${GRADE_CAP[grade]}` : ''
}

/** Worn, but etched and counted like a melee weapon (GM Core, "Handwraps of Mighty Blows"). */
export const isHandwraps = (entry) => !!entry?.system.traits?.otherTags?.includes('handwraps-of-mighty-blows')
const slug = (id) => id.slice(id.indexOf(':') + 1)
/** "flaming" for "equipment:flaming-greater": the rune a copy is of. */
const baseOf = (id) => slug(id).replace(/-(greater|major)$/, '')
export const effectOf = (id) => PROPERTY[slug(id)] || PROPERTY[baseOf(id)] || {}

const sentence = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase()
/** A rune's name as it is said: "Greater flaming", "Energy-resistant (fire)", "+1 weapon potency", "Minor reinforcing". */
export function runeName(ref) {
  const id = ref.id || ''
  const potency = id.match(/:(weapon|armor)-potency-(\d)$/)
  if (potency) return `+${potency[2]} ${potency[1]} potency`
  const tier = (ref.name || slug(id)).match(/^(.*?)(?: Rune)? \((Lesser|Minor|Moderate|Greater|Major|Supreme|True)\)$/)
  const name = sentence(tier ? `${tier[2]} ${tier[1]}` : ref.name)
  return ref.selections?.damageType ? `${name} (${ref.selections.damageType})` : name
}

/** The stored ref of a rune of the bundle. */
export function runeRef(book, id, selections) {
  const entry = book.get(id)
  if (!entry) throw new Error(`no rune ${id} in the rules`)
  return { id, name: entry.name, ...(selections ? { selections } : {}) }
}

/** 'weapon' | 'armor' | 'shield' | 'stone', what of an item takes runes, or null. */
export function hostOf(g) {
  if (g.id === RUNESTONE) return 'stone'
  if (isHandwraps(g.entry)) return 'weapon'
  return g.entry && ['weapon', 'armor', 'shield'].includes(g.kind) ? g.kind : null
}

/** Which kind of item a rune of the bundle is for. */
export const runeHost = (entry) => {
  const usage = entry.system.usage?.value || ''
  if (!usage.startsWith('etched-')) return null
  return /shield/.test(usage) ? 'shield' : /armor$/.test(usage) ? 'armor' : 'weapon'
}
export const isFundamental = (id) => Object.values(FUNDAMENTAL).some((slots) => Object.values(slots).some((ids) => ids.includes(id)))

// The book's usage line of a rune: why it can't go on this item, or ''.
export function usageProblem(entry, rune) {
  // Handwraps take any weapon rune: it works on the attacks it suits.
  if (isHandwraps(entry)) return ''
  const usage = rune.system.usage?.value || ''
  const { system: s } = entry
  const type = s.damage?.damageType
  if (/thrown/.test(usage) && !(hasTrait(entry, 'thrown') || traitValue(entry, 'thrown') !== null)) return 'Thrown weapons only'
  if (/melee/.test(usage) && s.range) return 'Melee weapons only'
  if (/piercing-or-slashing/.test(usage) && !['piercing', 'slashing'].includes(type)) return 'Piercing or slashing melee weapons only'
  if (/onto-slashing/.test(usage) && type !== 'slashing') return 'Slashing melee weapons only'
  if (/bludgeoning/.test(usage) && type !== 'bludgeoning') return 'Bludgeoning weapons only'
  if (/light-armor$/.test(usage) && s.category !== 'light') return 'Light armor only'
  if (/med-heavy-armor/.test(usage) && !['medium', 'heavy'].includes(s.category)) return 'Medium or heavy armor only'
  if (/lm-nonmetal/.test(usage) && (!['light', 'medium'].includes(s.category) || ['chain', 'plate', 'composite'].includes(s.group))) return 'Light or medium non-metal armor only'
  return ''
}

/** What automatic bonus progression gives in place of an item's fundamental runes; a shield's reinforcing rune stays. */
function automatic(host, level) {
  const { attack, dice, defense, save } = abpAt(level)
  const [weapon, armor] = [host === 'weapon', host === 'armor']
  return { potency: weapon ? attack : armor ? defense : 0, striking: weapon ? dice - 1 : 0, resilient: armor ? save : 0 }
}

// A specific item's own runes, as the pf2e data names them ("greaterFrost").
function builtIn(g, book) {
  const own = ((isSpecific(g.entry) || isHandwraps(g.entry)) && g.entry.system.runes) || {}
  const property = (Array.isArray(own.property) ? own.property : []).filter((p) => typeof p === 'string').flatMap((p) => {
    const [, tier, rest] = p.match(/^(greater|major)?(.*)$/)
    const id = `equipment:${rest.replace(/^./, (c) => c.toLowerCase()).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}${tier ? `-${tier}` : ''}`
    return book.get(id) ? [{ id, name: book.get(id).name }] : []
  })
  return { potency: own.potency || 0, striking: own.striking || 0, resilient: own.resilient || 0, reinforcing: own.reinforcing || 0, property }
}

/** The runes an item comes with, as runesOn reads them: a specific item's and handwraps' own. */
export const ownRunes = (entry, book) => builtIn({ entry }, book)

const FIELDS = ['potency', 'striking', 'resilient', 'reinforcing']

/**
 * The runes on an item of `gearOf`, or null for one that takes none.
 * `potency` … `reinforcing` are what is etched, a specific item's own included; `counts` is what the numbers read of them (under
 * automatic bonus progression, the rule's own values and the etched reinforcing). `property` is the stored list, then a specific item's own, each with its status:
 * 'active', 'dormant' (past the slots) or 'outranked' (`by` another copy).
 * @param {{ abp: boolean, level: number, capacity?: string|null }} ctx `capacity`: the uid of the item Rune Capacity applies to
 */
export function runesOn(g, book, ctx) {
  const host = hostOf(g)
  if (!host) return null
  const stored = g.runes || {}
  const own = host === 'stone' ? builtIn({ entry: null }, book) : builtIn(g, book)
  const etched = Object.fromEntries(FIELDS.map((k) => [k, Math.max(stored[k] || 0, own[k])]))
  const counts = ctx.abp ? { ...automatic(host, ctx.level), reinforcing: etched.reinforcing } : etched
  let slots = 0
  if (host === 'weapon' || host === 'armor') {
    const { potency } = counts
    const orichalcum = /orichalcum/.test(g.material?.material?.id || '')
    // GM Core p. 224; #707: orichalcum and Rune Capacity add one each, at every potency, to four at most.
    slots = Math.min(4, potency + (orichalcum ? 1 : 0) + (ctx.capacity === g.uid ? 1 : 0))
  }
  const list = (stored.property || []).map((ref, index) => ({ ref, index }))
  let taken = 0
  const property = [...list, ...own.property.map((ref) => ({ ref, index: null }))].map(({ ref, index }) => {
    if (index !== null) taken += effectOf(ref.id || '').takes || 1
    return { ref, index, name: runeName(ref), entry: (ref.id && book.get(ref.id)) || null, status: index === null || taken <= slots ? 'active' : 'dormant' }
  })
  if (host !== 'stone') outrank(property)
  // GM Core p. 224: armor with runes is invested, and gives what is magic about it only when it is.
  return { host, inert: host === 'armor' && !g.invested, ...etched, counts, own, slots: host === 'stone' ? 0 : slots, property }
}

/** A list of property runes with each active one marked again as working or outranked. */
export function activeOnce(property) {
  const list = property.map((r) => (r.status === 'outranked' ? { ...r, status: 'active', by: undefined } : { ...r }))
  outrank(list)
  return list
}

// Of the same rune only the highest etching applies (GM Core p. 225); Energy-resistant once for each damage type.
function outrank(property) {
  const key = (r) => (r.ref.id ? `${baseOf(r.ref.id)}|${r.ref.selections?.damageType || ''}` : r.name)
  const level = (r) => r.entry?.system.level.value || 0
  const best = new Map()
  for (const r of property) if (r.status === 'active' && (!best.has(key(r)) || level(r) > level(best.get(key(r))))) best.set(key(r), r)
  for (const r of property) if (r.status === 'active' && best.get(key(r)) !== r) { r.status = 'outranked'; r.by = best.get(key(r)).name }
}

export const activeRunes = (runes) => ((!runes?.inert && runes?.property) || []).filter((r) => r.status === 'active').map((r) => ({ ...r, ...effectOf(r.ref.id || '') }))

/** Whether an item's stored `runes` hold any. */
export const hasRunes = (runes) => FIELDS.some((k) => runes?.[k]) || !!runes?.property?.length

const priced = (entry, label = runeName(entry)) => ({ label, cp: costOf(entry), lvl: entry.system.level.value })
/** The name of a fundamental rune: "+1 weapon potency", "Greater striking". An artifact's own potency can be past the last rune (Blackaxe's +4). */
export function fundamentalName(book, host, slot, value) {
  if (!value) return ''
  const id = FUNDAMENTAL[host][slot][value]
  return id ? runeName(book.get(id)) : `+${value} ${host} ${slot}`
}

/**
 * What the runes add to an item's value (itemValue's lines). Dormant and outranked ones are still on it, so they count; fundamentals
 * set aside by automatic bonus progression don't. A specific item's listed Price has its own runes in it: only an upgrade adds.
 */
export function runeLines(g, book, ctx) {
  const runes = runesOn(g, book, ctx)
  if (!runes) return []
  const held = runes.host === 'stone'
  const lines = []
  for (const [slot, ids] of Object.entries(FUNDAMENTAL[runes.host] || {})) {
    // Set aside under automatic bonus progression, so not part of the value.
    const value = ctx.abp && slot !== 'reinforcing' ? 0 : runes.counts[slot]
    if (!value || value <= runes.own[slot]) continue
    const full = priced(book.get(ids[value]))
    lines.push(runes.own[slot] ? { ...full, cp: full.cp - costOf(book.get(ids[runes.own[slot]])) } : full)
  }
  const note = { dormant: ' (dormant)', outranked: ' (not counted)' }
  for (const r of runes.property) {
    if (r.index !== null && r.entry) lines.push(priced(r.entry, `${r.name}${held ? ' (held)' : note[r.status] || ''}`))
  }
  return lines
}

/** A shield's Hardness, HP and Broken Threshold with its reinforcing rune (GM Core p. 236). */
export function shieldNumbers(entry, reinforcing = 0) {
  const { hardness, hp } = entry.system
  if (!REINFORCING[reinforcing]) return { hardness, maxHp: hp.max, bt: Math.floor(hp.max / 2) }
  const [hard, more, maxHard, most] = REINFORCING[reinforcing]
  // A shield already past a cap keeps what it has.
  const maxHp = Math.max(hp.max, Math.min(hp.max + more, most))
  return { hardness: Math.max(hardness, Math.min(hardness + hard, maxHard)), maxHp, bt: Math.floor(maxHp / 2) }
}
