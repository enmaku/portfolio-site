// The character as the engine holds it: the choices of the native format, nothing derived. Never changed in place: every
// helper returns a new character, so an undo step is just the one before.
//   slots: { [slotId]: { level, kind, value, category?, grantedBy?, acknowledged?, imported? } }, only filled ones. `kind` 'granted' holds the
//   choices inside an entry that came by itself. `acknowledged`: codes of the problems the user accepted (plan.js).
//   A picked entry's value is a ref { id, name, selections? }; selections holds the choices inside it by flag.
//   inventory.items: the native format's items { uid, item: { id, name }, qty, in, worn?, held?, invested?, nickname?, … }: see gear/.
//   inventory.money: { pp, gp, sp, cp }.
//   table: table state, which no saved character holds: { raised: uid | null, grips: { uid: hands of a weapon put away } }.

export const blankCharacter = () => ({
  name: '', details: {}, level: 1, variants: {}, slots: {}, modifiers: [], table: { raised: null, grips: {} },
  // As in the format. Tickets that bring rules for one of them change it through actions; until then it only passes through.
  spellcasting: { sources: [] }, inventory: { items: [], money: { pp: 0, gp: 0, sp: 0, cp: 0 } }, pets: [], baselines: [],
})

export const valueOf = (character, slotId) => character.slots[slotId]?.value
export const refOf = (character, slotId) => {
  const v = valueOf(character, slotId)
  return v && !Array.isArray(v) && (v.id || v.unsupported) ? v : null
}

export function withSlot(character, slotId, stored) {
  const slots = { ...character.slots }
  if (stored) slots[slotId] = stored
  else delete slots[slotId]
  return { ...character, slots }
}

/** "class#fighterSkill" is the choice `fighterSkill` inside the entry kept in slot "class". */
export const choiceId = (home, flag) => `${home}#${flag}`
export function splitChoice(slotId) {
  const at = slotId.indexOf('#')
  return at < 0 ? null : { home: slotId.slice(0, at), flag: slotId.slice(at + 1) }
}

/** The stored answer of any slot id, choices inside an entry included. */
export function answerOf(character, slotId) {
  const inner = splitChoice(slotId)
  return inner ? valueOf(character, inner.home)?.selections?.[inner.flag] : valueOf(character, slotId)
}
