// Wording for the versatile grip control (#955): one hand is singular, in words, so a screen reader never hears "1 hands".
const WORDS = ['zero', 'one', 'two']
const word = (n) => WORDS[n] ?? String(n)
const handed = (n) => `${word(n)}-handed grip`
const other = (n) => (n === 1 ? 2 : 1)
const swap = (n) => `switch to ${word(other(n))} hand${other(n) === 1 ? '' : 's'}`

export const gripTip = (n) => `${handed(n)}: tap to ${swap(n)}`
export const gripName = (name, n) => `${name}: ${handed(n)}: ${swap(n)}`
