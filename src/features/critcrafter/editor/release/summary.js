// The words of the Rules updated banner.
const count = (n, one, many) => (n ? [`${n} ${n === 1 ? one : many}`] : [])

/** Whether an upgrade (the engine's `session.upgrade`) changed anything the player should hear of. */
export const affects = (u) => !!u && (u.numbers === null || !!(u.renamed.length || u.numbers.length || u.unresolved.length))

export function summaryLine({ renamed, numbers, unresolved }) {
  const parts = [
    ...count(renamed.length, 'renamed', 'renamed'), ...count(numbers?.length, 'number changed', 'numbers changed'),
    ...count(unresolved.length, 'unresolved', 'unresolved'), ...(numbers === null ? ["numbers couldn't be compared"] : []),
  ]
  return `Rules updated since this character was last saved: ${parts.join(', ')}`
}
