// The toy engine: every number on the sheet, with the lines behind it. Illustrative numbers, not verified PF2e rules.
// `engine.value.byKey[key]` is one number's row: { key, label, value, lines, situational, condDelta, ... }.
import { computed } from 'vue'
import { state, shown, petName, notCarried, ABILS, SK, SKILLS, RANK_LETTER } from './state.js'
import { resolveActive, linesFor, condColor } from '../conditions/conditions.js'
import { ANIMALS, INCREDIBLE, EIDOLON_TYPES, FA_BY } from '../pets/petData.js'
// #668 gear: catalogue, runes and ABP table. The inventory model is gear/gear.js.
import { ITEM, RUNES, abpAt } from '../gear/gearData.js'
// #673 rune editing: only active runes count (dormant and outranked ones are listed struck through in the Breakdown).
import { propStatus, activeProps, statusNote, resistances, fundName } from '../runes/runeRules.js'
import { valAt, scoresAt, skillsAt } from '../plan/build.js'
import { levelLines, isDormant } from '../plan/variants.js' // #675

const mod = (s) => Math.floor((s - 10) / 2)
const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)
export const fmt = sg
// #664: a retrained slot counts with its value at the current level.
const activeSlots = () => state.slots.filter((x) => x.level <= state.level && !isDormant(x)).map((x) => (x.retrains?.length ? { ...x, value: valAt(x, state.level), real: x } : x))
const BASIC_ACTIONS = ['Stride', 'Strike', 'Step', 'Interact', 'Seek', 'Raise a Shield', 'Aid', 'Recall Knowledge']
const FEAT_ACTS = { 'Reach Spell': '1', 'Conceal Spell': '1', 'Widen Spell': '1', Counterspell: 'R', 'Steady Spellcasting': 'R', 'Battle Medicine': '1' }

export const engine = computed(() => {
  const L = state.level
  const act = activeSlots()
  const scores = scoresAt(state.slots, L)
  const mods = Object.fromEntries(ABILS.map((a) => [a, mod(scores[a])]))
  const feats = act.filter((x) => x.kind === 'feat' && x.value).map((x) => x.value)
  const has = (n) => feats.includes(n)
  const rank = skillsAt(L).rank
  const ctx = { level: L, has, rank }
  const rows = []
  const byKey = {}
  const activeBy = Object.fromEntries(['self', 'companion', 'eidolon', 'familiar'].map((w) => [w, resolveActive(state.conds[w] || [])]))
  // `target` (#666): what kind of number this is, so conditions know whether they apply. `who`: whose conditions.
  const add = (key, label, parts, extra = {}, target = null, who = 'self', ctx = { level: L }) => {
    const ov = who === 'self' ? state.overrides.filter((o) => o.stat === label) : []
    const cl = target ? linesFor(target, activeBy[who], ctx) : { winners: [], losers: [], situational: [], delta: 0 }
    const lines = [...parts, ...ov.map((o) => ({ label: o.from === 'pb' ? 'Custom modifier, to match Pathbuilder' : 'Custom modifier', v: o.delta, override: true })),
      ...cl.winners.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, color: condColor({ id: w.cond }) })),
      ...cl.losers.map((w) => ({ label: w.label, v: w.amount, type: w.type, cond: w.cond, roots: w.roots, struck: true, note: `doesn't stack with ${w.beatenBy}` }))]
    // Colour of the number: the condition with the biggest winning line (CondNum cycles when several act on it).
    const top = [...cl.winners].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0]
    const condColorOf = top ? condColor({ id: top.cond }) : null
    const condTopId = top ? top.cond : null
    const condCount = new Set(cl.winners.map((w) => w.cond)).size
    const condIds = new Set([...cl.winners, ...cl.losers, ...cl.situational].flatMap((x) => x.roots))
    const row = { key, label, value: lines.filter((l) => !l.struck).reduce((t, p) => t + p.v, 0), lines, situational: cl.situational, condDelta: cl.delta, condIds, condColor: condColorOf, condTopId, condCount, target, who, flat: !!target && ['ac', 'dc', 'maxhp', 'speed'].includes(target.kind), ...extra }
    rows.push(row); byKey[key] = row
    return row
  }
  const tg = (kind, abil, ...tags) => ({ kind, abil, tags })
  const hasAnc = state.slots.find((x) => x.id === 'anc')?.value
  // #668 item bonuses: ABP, resilient runes, invested items and armor property runes. Item bonuses don't stack: highest wins.
  const abp = state.abp ? abpAt(L) : null
  const bodyArmor = state.gear.find((g) => g.kind === 'armor' && g.on)
  const saveItem = state.abp ? (abp.save ? [{ label: 'Saving throw potency (automatic bonus progression)', v: abp.save }] : []) : bodyArmor?.runes?.str ? [{ label: `${RUNES.armor.str[bodyArmor.runes.str].name} rune (${shown(bodyArmor)})`, v: RUNES.armor.str[bodyArmor.runes.str].save }] : []
  const itemBonus = (key) => {
    const c = []
    for (const g of state.gear) {
      const b = ITEM[g.id]?.bonus
      if (b && b.stat === key && g.invested) c.push({ label: `${shown(g)} (invested)`, v: b.v })
      if (g === bodyArmor) for (const x of activeProps(g, state)) { const r = x.def; if (r?.bonus?.stat === key) c.push({ label: `${x.name} rune (${shown(g)})`, v: r.bonus.v }) }
    }
    const best = c.sort((a, b) => b.v - a.v)[0]
    return best ? [best] : []
  }
  const toughness = has('Toughness') ? L : 0
  add('hp', 'Max HP', [
    { label: 'Ancestry', v: hasAnc ? 8 : 0 },
    { label: `Class (6 + Con ${sg(mods.Con)}) x ${L}`, v: (6 + mods.Con) * L },
    ...(toughness ? [{ label: 'Toughness', v: toughness }] : []),
  ], {}, tg('maxhp', null))
  add('speed', 'Speed', [{ label: 'Human', v: 25 }], {}, tg('speed', null))
  {
    const body = state.gear.find((g) => g.kind === 'armor' && g.on)
    const sh = state.gear.find((g) => g.kind === 'shield' && g.on && g.raised)
    const worn = body && body.ac ? body : null
    const trained = !worn || worn.trained
    const cap = body && ITEM[body.id]?.armor ? ITEM[body.id].armor.dexCap : 99
    const parts = [{ label: 'Base', v: 10 }, { label: cap < mods.Dex ? `Dex (capped at ${cap})` : 'Dex', v: Math.min(mods.Dex, cap) }, ...levelLines(L, trained ? 2 : 0), { label: worn ? (trained ? `${shown(worn)} (trained)` : `${shown(worn)} (untrained)`) : 'Unarmored (trained)', v: trained ? 2 : 0 }]
    // #668: the armor's item bonus plus its potency rune, or defense potency under ABP (the rune does not exist then).
    const pot = state.abp ? abp.def : body?.runes?.pot || 0
    // #673: the potency rune is its own line (it is part of the armor's item bonus, so they add), named after the rune.
    if (worn) parts.push({ label: `${shown(worn)} item bonus`, v: worn.ac })
    if (pot && !state.abp) parts.push({ label: `${fundName('armor', 'pot', pot)} rune (${shown(body)})`, v: pot })
    if (state.abp && abp.def) parts.push({ label: `Defense potency (automatic bonus progression)`, v: abp.def })
    if (sh) parts.push({ label: `${shown(sh)} raised`, v: sh.ac })
    add('ac', 'Armor Class', parts, {}, tg('ac', 'dex'))
  }
  add('fort', 'Fortitude', [{ label: 'Con', v: mods.Con }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...saveItem], { rank: 2 }, tg('check', 'con', 'save', 'fortitude'))
  add('ref', 'Reflex', [{ label: 'Dex', v: mods.Dex }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...saveItem], { rank: 2 }, tg('check', 'dex', 'save', 'reflex'))
  add('will', 'Will', [{ label: 'Wis', v: mods.Wis }, ...levelLines(L, 4), { label: 'Expert', v: 4 }, ...saveItem], { rank: 4 }, tg('check', 'wis', 'save', 'will'))
  add('perc', 'Perception', [{ label: 'Wis', v: mods.Wis }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...(abp?.perc ? [{ label: 'Perception potency (automatic bonus progression)', v: abp.perc }] : [])], { rank: 2 }, tg('check', 'wis', 'perception'))
  add('init', 'Initiative', [{ label: 'Perception', v: mods.Wis + (state.variants.pwl ? 0 : L) + 2 }], {}, tg('check', 'wis', 'initiative'))
  add('spelldc', 'Spell DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'spell'))
  add('spellatk', 'Spell attack', [{ label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('check', 'int', 'spell', 'attack'))
  add('classdc', 'Class DC', [{ label: 'Base', v: 10 }, { label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], { rank: 2 }, tg('dc', 'int', 'classdc'))
  const skills = SKILLS.map((name) => {
    const r = rank(name)
    const row = add('sk:' + name, name, [{ label: SK[name], v: mods[SK[name]] }, ...levelLines(L, r), { label: `Rank ${RANK_LETTER[r]}`, v: r }, ...itemBonus('sk:' + name)], { rank: r, abil: SK[name] }, tg('check', SK[name].toLowerCase(), 'skill', name.toLowerCase()))
    return row
  })
  // #668: weapons come from the inventory (anything with weapon stats that is carried), with runes or ABP.
  const weapons = state.gear.filter((g) => !notCarried(g) && ITEM[g.id]?.weapon).map((item) => {
    const c = ITEM[item.id].weapon
    const w = { name: item.name, die: '1' + c.die, type: c.type, traits: c.traits, abil: c.melee ? 'Str' : 'Dex', melee: c.melee, finesse: !!c.finesse }
    const a = w.finesse ? Math.max(mods.Str, mods.Dex) : mods[w.abil]
    const useAbil = w.finesse ? (mods.Dex >= mods.Str ? 'Dex' : 'Str') : w.abil
    const pot = state.abp ? abp.atk : item.runes?.pot || 0
    const potLine = pot ? [{ label: state.abp ? 'Attack potency (automatic bonus progression)' : `+${pot} weapon potency rune`, v: pot }] : []
    const r = add('w:' + item.uid, `${shown(item)} Strike`, [{ label: useAbil, v: a }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...potLine], {}, tg('check', useAbil.toLowerCase(), 'attack', w.melee ? 'melee' : 'ranged'))
    const atk = r.value
    const enf = activeBy.self.find((c) => c.id === 'enfeebled' && !c.suppressedBy)
    const dmgBonus = (w.melee ? mods.Str : 0) - (enf && w.melee ? enf.value : 0)
    const dice = state.abp ? abp.dice : 1 + (item.runes?.str || 0)
    const dieSize = c.versatileGrip && item.grip === 2 ? 'd8' : w.die.replace(/^\d+/, '')
    // #673: damage has its own block in the Strike breakdown: dice and where they come from, the ability, then each property
    // rune's dice; dormant and outranked runes are listed struck through with the reason.
    const ps = propStatus(item, state)
    const extra = ps.filter((x) => x.status === 'active' && x.def?.dmg).map((x) => x.def.dmg)
    const diceFrom = state.abp ? (abp.dice > 1 ? 'Devastating attacks (automatic bonus progression)' : 'Weapon die') : item.runes?.str ? `${fundName('weapon', 'str', item.runes.str)} rune` : 'Weapon die'
    const dmgLines = [{ text: `${dice}${dieSize}`, label: diceFrom }, ...(dmgBonus ? [{ text: sg(dmgBonus), label: enf && w.melee ? `Str, less enfeebled ${enf.value}` : 'Str' }] : []),
      ...ps.filter((x) => x.def?.dmg || x.status !== 'active').map((x) => ({ text: x.def?.dmg ? '+' + x.def.dmg : '—', label: `${x.name} rune`, struck: x.status !== 'active', note: statusNote(x) }))]
    r.dmgLines = dmgLines
    return { ...w, item, atk, key: 'w:' + item.uid, dmg: `${dice}${dieSize}${dmgBonus ? sg(dmgBonus) : ''} ${w.type}${extra.length ? ' + ' + extra.join(' + ') : ''}`, lines: r.lines, runes: ps }
  })
  const featList = act.filter((x) => x.kind === 'feat').map((x) => ({ slot: x, name: x.value, cat: x.cat, level: x.level, act: FEAT_ACTS[x.value] || null }))
  // #663 toy pets from their build records. Made-up advancement numbers; the shape (Breakdown lines named after the
  // choice that gave them) is the point.
  const pets = []
  const P = state.pets
  const lineIf = (cond, label, v) => (cond && v ? [{ label, v }] : [])
  const stat = (who, name, k, label, parts, target) => add(`pet:${who}:${k}`, `${name} ${label}`, parts, {}, target, who, { level: L, sharedHp: who === 'eidolon' })
  if (P.companion) {
    const c = P.companion; const a = ANIMALS[c.animal] || ANIMALS.Wolf; const nm = petName('companion')
    const mature = L >= 4; const inc = L >= 8 && c.incredible ? INCREDIBLE[c.incredible] : null; const spec = L >= 14 && c.spec
    const m = (k) => a[k] + (mature ? 1 : 0) + (inc?.[k] || 0)
    const hp = stat('companion', nm, 'hp', 'max HP', [{ label: `${c.animal} (ancestry HP)`, v: a.hp }, { label: `(6 + Con ${sg(m('con'))}) × level ${L}`, v: (6 + m('con')) * L }], tg('maxhp', null))
    const st = {
      ac: stat('companion', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...lineIf(inc, c.incredible, inc?.ac), ...lineIf(c.barding, 'Barding', 1)], tg('ac', 'dex')),
      fort: stat('companion', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m('con') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('companion', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('companion', nm, 'will', 'Will', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('companion', nm, 'perc', 'Perception', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('check', 'wis', 'perception')),
      atk: stat('companion', nm, 'atk', a.attack, [{ label: 'Str', v: m('str') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'str', 'attack', 'melee')),
    }
    const dice = (mature ? 2 : 1) + (L >= 14 ? 1 : 0)
    const die = a.die + (inc?.dmg || 0)
    pets.push({ id: 'companion', name: nm, kind: 'Animal companion', sub: `${L >= 8 && c.incredible ? c.incredible : mature ? 'Mature' : 'Young'} ${c.animal}${spec ? ' · ' + c.spec : ''}`, hp, st, attack: a.attack, dmg: `${dice}d${die}+${m('str')} ${a.type}`,
      speed: `${a.speed + (spec === 'Racer' ? 10 : 0)} ft${a.fly ? ', fly ' + a.fly + ' ft' : ''}${a.climb ? ', climb ' + a.climb + ' ft' : ''}${a.swim ? ', swim ' + a.swim + ' ft' : ''}`,
      size: mature ? (a.size === 'Small' ? 'Medium' : 'Large') : a.size, senses: a.senses, mods: { Str: m('str'), Dex: m('dex'), Con: m('con'), Wis: m('wis') },
      abilities: [['Support benefit', a.support], ...(L >= 8 && c.incredible ? [['Advanced maneuver: ' + a.maneuver, 'A two-action special attack (toy).'], [c.incredible, INCREDIBLE[c.incredible].text]] : []), ...(spec ? [[c.spec, 'Specialization (toy).']] : [])] })
  }
  if (P.familiar) {
    const me = (state.ch?.details.name || 'Character').split(' ')[0]
    const f = P.familiar; const nm = petName('familiar'); const has = (n) => f.abilities.includes(n)
    const castMod = mods.Int
    const hp = stat('familiar', nm, 'hp', 'max HP', [{ label: `5 × level ${L}`, v: 5 * L }, ...lineIf(has('Tough'), 'Tough (2 × level)', 2 * L)], tg('maxhp', null))
    const st = {
      ac: stat('familiar', nm, 'ac', 'AC', [{ label: `${me}'s AC`, v: byKey.ac.value }], tg('ac', 'dex')),
      fort: stat('familiar', nm, 'fort', 'Fortitude', [{ label: `${me}'s Fortitude`, v: byKey.fort.value }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('familiar', nm, 'ref', 'Reflex', [{ label: `${me}'s Reflex`, v: byKey.ref.value }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('familiar', nm, 'will', 'Will', [{ label: `${me}'s Will`, v: byKey.will.value }], tg('check', 'wis', 'save', 'will')),
      perc: stat('familiar', nm, 'perc', 'Perception', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('check', 'wis', 'perception')),
      atk: stat('familiar', nm, 'atk', 'Stealth', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('check', 'dex', 'skill', 'stealth')),
    }
    const speeds = [['land', 25], ...(has('Flier') ? [['fly', 25]] : []), ...(has('Climber') ? [['climb', 25]] : []), ...(has('Amphibious') ? [['swim', 25]] : [])]
    const fast = has('Fast Movement') ? (f.fastSpeed || (speeds.length === 1 ? 'land' : null)) : null
    pets.push({ id: 'familiar', name: nm, kind: 'Familiar', sub: f.form, hp, st, attack: 'Stealth', speed: speeds.map(([k, v]) => `${k === 'land' ? '' : k + ' '}${k === fast ? 40 : v} ft`).join(', '), size: 'Tiny', senses: 'low-light vision' + (has('Darkvision') ? ', darkvision' : ''),
      skilled: has('Skilled') ? f.skilled : null, abilities: f.abilities.map((n) => [n, FA_BY[n]?.fx || '']) })
  }
  if (P.eidolon) {
    const e = P.eidolon; const t = EIDOLON_TYPES[e.type] || EIDOLON_TYPES.Dragon; const pr = t.presets[e.preset] || Object.values(t.presets)[0]; const nm = petName('eidolon')
    const bump = (k) => [5, 10, 15, 20].filter((lv) => lv <= L && (e.boosts[lv] || []).includes(k)).length
    const m = { Str: pr.str + bump('Str'), Dex: pr.dex + bump('Dex'), Con: pr.con + bump('Con'), Wis: 1 + bump('Wis') }
    const boostLine = (k) => (bump(k) ? [{ label: `Boosts (${[5, 10, 15, 20].filter((lv) => lv <= L && (e.boosts[lv] || []).includes(k)).join(', ')})`, v: bump(k) }] : [])
    const st = {
      ac: stat('eidolon', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: `Dex (${e.preset})`, v: pr.dex }, ...boostLine('Dex'), ...levelLines(L, 2), { label: 'Trained', v: 2 }, { label: `${e.preset} armor`, v: pr.ac }], tg('ac', 'dex')),
      fort: stat('eidolon', nm, 'fort', 'Fortitude', [{ label: 'Con', v: m.Con }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('check', 'con', 'save', 'fortitude')),
      ref: stat('eidolon', nm, 'ref', 'Reflex', [{ label: 'Dex', v: m.Dex }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'dex', 'save', 'reflex')),
      will: stat('eidolon', nm, 'will', 'Will', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('check', 'wis', 'save', 'will')),
      perc: stat('eidolon', nm, 'perc', 'Perception', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('check', 'wis', 'perception')),
      atk: stat('eidolon', nm, 'atk', t.attack, [{ label: `Str (${e.preset})`, v: pr.str }, ...boostLine('Str'), ...levelLines(L, 2), { label: L >= 5 ? 'Expert' : 'Trained', v: L >= 5 ? 4 : 2 }], tg('check', 'str', 'attack', 'melee')),
    }
    pets.push({ id: 'eidolon', name: nm, kind: 'Eidolon', sub: `${e.type} · ${e.preset}`, sharedHp: true, hp: byKey.hp, st, attack: t.attack, dmg: `${L >= 7 ? 2 : 1}d8+${m.Str} P`, speed: '25 ft', size: 'Medium', senses: 'darkvision',
      mods: m, abilities: [[e.type + ' eidolon', t.text], ...e.evolutions.map((n) => [n, 'Evolution feat (toy).'])] })
  }
  if (P.follower) pets.push({ id: 'follower', name: petName('follower'), kind: 'Follower', sub: P.follower.type ? `${P.follower.tier} ${P.follower.type}` : P.follower.tier, unsupported: P.follower.unsupported, abilities: [] })
  const resist = resistances(state.gear.find((g) => g.kind === 'armor' && g.on), state) // #673
  return { scores, mods, rows, byKey, skills, weapons, ctx, basic: BASIC_ACTIONS, featList, L, pets, activeBy, resist }
})
