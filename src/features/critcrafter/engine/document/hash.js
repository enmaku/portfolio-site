// The hash of a character's choices: SHA-256 of their RFC 8785 canonical JSON. Worked out here, in plain JavaScript, rather than
// with Web Crypto: that one only answers later, and a document has to be written in one go, its hash and its numbers from the same
// moment. It guards nothing, it only tells whether a snapshot still belongs to its choices.

/** RFC 8785: no spaces, keys in UTF-16 order, numbers and strings as JSON.stringify writes them. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v ?? null)).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

export const choicesHash = (choices) => `sha256:${sha256(canonicalJson(choices))}`

// FIPS 180-4. The constants are the first 32 bits of the fractional parts of the square and cube roots of the first primes.
const primes = []
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n)
const fraction = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0
const START = primes.slice(0, 8).map((p) => fraction(Math.sqrt(p)))
const K = primes.map((p) => fraction(Math.cbrt(p)))
const turn = (x, n) => (x >>> n) | (x << (32 - n))

/** The hash of a text's UTF-8 bytes, in hexadecimal. */
export function sha256(text) {
  const bytes = new TextEncoder().encode(text)
  const blocks = new DataView(new ArrayBuffer(Math.ceil((bytes.length + 9) / 64) * 64))
  new Uint8Array(blocks.buffer).set(bytes)
  blocks.setUint8(bytes.length, 0x80)
  blocks.setUint32(blocks.byteLength - 8, Math.floor(bytes.length / 2 ** 29))
  blocks.setUint32(blocks.byteLength - 4, bytes.length << 3)
  const hash = [...START]
  const w = new Int32Array(64)
  for (let at = 0; at < blocks.byteLength; at += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) { w[i] = blocks.getInt32(at + i * 4); continue }
      const a = w[i - 15]; const b = w[i - 2]
      w[i] = w[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + w[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10))
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let i = 0; i < 64; i++) {
      const one = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const two = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + one) | 0; d = c; c = b; b = a; a = (one + two) | 0
    }
    ;[a, b, c, d, e, f, g, h].forEach((x, i) => { hash[i] = (hash[i] + x) | 0 })
  }
  return hash.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('')
}
