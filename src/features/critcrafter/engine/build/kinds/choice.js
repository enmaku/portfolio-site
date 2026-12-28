// A choice inside an entry (Assurance's skill, a fighter's Acrobatics or Athletics). The answer is one of the listed values, which can be
// anything the rules data uses; the character keeps its id (answerId), and the interface names each option by it.
import { test } from '../../rules/predicate.js'
import { rolled, answerId } from '../../rules/elements/choiceSet.js'
import { isLore, skillName, RANKS } from '../../text/labels.js'
import { answerOf } from '../../character.js'
import { runeHost, runeName } from '../../gear/runes.js'
import { loreNamed } from '../lores.js'

const idOf = (o) => o.id ?? answerId(o)
const find = (slot, id) => slot.options().find((o) => String(idOf(o)) === String(id))
/** What an answer the rules no longer offer is called: the entry's name, or a rune's by the words the rune list uses ("Greater astral"). */
const nameOf = (build, value) => {
  const entry = typeof value === 'string' ? build.book.get(value) : null
  if (!entry) return String(value)
  return runeHost(entry) ? runeName(entry) : entry.name
}

export default {
  store(value, { build, slot }) {
    if (value === null || value === undefined || value === '') return undefined
    const o = find(slot, value)
    if (o) return idOf(o)
    // An answer the rules no longer offer is kept and flagged (see problems): choosing it again is a no-op, so that its step opens.
    const held = slot.inst.selections?.[slot.flag] ?? answerOf(build.character, slot.id)
    if (held !== undefined && held !== null && String(held) === String(value)) return held
    // A Lore is a skill too: what trains any skill trains one of any name.
    if (slot.custom === 'lore' || (slot.trains && /^lore:| lore$/i.test(value))) return loreNamed(build, slot.level, value)
    if (!slot.custom) throw new Error(`${slot.id}: "${value}" is not one of its options`)
    return value
  },
  text: ({ build, slot, value }) => (value === undefined || value === null ? '' : typeof value === 'string' && isLore(value) ? skillName(value) : find(slot, value)?.label || nameOf(build, value)),
  filled: ({ value }) => value !== undefined && value !== null,
  problems({ build, slot, value }) {
    // The rules may have swapped the answer for its twin that fits (see `fitting` in choiceSet.js).
    const used = slot.inst.selected[slot.flag]
    const o = find(slot, used === undefined || typeof used === 'object' ? value : used)
    if (!o) return slot.custom ? [] : [{ code: 'not-an-option', ok: false, text: nameOf(build, value), why: 'no longer one of the options' }]
    const twice = slot.distinct && build.inPlay(slot.level).some((e) => e !== slot.inst && e.entry === slot.inst.entry && e.level <= slot.inst.level && e.selected[slot.flag] === used)
    if (twice) return [{ code: 'taken-twice', ok: false, text: o.label, why: `each ${slot.from} takes a different one` }]
    if (o.why) return [{ code: 'not-open', ok: false, text: o.label, why: o.why }]
    const have = optionsAt(build, slot)
    if (!o.predicate || test(o.predicate, have) !== false) return []
    // A skill choice repeated by a later one of the same entry: the repeat is why it can't be taken.
    if (slot.ranks && earlierAnswer(build, slot, used)) return [{ code: 'taken-twice', ok: false, text: o.label, why: 'each skill takes a different one' }]
    const why = slot.ranks ? lack(o, String(idOf(o)), build.atWithout(slot.level, slot.inst, slot.flag).skills[String(idOf(o))] || 0, have).toLowerCase() : 'not open to this character'
    return [{ code: 'not-open', ok: false, text: o.label, why }]
  },
  choice({ build, slot }) {
    const have = optionsAt(build, slot)
    const { skills } = build.atWithout(slot.level, slot.inst, slot.flag)
    const shown = slot.options().map((o) => {
      const id = String(idOf(o))
      const fits = test(o.predicate, have) !== false
      const rank = slot.ranks ? skills[id] || 0 : undefined
      return { id, name: o.label, rank, why: o.why ? o.why : fits ? '' : slot.ranks ? lack(o, id, rank, have) : 'Not open to this character' }
    })
    return {
      ...(slot.needs && !shown.length ? { needs: slot.needs } : {}),
      count: 1, custom: slot.custom, ...(slot.trains ? { lores: build.book.lores.map(skillName) } : {}),
      // Of two that read the same, the one that fits (see `fitting` in choiceSet.js).
      options: shown.filter((o) => o === (shown.find((x) => x.name === o.name && !x.why) || shown.find((x) => x.name === o.name))),
    }
  },
}
/** Whether an earlier skill choice inside the same entry already takes this answer. */
function earlierAnswer(build, slot, used) {
  if (used === undefined) return false
  const home = slot.id.slice(0, slot.id.indexOf('#'))
  const at = build.slots.indexOf(slot)
  return Object.entries(slot.inst.selected).some(([flag, answer]) => {
    if (flag === slot.flag || answer !== used) return false
    const other = build.bySlot.get(`${home}#${flag}`)
    return !!other?.ranks && build.slots.indexOf(other) < at
  })
}
/** Why a skill of this rank isn't an option: it has to be better first, or it is already past it. */
function lack({ predicate }, id, rank, have) {
  const better = RANKS.findIndex((_, r) => r > rank && test(predicate, have.with([], (term) => (term === `skill:${id}:rank` ? r : null))) !== false)
  if (better < 0) return `Already ${RANKS[rank].toLowerCase()}`
  return rank ? `Not ${RANKS[better].toLowerCase()}` : 'Not trained'
}
/** What an option is tested against: the character without this choice's own answer, unless the same entry taken again says it too. */
function optionsAt(build, slot) {
  const { inst, flag } = slot
  const mine = inst.selected[flag]
  const have = ((slot.formOptions || inst.formOptions)?.() || build.options).with([], skillsAt(build, slot))
  const own = mine === undefined ? null : rolled(build, slot.rollOption, mine)
  const again = build.entries.some((e) => e !== inst && e.entry === inst.entry && e.selected[flag] === mine)
  // Nor what a rule element of the entry sets from the answer (a gate junction can be taken once), unless an earlier entry set it too.
  const said = build.gained.filter((g) => g.inst === inst && mine !== undefined && g.option.endsWith(`:${mine}`)
    && !build.gained.some((x) => x.inst !== inst && x.option === g.option && x.inst.level <= inst.level)).map((g) => g.option)
  return said.reduce((o, option) => o.without(option), own && !again ? have.without(own) : have)
}
/** Ranks at the slot's own level, without what the entry itself does. */
function skillsAt(build, slot) {
  const actor = build.atWithout(slot.level, slot.inst, slot.flag)
  return (term) => {
    const save = term.match(/^save:(.+):rank$/)
    if (save) return actor.data.system.saves[save[1]]?.rank || 0
    const m = term.match(/^skill:(.+):rank$/)
    return m ? actor.skills[m[1]] || 0 : term === 'self:level' ? slot.level : null
  }
}
