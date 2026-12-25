// Toy: Strikes, from the weapons in the toy gear (#668, #673). The weapon ticket (#724) moves them into the engine as `strike:<uid>` stats.
import { state, shown, notCarried } from '../state.js'
import { ITEM } from '../../gear/gearData.js'
import { propStatus, statusNote, fundName } from '../../runes/runeRules.js'
import { levelLines } from './levelLines.js'
import { target as tg } from '../rows.js'

const sg = (n) => (n >= 0 ? `+${n}` : `${n}`)

/** `abp`: the automatic bonuses at this level, or null. `active`: the character's conditions in effect. */
export function strikes({ add, mods, L, abp, active }) {
  return state.gear.filter((g) => !notCarried(g) && ITEM[g.id]?.weapon).map((item) => {
    const c = ITEM[item.id].weapon
    const w = { name: item.name, die: '1' + c.die, type: c.type, traits: c.traits, abil: c.melee ? 'Str' : 'Dex', melee: c.melee, finesse: !!c.finesse }
    const a = w.finesse ? Math.max(mods.Str, mods.Dex) : mods[w.abil]
    const useAbil = w.finesse ? (mods.Dex >= mods.Str ? 'Dex' : 'Str') : w.abil
    const pot = state.abp ? abp.atk : item.runes?.pot || 0
    const potLine = pot ? [{ label: state.abp ? 'Attack potency (automatic bonus progression)' : `+${pot} weapon potency rune`, v: pot }] : []
    const r = add('strike:' + item.uid, `${shown(item)} Strike`, [{ label: useAbil, v: a }, ...levelLines(L, 2), { label: 'Trained', v: 2 }, ...potLine], {}, tg('check', useAbil.toLowerCase(), 'attack', w.melee ? 'melee' : 'ranged'))
    const atk = r.value
    const enf = active.find((c) => c.id === 'enfeebled' && !c.suppressedBy)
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
    return { ...w, item, atk, key: 'strike:' + item.uid, dmg: `${dice}${dieSize}${dmgBonus ? sg(dmgBonus) : ''} ${w.type}${extra.length ? ' + ' + extra.join(' + ') : ''}`, lines: r.lines, runes: ps }
  })
}
