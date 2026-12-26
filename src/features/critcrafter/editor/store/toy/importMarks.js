// Toy: which answers of an imported sample came from Pathbuilder ('imported') or were guessed ('guessed'). A mark goes when the answer
// changes. The import tickets replace this with the native format's `imported` marks.
let marks = {}
const keyOf = (s) => JSON.stringify(s.value)

export function setMarks(plan, guessed = null) {
  marks = guessed ? Object.fromEntries(plan.filter((s) => s.value !== undefined).map((s) => [s.id, { key: keyOf(s), mark: guessed.includes(s.id) ? 'guessed' : 'imported' }])) : {}
}
export const marksNow = () => marks
export const restoreMarks = (saved) => { marks = saved || {} }
export const markOf = (s) => (s.value !== undefined && marks[s.id]?.key === keyOf(s) ? marks[s.id].mark : null)
