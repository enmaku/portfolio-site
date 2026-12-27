// #881: what the Edit modifier dialog saves from what was typed, and what it must say before it does. The saved format keeps whole
// numbers only (the store cuts a fraction the same way), so a typed fraction is cut here too rather than previewed as itself. A note
// belongs to its modifier, so a 0, which removes the modifier, does not take the note away without a word (CONTEXT: a custom
// modifier is never silently dropped).
export function modDraft(rawAmount, rawNote) {
  const num = Number(rawAmount)
  const amount = Math.trunc(num) || 0
  const note = String(rawNote ?? '').trim()
  const warnings = []
  if (!Number.isInteger(num)) warnings.push(`Whole numbers only: ${String(rawAmount).trim()} saves as ${amount}.`)
  if (!amount && note) warnings.push('A 0 modifier is removed, so this note is not kept.')
  return { amount, note: amount ? note : '', warnings }
}
