// { type: 'mark', label }: a history entry for a change the engine doesn't hold yet (the toy gear, table state, spells and pets kept by
// editor/store/toy). Delete it with the last of them.
export default (character, { label }) => ({ character: { ...character, marks: (character.marks || 0) + 1 }, label })
