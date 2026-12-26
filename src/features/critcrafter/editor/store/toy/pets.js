// The pets as the cards show them. Their numbers are the engine's (stats `pet:<key>:<stat>`). Toy: the eidolon, from
// made-up advancement (#663), until its ticket gives it a module in engine/pets.
import { state, petName } from '../state.js'
import { view } from '../session.js'
import { line, situational } from '../rows.js'
import { EIDOLON_TYPES } from '../../pets/petData.js'
import { levelLines } from './levelLines.js'
import { conditioned } from '../../../engine/index.js'

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
/** What a pet's number is known by, for the conditions on it: 'ac', 'hp', 'perception', 'attack', a save or a skill with its attribute. */
function tg(kind, abil) {
  if (kind === 'ac') return ['ac', 'dex-based', 'all']
  if (kind === 'hp') return ['hp']
  if (kind === 'attack') return ['attack', 'attack-roll', `${abil}-based`, 'all']
  if (kind === 'perception') return ['perception', 'wis-based', 'all']
  return [kind, ['fortitude', 'reflex', 'will'].includes(kind) ? 'saving-throw' : 'skill-check', `${abil}-based`, 'all']
}

/** `add` and `byKey` are the rows being built (store/engine.js); `mods` the character's attribute modifiers. */
export function petRows({ add, byKey, L }) {
  const pets = []
  const P = state.pets
  const stat = (who, name, k, label, parts, selectors) => add(`pet:${who}:${k}`, `${name} ${label}`, parts, {}, selectors, who)
  // Damage a condition takes off a Strength attack (enfeebled).
  const sapped = (who) => conditioned([], ['str-damage'], state.conds[who] || [], L).delta
  pets.push(...companions({ byKey }))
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
    const card = { id: p.key, name, kind: p.label, repairOnly: p.repairOnly, sharedHp: p.sharedHp, damageRules: p.damageRules, immune: p.immune, sub: p.sub, note: p.note, credit: p.credit, size: p.size, senses: p.senses?.join(', '), abilities: p.abilities, mods: Object.fromEntries(Object.entries(p.mods || {}).map(([k, v]) => [ATTRIBUTE[k], v])) }
    if (!p.stats) return card
    const row = (id) => byKey[p.stats[id]]
    const attacks = p.attacks.map((a) => {
      // An action that asks for a save shows its DC: the damage dice have nothing to add up.
      if (a.dc) return { name: a.name, traits: a.traits, atk: byKey[a.attack], text: `${a.text}, ${a.save}`, dc: true }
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
    // A pet that doesn't strike shows a skill in the Strike's place.
    const head = attacks[0]?.atk || (p.headline && row(p.headline))
    return {
      ...card, hp: p.sharedHp ? byKey.hp : row('hp'), headDc: !!attacks[0]?.dc, st: { ac: row('ac'), fort: row('save:fortitude'), ref: row('save:reflex'), will: row('save:will'), perc: row('perception'), atk: head },
      attack: (attacks[0]?.dc ? `${attacks[0].name} DC` : attacks[0]?.name) || (p.headline && sheet.stats[p.stats[p.headline]].label), dmg: attacks[0]?.text, attacks,
      speeds: p.speeds.map((x) => ({ type: x.type, row: byKey[x.stat] })),
      skills: Object.keys(p.stats).filter((id) => id.startsWith('skill:')).map((id) => ({ name: sheet.stats[p.stats[id]].label, rank: sheet.stats[p.stats[id]].rank, row: row(id) })),
    }
  })
}
