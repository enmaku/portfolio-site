// PROTOTYPE, THROWAWAY (wayfinder ticket "What do conditions look like in the editor and the viewer?", #666).
// The pure conditions model for the desktop editor prototype (mobile is a later map), standing in
// for the real "one shared pure module over a sheet's Stats" decided in #661. Rules are read from Player Core
// (remaster) to the best of the prototype's ability; the summaries are paraphrases, not the book text. Verify
// every effect against the book before anything here is lifted.

export const ABIL_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' }
const NAME_TO_ABIL = Object.fromEntries(Object.entries(ABIL_NAMES).map(([k, v]) => [v, k]))
export const abilFromLabel = (label) => NAME_TO_ABIL[label] || null

// A target describes one number: kind check | dc | ac | maxhp | speed, its ability, and tags
// (save, fortitude, reflex, will, perception, initiative, skill, attack, melee, ranged, spell, classdc, <skill name>).
const isCheckOrDc = (t) => t.kind === 'check' || t.kind === 'dc' || t.kind === 'ac'
const has = (t, tag) => t.tags.includes(tag)

const S = 'status'
const C = 'circumstance'
const U = 'untyped'

/** Player Core conditions. `fx(target, value)` returns the lines this condition puts on that number. */
export const CONDITIONS = [
  // ---- numeric, valued ----
  { id: 'clumsy', name: 'Clumsy', valued: true, max: 4, common: true,
    text: 'Your movements are clumsy and inexact. Status penalty equal to the value to Dexterity-based checks and DCs, including AC, Reflex saves, ranged attack rolls, and Acrobatics, Stealth and Thievery checks.',
    fx: (t, v) => (isCheckOrDc(t) && (t.abil === 'dex' || has(t, 'ranged')) ? [{ type: S, amount: -v }] : []) },
  { id: 'drained', name: 'Drained', valued: true, max: 4, common: true,
    text: 'Health and vitality drained away. Status penalty equal to the value to Constitution-based checks such as Fortitude saves. You lose Hit Points equal to your level times the value, and your maximum HP drops by the same amount. A full night\'s rest reduces the value by 1.',
    fx: (t, v, ctx) => {
      if (t.kind === 'maxhp') return ctx.sharedHp ? [] : [{ type: U, amount: -v * Math.max(1, ctx.level), label: `Drained ${v} (${v} × level ${ctx.level})` }]
      return isCheckOrDc(t) && t.abil === 'con' ? [{ type: S, amount: -v }] : []
    } },
  { id: 'enfeebled', name: 'Enfeebled', valued: true, max: 4, common: true,
    text: 'Physically weakened. Status penalty equal to the value to Strength-based rolls and DCs, including Strength-based melee attack rolls, Strength-based damage rolls, and Athletics checks.',
    fx: (t, v) => {
      if (!(isCheckOrDc(t) && t.abil === 'str')) return []
      const out = [{ type: S, amount: -v }]
      if (has(t, 'attack')) out.push({ type: S, amount: -v, situational: `−${v} to this weapon's damage` })
      return out
    } },
  { id: 'frightened', name: 'Frightened', valued: true, max: 4, common: true,
    text: 'Gripped by fear. Status penalty equal to the value to all your checks and DCs. Unless stated otherwise, the value drops by 1 at the end of each of your turns (CritCrafter does not track turns: change it yourself).',
    fx: (t, v) => (isCheckOrDc(t) ? [{ type: S, amount: -v }] : []) },
  { id: 'sickened', name: 'Sickened', valued: true, max: 4, common: true,
    text: 'You feel ill. Status penalty equal to the value to all your checks and DCs. You can\'t willingly ingest anything. You can spend an action retching to attempt a Fortitude save against the effect\'s DC to reduce the value.',
    fx: (t, v) => (isCheckOrDc(t) ? [{ type: S, amount: -v }] : []) },
  { id: 'stupefied', name: 'Stupefied', valued: true, max: 4, common: true,
    text: 'Your thoughts are slow. Status penalty equal to the value to Intelligence-, Wisdom- and Charisma-based checks and DCs, including Will saves, spell attack modifiers, spell DCs and skill checks that use those attributes. Casting a spell needs a DC 5 + value flat check or the spell is lost.',
    fx: (t, v) => {
      const out = isCheckOrDc(t) && ['int', 'wis', 'cha'].includes(t.abil) ? [{ type: S, amount: -v }] : []
      if (has(t, 'spell')) out.push({ type: S, amount: 0, situational: `Casting needs a DC ${5 + v} flat check` })
      return out
    } },
  // ---- numeric, no value ----
  { id: 'off-guard', name: 'Off-guard', common: true,
    text: 'You are distracted or otherwise unable to focus your full attention on defence. −2 circumstance penalty to AC. Some effects make you off-guard only to certain creatures.',
    fx: (t) => (t.kind === 'ac' ? [{ type: C, amount: -2 }] : []) },
  { id: 'prone', name: 'Prone', common: true, implies: ['off-guard'],
    text: 'You are lying on the ground. You are off-guard and take a −2 circumstance penalty to attack rolls. Your only move actions are Crawl and Stand. Taking Cover while prone gives cover against ranged attacks.',
    fx: (t) => {
      if (has(t, 'attack')) return [{ type: C, amount: -2 }]
      if (t.kind === 'ac') return [{ type: C, amount: 4, situational: '+4 circumstance against ranged attacks if you Take Cover' }]
      return []
    } },
  { id: 'fatigued', name: 'Fatigued', common: true,
    text: 'You are tired. −1 status penalty to AC and saving throws. You can\'t use exploration activities while travelling. A full night\'s rest removes it.',
    fx: (t) => (t.kind === 'ac' || has(t, 'save') ? [{ type: S, amount: -1 }] : []) },
  { id: 'fascinated', name: 'Fascinated',
    text: 'You are compelled to focus on one thing. −2 status penalty to Perception and skill checks, and you can\'t use concentrate actions unless they relate to the subject. Ends if a creature uses a hostile action against you or an ally.',
    fx: (t) => (t.kind === 'check' && (has(t, 'perception') || has(t, 'skill')) ? [{ type: S, amount: -2 }] : []) },
  { id: 'blinded', name: 'Blinded', overrides: ['dazzled'],
    text: 'You can\'t see. Normal terrain is difficult terrain for you, you automatically critically fail Perception checks that need sight, and if vision is your only precise sense you take a −4 status penalty to Perception checks. Immune to visual effects. Overrides dazzled.',
    fx: (t) => (has(t, 'perception') || has(t, 'initiative') ? [{ type: S, amount: -4 }] : []) },
  { id: 'deafened', name: 'Deafened',
    text: 'You can\'t hear. You automatically critically fail Perception checks that need hearing, and take a −2 status penalty to Perception checks for initiative and to checks that involve sound but also rely on other senses. Auditory actions need a DC 5 flat check.',
    fx: (t) => {
      if (has(t, 'initiative')) return [{ type: S, amount: -2 }]
      if (has(t, 'perception')) return [{ type: S, amount: -2, situational: '−2 status on checks that involve sound' }]
      return []
    } },
  { id: 'unconscious', name: 'Unconscious', implies: ['blinded', 'off-guard'],
    text: 'You are asleep or knocked out. You can\'t act, you are blinded and off-guard, and you take a −4 status penalty to AC, Perception and Reflex saves. You fall prone and drop what you hold when you become unconscious.',
    fx: (t) => (t.kind === 'ac' || has(t, 'perception') || has(t, 'initiative') || has(t, 'reflex') ? [{ type: S, amount: -4 }] : []) },
  { id: 'encumbered', name: 'Encumbered', implies: ['clumsy:1'],
    text: 'You carry more weight than you can manage. You are clumsy 1 and take a 10-foot penalty to all your Speeds (to a minimum of 5 feet).',
    fx: (t) => (t.kind === 'speed' ? [{ type: U, amount: -10 }] : []) },
  // ---- implied-only effects, no numbers of their own ----
  { id: 'grabbed', name: 'Grabbed', common: true, implies: ['off-guard', 'immobilized'],
    text: 'You are held in place by another creature. You are off-guard and immobilized. Manipulate actions need a DC 5 flat check or are lost.' },
  { id: 'restrained', name: 'Restrained', implies: ['off-guard', 'immobilized'],
    text: 'You are tied up and can barely move. You are off-guard and immobilized, and you can\'t use any attack or manipulate actions except to Escape or Force Open your bonds.' },
  { id: 'paralyzed', name: 'Paralyzed', implies: ['off-guard'],
    text: 'Your body is frozen in place. You are off-guard and can\'t act except to Recall Knowledge and use actions that require only the mind.' },
  { id: 'confused', name: 'Confused', implies: ['off-guard'],
    text: 'You don\'t have your wits about you and attack wildly. You are off-guard, don\'t treat anyone as an ally, and can\'t Delay, Ready or use reactions. Each time you take damage from an attack or spell you can attempt a DC 11 flat check to end it.' },
  { id: 'dying', name: 'Dying', valued: true, max: 4, implies: ['unconscious'],
    text: 'You are bleeding out or otherwise at death\'s door. You are unconscious. At the start of each turn you attempt a recovery check. You die at dying 4 (dying 4 minus your doomed value). If you lose dying, you become wounded 1 or your wounded value goes up by 1.' },
  // ---- non-numeric (badge and rules text) ----
  { id: 'wounded', name: 'Wounded', valued: true, max: 3, common: true,
    text: 'You have been seriously injured. If you gain the dying condition while wounded, add the wounded value to your dying value. Ends when someone restores HP to you with Treat Wounds, or when you are at full HP and rest for 10 minutes.' },
  { id: 'doomed', name: 'Doomed', valued: true, max: 3,
    text: 'Your soul is in deadly peril. The dying value at which you die is reduced by your doomed value. A full night\'s rest reduces the value by 1.' },
  { id: 'persistent', name: 'Persistent damage', detail: true, common: true,
    text: 'You take this damage at the end of each of your turns, then attempt a DC 15 flat check to end it. Each damage type is its own condition; a new one of the same type replaces the old if it is higher.' },
  { id: 'slowed', name: 'Slowed', valued: true, max: 3,
    text: 'You have fewer actions. When you regain actions at the start of your turn, reduce the number you regain by the value.' },
  { id: 'stunned', name: 'Stunned', valued: true, max: 4, overrides: ['slowed'],
    text: 'You have become senseless. You can\'t act. The value is how many total actions you lose (possibly over several turns), or it lasts for a stated duration. Overrides slowed.' },
  { id: 'quickened', name: 'Quickened',
    text: 'You gain 1 extra action at the start of your turn each round, usable only as the effect that quickened you says.' },
  { id: 'immobilized', name: 'Immobilized',
    text: 'You can\'t use any action with the move trait. If something holds you in place, other creatures must succeed at a check to move you.' },
  { id: 'dazzled', name: 'Dazzled',
    text: 'Your eyes are overstimulated. If vision is your only precise sense, everything is concealed to you.' },
  { id: 'fleeing', name: 'Fleeing',
    text: 'You are forced to run away. On your turn you must spend each action trying to escape the source as expediently as possible.' },
  { id: 'controlled', name: 'Controlled',
    text: 'Someone else is making your decisions for you. The controller dictates how you act.' },
  { id: 'petrified', name: 'Petrified',
    text: 'You have been turned to stone. You can\'t act or sense anything, and you are an object with Bulk double your normal Bulk, AC 9 and Hardness 8.' },
  { id: 'concealed', name: 'Concealed',
    text: 'Fog, dim light or the like makes you hard to see. A creature targeting you must succeed at a DC 5 flat check.' },
  { id: 'hidden', name: 'Hidden',
    text: 'A creature knows the space you are in but can\'t see you. It must succeed at a DC 11 flat check to target you.' },
  { id: 'invisible', name: 'Invisible',
    text: 'You can\'t be seen. You are undetected to everyone; creatures can Seek to find you, making you hidden to them instead.' },
  { id: 'undetected', name: 'Undetected',
    text: 'A creature does not know which space you are in. It must guess a square to target you, with a DC 11 flat check.' },
]

export const BY_ID = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]))
export const COMMON = CONDITIONS.filter((c) => c.common)

/** Display name with value or detail: "Frightened 2", "Persistent damage (2d6 fire)". */
export function condLabel(c) {
  const d = BY_ID[c.id]
  if (d.detail) return `${d.name}${c.detail ? ` (${c.detail})` : ''}`
  return d.valued ? `${d.name} ${c.value}` : d.name
}

/**
 * Expand an applied list into what is in effect: implied conditions (marked `from`), duplicates merged (highest
 * value, a directly applied one wins over an implied one), overridden ones marked `suppressedBy`.
 * @param {{id:string, value?:number, detail?:string}[]} applied
 */
export function resolveActive(applied) {
  const out = []
  const put = (c) => {
    const key = c.id === 'persistent' ? `persistent:${c.detail}` : c.id
    const prev = out.find((x) => x.key === key)
    if (!prev) { out.push({ ...c, key }); return }
    if (!c.from && prev.from) Object.assign(prev, c, { key })
    else if ((c.value ?? 0) > (prev.value ?? 0) && !(prev.from == null && c.from)) prev.value = c.value
  }
  // `root`: the directly applied condition this one comes from (itself when applied directly).
  const walk = (c, from, root) => {
    put({ ...c, from: from || null, root: root || c.id })
    for (const imp of BY_ID[c.id].implies || []) {
      const [id, v] = imp.split(':')
      walk({ id, value: v ? Number(v) : BY_ID[id].valued ? 1 : undefined }, from || BY_ID[c.id].name, root || c.id)
    }
  }
  for (const c of applied) walk(c, null)
  for (const c of out) {
    const by = out.find((o) => (BY_ID[o.id].overrides || []).includes(c.id))
    c.suppressedBy = by ? BY_ID[by.id].name : null
  }
  return out
}

/**
 * The condition lines on one number. Status and circumstance penalties don't stack: per type only the worst
 * penalty counts, the rest are returned as `losers` (shown struck through, not summed). Bonuses of a type stack
 * separately from penalties. Situational lines are listed, never summed.
 */
export function linesFor(target, active, ctx) {
  const cands = []
  const situational = []
  for (const c of active) {
    const d = BY_ID[c.id]
    if (!d.fx || c.suppressedBy) continue
    for (const l of d.fx(target, c.value ?? 0, ctx)) {
      const label = l.label || condLabel(c) + (c.from ? ` (from ${c.from})` : '')
      if (l.situational) situational.push({ label: `${condLabel(c)}: ${l.situational}`, cond: c.id, roots: [c.root, c.id] })
      else if (l.amount) cands.push({ label, amount: l.amount, type: l.type, cond: c.id, roots: [c.root, c.id] })
    }
  }
  const winners = []
  const losers = []
  for (const type of [S, C]) {
    for (const sign of [-1, 1]) {
      const group = cands.filter((x) => x.type === type && Math.sign(x.amount) === sign).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      if (!group.length) continue
      winners.push(group[0])
      for (const g of group.slice(1)) losers.push({ ...g, beatenBy: group[0].label })
    }
  }
  winners.push(...cands.filter((x) => x.type === U))
  return { winners, losers, situational, delta: winners.reduce((t, x) => t + x.amount, 0) }
}

/** A viewer Stat `{value, breakdown}` with condition lines added (losers flagged `struck`, situational kept apart). */
export function applyToStat(stat, target, active, ctx) {
  if (!stat) return stat
  const { winners, losers, situational, delta } = linesFor(target, active, ctx)
  if (!winners.length && !losers.length && !situational.length) return stat
  return {
    ...stat,
    value: stat.value + delta,
    breakdown: [
      ...stat.breakdown,
      ...winners.map((w) => ({ label: w.label, amount: w.amount, type: w.type, cond: true })),
      ...losers.map((l) => ({ label: l.label, amount: l.amount, type: l.type, cond: true, struck: true, note: `doesn't stack with ${l.beatenBy}` })),
    ],
    situational,
    condDelta: delta,
  }
}

/** Max HP loss from drained, for a target that does not share HP. */
export const drainedLoss = (applied, level) => {
  const d = resolveActive(applied).find((c) => c.id === 'drained')
  return d ? d.value * Math.max(1, level) : 0
}

/** Change a condition list (pure). value 0 removes a valued condition. */
export function setCondition(applied, id, value, detail) {
  const d = BY_ID[id]
  const same = (c) => c.id === id && (!d.detail || c.detail === detail)
  const rest = applied.filter((c) => !same(c))
  if (d.valued && !value) return rest
  const v = d.valued ? Math.min(d.max || 9, Math.max(1, value)) : undefined
  return [...rest, { id, value: v, detail: d.detail ? detail : undefined }]
}
export const removeCondition = (applied, c) => applied.filter((x) => !(x.id === c.id && x.detail === c.detail))

/**
 * What a rest does to conditions, per Player Core: a full night's rest (8 h; the prototype also counts 24 h as one
 * night) reduces drained and doomed by 1 and ends fatigued; wounded ends if you are at full HP after resting at
 * least 10 minutes (every rest here). Extended rest = a week: drained and doomed end. Nothing else changes.
 * @returns {{ list, changes: string[], kept: string[] }}
 */
export function restConditions(applied, kind, { fullHpAfter }) {
  const changes = []
  let list = applied.map((c) => ({ ...c }))
  const night = kind === '8h' || kind === '24h'
  const week = kind === 'extended'
  const drop = (id, why) => { const c = list.find((x) => x.id === id); if (c) { changes.push(`${condLabel(c)} ended${why ? ` (${why})` : ''}`); list = list.filter((x) => x !== c) } }
  const lower = (id) => {
    const c = list.find((x) => x.id === id)
    if (!c) return
    if (week || c.value <= 1) { changes.push(`${condLabel(c)} ended`); list = list.filter((x) => x !== c) } else { changes.push(`${BY_ID[id].name} ${c.value} → ${c.value - 1}`); c.value -= 1 }
  }
  if (night || week) { lower('drained'); lower('doomed'); drop('fatigued') }
  if (fullHpAfter) drop('wounded', 'full HP and rested')
  const touched = new Set(applied.filter((c) => !list.some((x) => x.id === c.id && x.detail === c.detail) || list.find((x) => x.id === c.id && x.value !== c.value)).map((c) => c.id))
  const kept = list.filter((c) => !touched.has(c.id)).map(condLabel)
  return { list, changes, kept }
}

/**
 * The 0 HP offer: what to suggest after a change to HP. Never applied by itself (#661).
 * @returns {null | { kind: 'dying' | 'worse' | 'recovered', options: {label, apply: list => list, note?}[], title, text }}
 */
export function hpOffer(applied, before, after) {
  const dying = applied.find((c) => c.id === 'dying')
  const wounded = applied.find((c) => c.id === 'wounded')?.value || 0
  const doomed = applied.find((c) => c.id === 'doomed')?.value || 0
  const deathAt = 4 - doomed
  const dyingOpt = (n, label) => ({
    label: n >= deathAt ? `${label}: dying ${n}, dead` : `${label}: dying ${n}`,
    danger: n >= deathAt,
    apply: (list) => setCondition(list, 'dying', Math.min(4, n)),
  })
  if (before > 0 && after === 0 && !dying) {
    return {
      kind: 'dying', title: 'Down to 0 HP', text: `Apply dying? ${wounded ? `Wounded ${wounded} adds to it. ` : ''}${doomed ? `Doomed ${doomed}: dies at dying ${deathAt}.` : ''}`.trim(),
      options: [dyingOpt(1 + wounded, 'Hit'), dyingOpt(2 + wounded, 'Critical hit'), { label: 'Nonlethal: unconscious', apply: (list) => setCondition(list, 'unconscious') }],
    }
  }
  if (after === 0 && dying && before === 0) {
    return { kind: 'worse', title: 'Damage while dying', text: `Dying ${dying.value} goes up.`, options: [dyingOpt(dying.value + 1, 'Hit'), dyingOpt(dying.value + 2, 'Critical hit')] }
  }
  if (before === 0 && after > 0 && dying) {
    return {
      kind: 'recovered', title: 'Back above 0 HP', text: `Lose dying and wake up? You become wounded ${wounded + 1}.`,
      options: [{ label: `Remove dying, wounded ${wounded + 1}`, apply: (list) => setCondition(setCondition(list.filter((c) => c.id !== 'dying' && c.id !== 'unconscious'), 'wounded', wounded + 1)) }],
    }
  }
  return null
}

/** One-line summary of what a condition changes, for picker previews. */
export const SUMMARY = {
  clumsy: 'Dex checks and DCs, AC, Reflex, ranged attacks', drained: 'Con checks (Fortitude), max HP', enfeebled: 'Str checks, melee attacks and damage, Athletics',
  frightened: 'All checks and DCs', sickened: 'All checks and DCs', stupefied: 'Int, Wis, Cha checks and DCs, Will, spells',
  'off-guard': '−2 AC', prone: 'Off-guard, −2 attacks', fatigued: '−1 AC and saves', fascinated: '−2 Perception and skills', blinded: '−4 Perception',
  deafened: '−2 initiative', unconscious: '−4 AC, Perception, Reflex; blinded, off-guard', encumbered: 'Clumsy 1, −10 ft Speed',
  grabbed: 'Off-guard, immobilized', restrained: 'Off-guard, immobilized', paralyzed: 'Off-guard, can\'t act', confused: 'Off-guard, attacks wildly',
  dying: 'Unconscious; dies at 4 − doomed', wounded: 'Adds to dying', doomed: 'Lowers the dying limit', persistent: 'Damage each turn, DC 15 flat check',
}

// #666 tweak: one colour per condition, themed where there is an obvious theme (sickened bilious yellow-green, not a
// healthy green that reads as a buff; frightened violet,
// fire orange-red ...). Persistent damage takes its damage type's colour. Placeholder palette, not a design system.
export const COND_COLOR = {
  // reds and pinks, spread by lightness and hue
  dying: '#ff5252', wounded: '#ff9e80', drained: '#f06292', stupefied: '#ea80fc', confused: '#f8bbd0', fleeing: '#ffcc80',
  // oranges and yellows
  'off-guard': '#ffa726', clumsy: '#ffd54f', dazzled: '#fff59d', sickened: '#c6d03a',
  // browns and stones
  enfeebled: '#d4a373', prone: '#a1887f', encumbered: '#d7ccc8',
  // greens and teals
  quickened: '#81c784', grabbed: '#4db6ac', restrained: '#80cbc4', fascinated: '#26c6da', immobilized: '#b2ebf2',
  // blues and violets
  slowed: '#42a5f5', stunned: '#5c7cfa', blinded: '#8c9eff', paralyzed: '#a58ee0', frightened: '#b388ff', doomed: '#9fa8da', controlled: '#ce93d8',
  // greys
  fatigued: '#a79bc2', deafened: '#90a4ae', unconscious: '#b0bec5', petrified: '#bdbdbd', concealed: '#78909c', hidden: '#9e9e9e',
  invisible: '#e1f5fe', undetected: '#cfd8dc',
}
export const DAMAGE_COLOR = {
  bleed: '#ff5252', fire: '#ff7043', acid: '#cddc39', cold: '#4fc3f7', electricity: '#ffee58', poison: '#aab33a', mental: '#ce93d8',
  spirit: '#9fa8da', vitality: '#fff176', void: '#9575cd', piercing: '#b0bec5', slashing: '#cfd8dc', bludgeoning: '#bcaaa4',
}
/** Readable text colour on a pill of this colour: dark on light pills, white on dark. */
export function onColor(hex) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? '#1b1b1b' : '#fff'
}
/** Colour of an applied (or implied) condition. */
export function condColor(c) {
  if (c.id === 'persistent') return DAMAGE_COLOR[(c.detail || '').split(' ').pop()] || '#bf360c'
  return COND_COLOR[c.id] || '#546e7a'
}
