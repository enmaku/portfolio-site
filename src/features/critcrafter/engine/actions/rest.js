// { type: 'rest', kind, max?, pets? }: a rest, applied at once, and always one entry of the history. Table state.
// `kind`: 'refocus', '8h', '24h' or 'extended'. A night gives back the Constitution modifier (at least 1) × level HP, a day and night twice that
// (Player Core, "Rest and Daily Preparations"); an extended rest gives back all of them. All but Refocus end temp HP.
// A 24 h rest then gives the character the temporary HP of an invested item that gives any (#1038).
// It does to every creature's conditions what the rules say (../conditions/index.js); where drained goes down, current HP doesn't gain
// what the maximum does.
// `pets`: [{ who, max, con, repairOnly? }] for those with their own HP, which rest by the same rule with their own Constitution.
// A `repairOnly` one (a construct) gets no HP back but from an extended rest, the downtime in which it is Repaired (#532).
// The result's `changes` says what happened to the character's HP, `pets` to each pet's (['+6 HP', '4 temp HP cleared']), and
// `conditions` to each creature's conditions: { who: { changes, kept } }.
import { restConditions, drainedLoss } from '../conditions/index.js'
import { poolOf, withPool } from '../table.js'
import { omit } from '../omit.js'
import { gearOf } from '../gear/inventory.js'
import { itemTempHp } from '../gear/tempHp.js'

/** "Whenever you Refocus, completely refill your focus pool." */
const REFILLS_POOL = new Set(['feat:domain-focus', 'feat:bonded-focus', 'feat:devoted-focus'])

/**
 * Refocus gives one focus point back (Player Core, "Refocus"), all of them with Warden's Focus and its like. A night, or longer, gives every slot, focus point and use of an
 * innate spell back, except those counted by the week, which an extended rest gives back.
 */
function restedCasting(casting, kind, view) {
  if (kind === 'refocus') {
    const used = casting.focus?.used
    if (!used) return casting
    // A feat can make Refocus fill the pool: a flag on the sheet, or a table's `refocusAll` (Bloodline Focus).
    const all = view.sheet.refocusAll || view.sheet.entries.some((e) => REFILLS_POOL.has(e.entry.id))
      || view.book.list('table').some((t) => t.refocusAll && view.build.inPlay(view.level).some((e) => e.entry.id === t.refocusAll))
    return { ...casting, focus: { used: all ? 0 : used - 1 } }
  }
  const weekly = kind === 'extended' ? [] : view.sheet.innate.filter((r) => r.per === 'week').map((r) => r.key)
  return Object.fromEntries(Object.entries(casting).map(([key, source]) => {
    if (key === 'focus') return [key, { used: 0 }]
    if (key === 'innate') return [key, { used: Object.fromEntries(Object.entries(source.used || {}).filter(([k]) => weekly.includes(k))) }]
    return [key, omit(source, 'slots', 'charges', 'extra', 'daily')]
  }))
}

export const REST_LABEL = { refocus: 'Refocus', '8h': '8 h rest', '24h': '24 h rest', extended: 'Extended rest' }
const NIGHTS = { '8h': 1, '24h': 2, extended: Infinity }

export default function rest(character, { kind, max, pets = [] }, view) {
  if (!REST_LABEL[kind]) throw new Error(`rest: no kind "${kind}"`)
  let table = character.table
  const conditions = {}
  const full = {}
  /** Rest one creature's HP pool; `who` 'self' or a pet's key. Returns what changed, in words. */
  const heal = (who, top, con, { bonus = 0, repairOnly = false, given = null } = {}) => {
    const key = who === 'self' ? undefined : who
    const pool = poolOf(table, key)
    const lost = Math.min(pool.damage, top)
    const back = kind === 'refocus' || (repairOnly && kind !== 'extended') ? 0 : Math.min(lost, NIGHTS[kind] * (Math.max(1, con) * character.level + bonus))
    full[who] = lost === back
    const applied = table.conditions[who] || []
    const done = restConditions(applied, kind, { fullHp: full[who] })
    if (applied.length) conditions[who] = { changes: done.changes, kept: done.kept }
    table = { ...table, conditions: { ...table.conditions, [who]: done.list } }
    if (kind === 'refocus') return []
    const rise = drainedLoss(applied, character.level) - drainedLoss(done.list, character.level)
    const damage = kind === 'extended' ? 0 : lost - back + rise
    const temp = given?.amount || 0
    if (damage !== pool.damage || pool.temp !== temp) table = withPool(table, key, { damage, temp })
    return [...(back ? [`+${back} HP`] : []), ...(pool.temp > temp ? [`${pool.temp} temp HP cleared`] : []), ...(given ? [`${temp} temp HP from ${given.name}`] : [])]
  }
  const changes = heal('self', max ?? view.sheet.stats.hp.value, view.sheet.attributes.con.modifier, {
    bonus: view.sheet.restBonus, given: kind === '24h' ? itemTempHp(gearOf(character, view.book)) : null,
  })
  const healed = Object.fromEntries(pets.map((p) => [p.who, heal(p.who, p.max, p.con, { repairOnly: p.repairOnly })]))
  // Those without HP of their own (an eidolon) go by the character's.
  for (const who of Object.keys(table.conditions)) {
    if (who in full || !table.conditions[who].length) continue
    const done = restConditions(table.conditions[who], kind, { fullHp: full.self })
    conditions[who] = { changes: done.changes, kept: done.kept }
    table = { ...table, conditions: { ...table.conditions, [who]: done.list } }
  }
  // A creature that had none keeps no empty list.
  table.conditions = Object.fromEntries(Object.entries(table.conditions).filter(([, l]) => l.length))
  table = { ...table, casting: restedCasting(table.casting || {}, kind, view) }
  return { character: { ...character, table, marks: (character.marks || 0) + 1 }, label: REST_LABEL[kind], changes, pets: healed, conditions }
}
