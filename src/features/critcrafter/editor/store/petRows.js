// The pets as the cards show them. Their numbers are the engine's (stats `pet:<key>:<stat>`).
import { petName } from './state.js'
import { attackText } from '../../engine/index.js'
import { view } from './session.js'
import { line, situational } from './rows.js'

const signed = (l) => ({ text: l.value >= 0 ? `+${l.value}` : `${l.value}`, label: l.label, struck: l.struck, note: l.note, ...(l.custom ? { override: true } : {}) })
const ATTRIBUTE = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }

/** The engine's pets the character has at this level, in the cards' shape. `byKey`: the rows being built (engine.js). */
export function petRows({ byKey }) {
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
        dmgLines: [{ text: `${a.dice.number}d${a.dice.faces}`, label: 'Damage dice' }, ...damage.lines.map(signed), ...a.dice.extra.map((x) => (x.faces ? { text: `+${x.number}d${x.faces} ${x.type}`, label: x.from } : { text: `+${x.bonus} ${x.type}`, label: 'Incredible type' }))],
        situational: [...atk.situational, ...damage.situational.map(situational)],
      })
      byKey[a.damage] = { key: a.damage, label: `${name} ${damage.label}`, value: damage.value, lines: damage.lines.map(line), who: p.key, damageWith: (bonus) => attackText(a.dice, bonus) }
      return { name: a.name, traits: a.traits, atk, text: a.text }
    })
    // A pet that doesn't strike shows a skill in the Strike's place.
    const head = attacks[0]?.atk || (p.headline && row(p.headline))
    return {
      ...card, hp: p.sharedHp ? byKey.hp : row('hp'), headDc: !!attacks[0]?.dc, st: { ac: row('ac'), fort: row('save:fortitude'), ref: row('save:reflex'), will: row('save:will'), perc: row('perception'), atk: head },
      attack: (attacks[0]?.dc ? 'DC' : attacks[0]?.name) || (p.headline && sheet.stats[p.stats[p.headline]].label), dmg: attacks[0]?.text, attacks,
      speeds: p.speeds.map((x) => ({ type: x.type, row: byKey[x.stat] })),
      skills: Object.keys(p.stats).filter((id) => id.startsWith('skill:')).map((id) => ({ name: sheet.stats[p.stats[id]].label, rank: sheet.stats[p.stats[id]].rank, row: row(id) })),
    }
  })
}
