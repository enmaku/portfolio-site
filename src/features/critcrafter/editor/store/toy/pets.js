// Toy: the pets' numbers, from their build records (#663). Made-up advancement; the shape (Breakdown lines named after the choice that gave
// them) is the point. The pet tickets move these into the engine as `pet:<key>:<stat>` stats and delete this.
import { state, petName } from '../state.js'
import { ANIMALS, INCREDIBLE, EIDOLON_TYPES, FA_BY } from '../../pets/petData.js'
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
  if (P.companion) {
    const c = P.companion; const a = ANIMALS[c.animal] || ANIMALS.Wolf; const nm = petName('companion')
    const mature = L >= 4; const inc = L >= 8 && c.incredible ? INCREDIBLE[c.incredible] : null; const spec = L >= 14 && c.spec
    const m = (k) => a[k] + (mature ? 1 : 0) + (inc?.[k] || 0)
    const hp = stat('companion', nm, 'hp', 'max HP', [{ label: `${c.animal} (ancestry HP)`, v: a.hp }, { label: `(6 + Con ${sg(m('con'))}) × level ${L}`, v: (6 + m('con')) * L }], tg('hp'))
    const st = {
      ac: stat('companion', nm, 'ac', 'AC', [{ label: 'Base', v: 10 }, { label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...lineIf(inc, c.incredible, inc?.ac), ...lineIf(c.barding, 'Barding', 1)], tg('ac')),
      fort: stat('companion', nm, 'save:fortitude', 'Fortitude', [{ label: 'Con', v: m('con') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('fortitude', 'con')),
      ref: stat('companion', nm, 'save:reflex', 'Reflex', [{ label: 'Dex', v: m('dex') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('reflex', 'dex')),
      will: stat('companion', nm, 'save:will', 'Will', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('will', 'wis')),
      perc: stat('companion', nm, 'perception', 'Perception', [{ label: 'Wis', v: m('wis') }, ...levelLines(L, 2), { label: mature ? 'Expert (Mature)' : 'Trained', v: mature ? 4 : 2 }], tg('perception')),
      atk: stat('companion', nm, `strike:unarmed:${slug(a.attack)}`, a.attack, [{ label: 'Str', v: m('str') }, ...levelLines(L, 2), { label: 'Trained', v: 2 }], tg('attack', 'str')),
    }
    const dice = (mature ? 2 : 1) + (L >= 14 ? 1 : 0)
    const die = a.die + (inc?.dmg || 0)
    pets.push({ id: 'companion', name: nm, kind: 'Animal companion', sub: `${L >= 8 && c.incredible ? c.incredible : mature ? 'Mature' : 'Young'} ${c.animal}${spec ? ' · ' + c.spec : ''}`, hp, st, attack: a.attack, dmg: `${dice}d${die}+${m('str') + sapped('companion')} ${a.type}`,
      speed: `${a.speed + (spec === 'Racer' ? 10 : 0)} ft${a.fly ? ', fly ' + a.fly + ' ft' : ''}${a.climb ? ', climb ' + a.climb + ' ft' : ''}${a.swim ? ', swim ' + a.swim + ' ft' : ''}`,
      size: mature ? (a.size === 'Small' ? 'Medium' : 'Large') : a.size, senses: a.senses, mods: { Str: m('str'), Dex: m('dex'), Con: m('con'), Wis: m('wis') },
      abilities: [['Support benefit', a.support], ...(L >= 8 && c.incredible ? [['Advanced maneuver: ' + a.maneuver, 'A two-action special attack (toy).'], [c.incredible, INCREDIBLE[c.incredible].text]] : []), ...(spec ? [[c.spec, 'Specialization (toy).']] : [])] })
  }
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
