// The pets as the cards show them. An animal companion's numbers are the engine's (stats `pet:<key>:<stat>`). Toy: the familiar and the
// eidolon, from made-up advancement (#663), until their tickets give them a module in engine/pets.
import { state, petName } from '../state.js'
import { view } from '../session.js'
import { line, situational } from '../rows.js'
import { EIDOLON_TYPES, FA_BY } from '../../pets/petData.js'
import { levelLines } from './levelLines.js'
import { conditioned } from '../../../engine/index.js'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)
/** What a pet's number is known by, for the conditions on it: 'ac', 'hp', 'perception', 'attack', a save or a skill with its attribute. */
function tg(kind, abil) {
  if (kind === 'ac') return ['ac', 'dex-based', 'all']
  if (kind === 'hp') return ['hp']
  if (kind === 'attack') return ['attack', 'attack-roll', `${abil}-based`, 'all']
  if (kind === 'perception') return ['perception', 'wis-based', 'all']
  return [kind, ['fortitude', 'reflex', 'will'].includes(kind) ? 'saving-throw' : 'skill-check', `${abil}-based`, 'all']
}

/** `add` and `byKey` are the rows being built (store/engine.js); `mods` the character's attribute modifiers. */
export function petRows({ add, byKey, mods, L }) {
  const pets = []
  const P = state.pets
  const lineIf = (cond, label, v) => (cond && v ? [{ label, v }] : [])
  const stat = (who, name, k, label, parts, selectors) => add(`pet:${who}:${k}`, `${name} ${label}`, parts, {}, selectors, who)
  // Damage a condition takes off a Strength attack (enfeebled).
  const sapped = (who) => conditioned([], ['str-damage'], state.conds[who] || [], L).delta
  // A familiar's AC and saves are its master's before circumstance and status (Player Core, "Familiars").
  const own = (key) => byKey[key].lines.filter((l) => !l.struck && !['status', 'circumstance'].includes(l.type)).reduce((t, l) => t + l.v, 0)
  pets.push(...companions({ byKey }))
  if (P.familiar) {
    const me = (state.ch?.details.name || 'Character').split(' ')[0]
    const f = P.familiar; const nm = petName('familiar'); const has = (n) => f.abilities.includes(n)
    const castMod = mods.Int
    const hp = stat('familiar', nm, 'hp', 'max HP', [{ label: `5 × level ${L}`, v: 5 * L }, ...lineIf(has('Tough'), 'Tough (2 × level)', 2 * L)], tg('hp'))
    const st = {
      ac: stat('familiar', nm, 'ac', 'AC', [{ label: `${me}'s AC`, v: own('ac') }], tg('ac')),
      fort: stat('familiar', nm, 'save:fortitude', 'Fortitude', [{ label: `${me}'s Fortitude`, v: own('save:fortitude') }], tg('fortitude', 'con')),
      ref: stat('familiar', nm, 'save:reflex', 'Reflex', [{ label: `${me}'s Reflex`, v: own('save:reflex') }], tg('reflex', 'dex')),
      will: stat('familiar', nm, 'save:will', 'Will', [{ label: `${me}'s Will`, v: own('save:will') }], tg('will', 'wis')),
      perc: stat('familiar', nm, 'perception', 'Perception', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('perception')),
      atk: stat('familiar', nm, 'skill:stealth', 'Stealth', [...levelLines(L, 2), { label: 'Int (casting attribute)', v: castMod }], tg('stealth', 'dex')),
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
      ac: stat('eidolon', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: `Dex (${e.preset})`, v: pr.dex }, ...boostLine('Dex'), ...levelLines(L, 2), { label: 'Trained', v: 2 }, { label: `${e.preset} armor`, v: pr.ac }], tg('ac')),
      fort: stat('eidolon', nm, 'save:fortitude', 'Fortitude', [{ label: 'Con', v: m.Con }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('fortitude', 'con')),
      ref: stat('eidolon', nm, 'save:reflex', 'Reflex', [{ label: 'Dex', v: m.Dex }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('reflex', 'dex')),
      will: stat('eidolon', nm, 'save:will', 'Will', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Expert', v: 4 }], tg('will', 'wis')),
      perc: stat('eidolon', nm, 'perception', 'Perception', [{ label: 'Wis', v: m.Wis }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('perception')),
      atk: stat('eidolon', nm, `strike:unarmed:${slug(t.attack)}`, t.attack, [{ label: `Str (${e.preset})`, v: pr.str }, ...boostLine('Str'), ...levelLines(L, 2), { label: L >= 5 ? 'Expert' : 'Trained', v: L >= 5 ? 4 : 2 }], tg('attack', 'str')),
    }
    pets.push({ id: 'eidolon', name: nm, kind: 'Eidolon', sub: `${e.type} · ${e.preset}`, sharedHp: true, hp: byKey.hp, st, attack: t.attack, dmg: `${L >= 7 ? 2 : 1}d8+${m.Str + sapped('eidolon')} P`, speed: '25 ft', size: 'Medium', senses: 'darkvision',
      mods: m, abilities: [[e.type + ' eidolon', t.text], ...e.evolutions.map((n) => [n, 'Evolution feat (toy).'])] })
  }
  if (P.follower) pets.push({ id: 'follower', name: petName('follower'), kind: 'Follower', sub: P.follower.type ? `${P.follower.tier} ${P.follower.type}` : P.follower.tier, unsupported: P.follower.unsupported, abilities: [] })
  return pets
}

const signed = (l) => ({ text: l.value >= 0 ? `+${l.value}` : `${l.value}`, label: l.label, struck: l.struck, note: l.note, ...(l.custom ? { override: true } : {}) })
const ATTRIBUTE = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }

/** The engine's pets the character has at this level, in the cards' shape. */
function companions({ byKey }) {
  if (!view.value) return []
  const { sheet } = view.value
  return view.value.pets.filter((p) => !p.planned).map((p) => {
    const name = petName(p.key)
    const card = { id: p.key, name, kind: p.label, sub: p.sub, note: p.note, credit: p.credit, size: p.size, senses: p.senses?.join(', '), abilities: p.abilities, mods: Object.fromEntries(Object.entries(p.mods || {}).map(([k, v]) => [ATTRIBUTE[k], v])) }
    if (!p.stats) return card
    const row = (id) => byKey[p.stats[id]]
    const attacks = p.attacks.map((a) => {
      const damage = sheet.stats[a.damage]
      const atk = byKey[a.attack]
      // The damage is part of the attack's Breakdown, as a character's Strike is.
      Object.assign(atk, {
        dmg: a.text, dmgKey: a.damage,
        dmgLines: [{ text: `${a.dice.number}d${a.dice.faces}`, label: 'Damage dice' }, ...damage.lines.map(signed), ...a.dice.extra.map((x) => ({ text: `+${x.bonus} ${x.type}`, label: 'Incredible type' }))],
        situational: [...atk.situational, ...damage.situational.map(situational)],
      })
      byKey[a.damage] = { key: a.damage, label: `${name} ${damage.label}`, value: damage.value, lines: damage.lines.map(line), who: p.key }
      return { name: a.name, traits: a.traits, atk, text: a.text }
    })
    return {
      ...card, hp: row('hp'), st: { ac: row('ac'), fort: row('save:fortitude'), ref: row('save:reflex'), will: row('save:will'), perc: row('perception'), atk: attacks[0]?.atk },
      attack: attacks[0]?.name, dmg: attacks[0]?.text, attacks,
      speeds: p.speeds.map((x) => ({ type: x.type, row: byKey[x.stat] })),
      skills: Object.keys(p.stats).filter((id) => id.startsWith('skill:')).map((id) => ({ name: sheet.stats[p.stats[id]].label, rank: sheet.stats[p.stats[id]].rank, row: row(id) })),
    }
  })
}
