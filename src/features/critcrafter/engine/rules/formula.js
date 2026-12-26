// The arithmetic in rule element values: "ternary(gte(@actor.level,17),3,2)", "max(1,floor(@actor.level/2))".
// `lookup(path)` answers "actor.level". Returns null when a path has no answer (a weapon's or a target's number).

const FUNCTIONS = {
  min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, sign: Math.sign,
  clamp: (lo, x, hi) => Math.min(Math.max(x, lo), hi),
  gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b, ne: (a, b) => a !== b,
  and: (...xs) => xs.every(Boolean), or: (...xs) => xs.some(Boolean), not: (x) => !x,
  btwn: (x, lo, hi) => x >= lo && x <= hi,
  ternary: (c, a, b) => (c ? a : b),
  when: (c, v) => (c ? v : undefined),
  match: (...xs) => xs.find((x) => x !== undefined),
}
const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|(@[\w.:-]+)|([A-Za-z]+)|([-+*/(),]))/y

function tokens(text) {
  const out = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < text.trimEnd().length) {
    const m = TOKEN.exec(text)
    if (!m) return null
    out.push(m[1] !== undefined ? { n: Number(m[1]) } : m[2] ? { path: m[2].slice(1) } : m[3] ? { fn: m[3] } : { op: m[4] })
  }
  return out
}

class Unanswered extends Error {}

/** Does this text hold a formula, rather than a plain word such as "elf"? */
export const isFormula = (text) => /@|^\s*-?[\d(]|\w+\(/.test(text)

export function evaluate(value, lookup) {
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return null
  const list = tokens(value)
  if (!list?.length) return null
  let i = 0
  const op = (...ops) => (ops.includes(list[i]?.op) ? list[i++].op : null)
  const expect = (o) => { if (!op(o)) throw new Unanswered(`expected ${o}`) }
  function atom() {
    if (op('-')) return -atom()
    if (op('(')) { const v = sum(); expect(')'); return v }
    const t = list[i++]
    if (t?.n !== undefined) return t.n
    if (t?.path) {
      const v = lookup(t.path)
      if (typeof v !== 'number') throw new Unanswered(t.path)
      return v
    }
    if (t?.fn && FUNCTIONS[t.fn]) {
      expect('(')
      const args = []
      if (!op(')')) { do args.push(sum()); while (op(',')); expect(')') }
      return FUNCTIONS[t.fn](...args)
    }
    throw new Unanswered(value)
  }
  function product() { let v = atom(); for (let o; (o = op('*', '/'));) v = o === '*' ? v * atom() : v / atom(); return v }
  function sum() { let v = product(); for (let o; (o = op('+', '-'));) v = o === '+' ? v + product() : v - product(); return v }
  try {
    const v = sum()
    return i === list.length && typeof v === 'number' && Number.isFinite(v) ? v : null
  } catch (e) {
    if (e instanceof Unanswered) return null
    throw e
  }
}
