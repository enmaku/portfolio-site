'use strict'
const { ABILITY_IDS, ABILITY_NAMES, abilityLine, line, normaliseRank, proficiencyLines, stat } = require('./stat')
const { normaliseName } = require('./skills')

const OTHER_SPELLS = /^other spells/i
const ARCHETYPE = /^archetype\b/i

const slotKey = (casterKey, rank) => `slots:${casterKey}:${rank}`

function kindOf(c) {
  if (ARCHETYPE.test(c.name || '')) return 'archetype'
  if (c.innate) return 'innate'
  return c.spellcastingType === 'spontaneous' ? 'spontaneous' : 'prepared'
}

function countNames(names) {
  const counts = new Map()
  for (const n of names) counts.set(n, (counts.get(n) || 0) + 1)
  return counts
}

/** Union of `spells` and `prepared` per rank (prepared is not a subset); count is the larger of the two. */
function rankNames(caster) {
  const byRank = new Map()
  const add = (groups) => {
    const perRank = new Map()
    for (const g of groups || []) {
      const rank = Number(g.spellLevel)
      perRank.set(rank, [...(perRank.get(rank) || []), ...(g.list || [])])
    }
    for (const [rank, names] of perRank) {
      const merged = byRank.get(rank) || new Map()
      for (const [name, n] of countNames(names)) merged.set(name, Math.max(merged.get(name) || 0, n))
      byRank.set(rank, merged)
    }
  }
  add(caster.spells)
  add(caster.prepared)
  return byRank
}

function spellStats(build, abilityBonusLines, rank, itemBonus) {
  const level = Number(build.level) || 1
  const mod = [...abilityBonusLines, ...proficiencyLines(rank, level)]
  if (itemBonus) mod.push(line('Item bonus', itemBonus, 'item'))
  return {
    attack: stat(mod),
    dc: stat([line('Base', 10, 'base'), ...mod]),
  }
}

/** One entry per spellCasters row. Real, archetype and innate casters get attack and DC; Other Spells gets null. */
function deriveCasters(build, ctx) {
  const seen = new Map()
  return (build.spellCasters || []).map((c, i) => {
    const base = `caster:${normaliseName(c.name)}`
    const n = (seen.get(base) || 0) + 1
    seen.set(base, n)
    const key = `${base}#${n}`
    const abilityId = ABILITY_IDS.includes(c.ability) ? c.ability : 'cha'
    let attack = null
    let dc = null
    if (OTHER_SPELLS.test(c.name || '')) {
      ctx.warn('other_spells_no_dc', `spells.casters[${i}]`, `"${c.name}" has no reliable proficiency, so no spell attack or DC`)
    } else {
      ;({ attack, dc } = spellStats(build, [abilityLine(build, abilityId)], normaliseRank(c.proficiency)))
    }
    const slots = {}
    ;(c.perDay || []).forEach((n2, rank) => {
      if (rank >= 1 && n2 > 0) slots[rank] = n2
    })
    const ranks = [...rankNames(c)]
      .sort((a, b) => a[0] - b[0])
      .map(([rank, names]) => ({
        rank,
        slotKey: rank >= 1 ? slotKey(key, rank) : null,
        names: [...names].map(([name, count]) => ({ name, count })),
      }))
    return { key, name: c.name, tradition: c.magicTradition || null, kind: kindOf(c), attack, dc, slots, ranks }
  })
}

// Pathbuilder's placeholder for spells it gives no tradition (all zeros): their spells use the main tradition's numbers.
const NO_TRADITION = 'Unassigned'

const uniq = (xs) => [...new Set(xs)]
const cantripsOf = (entries) => uniq(entries.flatMap((x) => x.e.focusCantrips || []))
const spellsOf = (entries) => uniq(entries.flatMap((x) => x.e.focusSpells || []))

/** The block's spells by tradition. Entries of one tradition share a group only when their numbers are the same. */
function focusGroups(casting, unassigned, best) {
  const groups = []
  for (const entry of casting) {
    const same = groups.find((g) => g.tradition === entry.tradition && g.bonus === entry.bonus)
    if (same) same.entries.push(entry)
    else groups.push({ tradition: entry.tradition, bonus: entry.bonus, entries: [entry] })
  }
  groups.find((g) => g.entries.includes(best)).entries.push(...unassigned)
  return groups.map(({ tradition, entries }) => ({
    tradition,
    attack: entries[0].attack,
    dc: entries[0].dc,
    cantrips: cantripsOf(entries),
    spells: spellsOf(entries),
  }))
}

/**
 * Focus pool, spells, and one attack and DC from the highest-bonus entry that has spells. With spells of more than
 * one tradition, `groups` gives each its own. Returns null when the character has no focus entries and no pool.
 */
function deriveFocus(build, ctx) {
  const level = Number(build.level) || 1
  const entries = []
  for (const [tradition, byAbility] of Object.entries(build.focus || {})) {
    for (const [abil, raw] of Object.entries(byAbility || {})) {
      const e = raw || {}
      const abilityBonus = Number(e.abilityBonus) || 0
      const rank = normaliseRank(e.proficiency)
      const itemBonus = Number(e.itemBonus) || 0
      const numbers = spellStats(build, [line(ABILITY_NAMES[abil] || abil, abilityBonus, 'ability')], rank, itemBonus)
      entries.push({ tradition, abil, e, bonus: abilityBonus + rank + (rank > 0 ? level : 0) + itemBonus, ...numbers })
    }
  }
  const pool = Number(build.focusPoints) || 0
  if (entries.length === 0 && pool === 0) return null
  const casting = entries.filter((x) => x.tradition !== NO_TRADITION && (cantripsOf([x]).length || spellsOf([x]).length))
  let best = null
  for (const entry of casting.length ? casting : entries) if (!best || entry.bonus > best.bonus) best = entry
  const focus = {
    pool,
    attack: best ? best.attack : null,
    dc: best ? best.dc : null,
    cantrips: cantripsOf(entries),
    spells: spellsOf(entries),
  }
  if (new Set(casting.map((x) => x.tradition)).size > 1) {
    focus.groups = focusGroups(casting, entries.filter((x) => x.tradition === NO_TRADITION), best)
  } else if (entries.length > 1) {
    const others = entries.filter((x) => x !== best).map((x) => `${x.tradition}/${x.abil} (+${x.bonus})`)
    ctx.warn('focus_multiple_traditions', 'spells.focus', `Using ${best.tradition}/${best.abil}; also: ${others.join(', ')}`)
  }
  return focus
}

module.exports = { deriveCasters, deriveFocus, slotKey }
