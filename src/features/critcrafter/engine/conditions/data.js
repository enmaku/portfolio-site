// Player Core's conditions ("Conditions" appendix), checked against the rules bundle's `condition:*` entries (Foundry pf2e, ORC, titled
// Pathfinder Player Core), whose text the screens show; conditions.test.js holds the two together. Left out: Broken, which only objects
// have. Cursebound is Player Core 2's.
// `fx(has, value, level)` returns the lines the condition puts on a number: `has(...selectors)` asks what the number is known by.
// A line with `situational` is listed and never summed. `text` stands in where the bundle has none.

const status = (value) => ({ type: 'status', value })
const circumstance = (value) => ({ type: 'circumstance', value })
const sometimes = (text, line = { value: 0, type: 'untyped' }) => ({ ...line, situational: text })
/** A status penalty of the condition's value to every number with one of these selectors. */
const penalty = (...selectors) => (has, v) => (has(...selectors) ? [status(-v)] : [])

const ATTITUDES = ['helpful', 'friendly', 'indifferent', 'unfriendly', 'hostile']
// A valued condition without `max` has no cap in the rules; 20 stands in for one.
// One attitude at a time.
const attitude = (id, name) => ({ id, name, overrides: ATTITUDES.filter((a) => a !== id), replaces: ATTITUDES })

export const CONDITIONS = [
  { id: 'blinded', name: 'Blinded', overrides: ['dazzled'], fx: (has) => (has('perception') ? [status(-4)] : []) },
  { id: 'clumsy', name: 'Clumsy', valued: true, common: true, fx: penalty('dex-based') },
  { id: 'concealed', name: 'Concealed' },
  { id: 'confused', name: 'Confused', implies: ['off-guard'] },
  { id: 'controlled', name: 'Controlled' },
  // Player Core 2. What it does is the oracle's curse: see curse.js. Its most is 2, 3 or 4 by the character's features.
  { id: 'cursebound', name: 'Cursebound', valued: true, max: 4, oracle: true },
  { id: 'dazzled', name: 'Dazzled' },
  { id: 'deafened', name: 'Deafened', fx: (has) => {
    if (has('initiative')) return [status(-2)]
    return has('perception', 'skill-check') ? [sometimes('−2 status on checks that involve sound', status(-2))] : []
  } },
  { id: 'doomed', name: 'Doomed', valued: true, max: 4 },
  { id: 'drained', name: 'Drained', valued: true, common: true, fx: (has, v, level) => {
    if (has('hp')) return [{ type: 'untyped', value: -v * Math.max(1, level), label: `Drained ${v} (${v} × level ${level})` }]
    return has('con-based') ? [status(-v)] : []
  } },
  { id: 'dying', name: 'Dying', valued: true, max: 4, implies: ['unconscious'] },
  { id: 'encumbered', name: 'Encumbered', implies: ['clumsy:1'], fx: (has) => (has('all-speeds') ? [{ type: 'untyped', value: -10 }] : []) },
  { id: 'enfeebled', name: 'Enfeebled', valued: true, common: true, fx: penalty('str-based', 'str-damage') },
  { id: 'fascinated', name: 'Fascinated', fx: (has) => (has('perception', 'skill-check') ? [status(-2)] : []) },
  { id: 'fatigued', name: 'Fatigued', common: true, fx: (has) => (has('ac', 'saving-throw') ? [status(-1)] : []) },
  { id: 'fleeing', name: 'Fleeing' },
  attitude('friendly', 'Friendly'),
  { id: 'frightened', name: 'Frightened', valued: true, common: true, fx: penalty('all') },
  { id: 'grabbed', name: 'Grabbed', common: true, implies: ['off-guard', 'immobilized'] },
  attitude('helpful', 'Helpful'),
  { id: 'hidden', name: 'Hidden' },
  attitude('hostile', 'Hostile'),
  { id: 'immobilized', name: 'Immobilized' },
  attitude('indifferent', 'Indifferent'),
  { id: 'invisible', name: 'Invisible' },
  { id: 'observed', name: 'Observed' },
  { id: 'off-guard', name: 'Off-guard', common: true, fx: (has) => (has('ac') ? [circumstance(-2)] : []) },
  { id: 'paralyzed', name: 'Paralyzed', implies: ['off-guard'] },
  { id: 'persistent', name: 'Persistent damage', entry: 'condition:persistent-damage', detail: true, common: true },
  { id: 'petrified', name: 'Petrified' },
  { id: 'prone', name: 'Prone', common: true, implies: ['off-guard'], fx: (has) => {
    if (has('attack-roll')) return [circumstance(-2)]
    return has('ac') ? [sometimes('+4 circumstance against ranged attacks if you Take Cover', circumstance(4))] : []
  } },
  { id: 'quickened', name: 'Quickened' },
  { id: 'restrained', name: 'Restrained', overrides: ['grabbed'], implies: ['off-guard', 'immobilized'] },
  { id: 'sickened', name: 'Sickened', valued: true, common: true, fx: penalty('all'),
    text: 'You feel ill. Sickened always includes a value. You take a status penalty equal to this value on all your checks and DCs. You can\'t willingly ingest anything. You can spend an action retching to attempt a Fortitude save against the DC of what made you sickened, and reduce the value on a success.' },
  { id: 'slowed', name: 'Slowed', valued: true },
  { id: 'stunned', name: 'Stunned', valued: true, overrides: ['slowed'] },
  { id: 'stupefied', name: 'Stupefied', valued: true, common: true, fx: (has, v) => [
    ...(has('int-based', 'wis-based', 'cha-based') ? [status(-v)] : []),
    ...(has('spell-attack', 'spell-dc') ? [sometimes(`casting needs a DC ${5 + v} flat check`)] : []),
  ] },
  { id: 'unconscious', name: 'Unconscious', implies: ['blinded', 'off-guard'], fx: (has) => (has('ac', 'perception', 'reflex') ? [status(-4)] : []) },
  { id: 'undetected', name: 'Undetected' },
  attitude('unfriendly', 'Unfriendly'),
  { id: 'unnoticed', name: 'Unnoticed', implies: ['undetected'] },
  { id: 'wounded', name: 'Wounded', valued: true, common: true, max: 3 },
].map((c) => ({ entry: `condition:${c.id}`, ...c, ...(c.valued ? { max: c.max ?? 20 } : {}) }))

export const BY_CONDITION = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]))
