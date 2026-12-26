// The editor's store: what the screens import. A thin adapter between them and the character engine (../../engine), plus the toy
// parts that no engine ticket has replaced yet.
//   state.js    what the screens read: the character's choices copied from the engine, and what is open on screen
//   session.js  the engine's session: apply, commit (toy changes), play, undo / redo / revertTo, startWalk
//   slots.js    the engine's plan slots in the shape the screens use
//   plan.js     picks: setPick, clearSlot, optionsFor, choiceFor, slotStatus, slotText, issues, todos, setLevel, setModifier
//               problemsOf, checksOf, neededBy (prerequisites and their repairs)
//   engine.js   `engine`: every number, by stat key, with its lines (rows.js adds the conditions)
//   strikes.js  the weapons' Strikes, with the toy runes on top
//   hands.js    held, worn and raised; gearRows.js the rows of state.gear
//   play.js     hit points and rests
//   presets.js  opening a character: a blank one or a sample
//   toy/        toy numbers and steps on top of the engine; see the notes in each file for the ticket that ends it
// state.js comes first: modules that import this file while it is still loading can already read `state`.
export * from './state.js'
export * from './session.js'
export { VARIANT_CAT } from './slots.js'
export * from './plan.js'
export * from './engine.js'
export * from './hands.js'
export { proficiencyText } from './strikes.js'
export * from './play.js'
export * from './presets.js'
