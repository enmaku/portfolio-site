/**
 * Every entry of the rules bundle is modelled, has no numeric effect, or is an activity that stays as prose (spec #714). Until the
 * content tickets are done, an entry may instead be listed as pending, in a list that only shrinks.
 */
import { openSession } from '../src/features/critcrafter/engine/index.js'
import { View } from '../src/features/critcrafter/engine/view.js'
import { MAX_LEVEL } from '../src/features/critcrafter/engine/build/levels.js'
import { isModelled } from '../src/features/critcrafter/engine/rules/elements/index.js'
import { NUMERIC_KEYS } from '../src/features/critcrafter/engine/rules/elements/numeric.js'
import { isAlterable } from '../src/features/critcrafter/engine/numbers/alter.js'

export const KINDS = ['modelled', 'no-numeric-effect', 'prose']

// Read at the table, not worked into any number of the sheet: they neither make an entry modelled nor keep it from being.
const PLAY = new Set(['Note', 'AdjustDegreeOfSuccess', 'Aura', 'CriticalSpecialization', 'EphemeralEffect', 'TokenLight', 'TokenEffectIcon', 'RollTwice', 'SubstituteRoll', 'LoseHitPoints'])
/** Numbers the engine takes rules for but the sheet doesn't show yet: spell and inline rolls, healing, save DCs and the like. */
const UNREAD = /spell-(damage|healing)|inline|healing|^travel-speed$|elemental-blast|impulse|-dc$/
/**
 * The categories whose entries the engine puts on a character and works through. Not classes or ancestries: a rule element or two
 * says nothing about their progression, so their tickets check them.
 */
const WALKED = new Set(['feat', 'classFeature', 'ancestryFeature', 'heritage', 'background', 'equipment'])
/** A toggle, a choice or a flag of its own shows nothing was done with it. */
const idle = (r) => PLAY.has(r.key) || r.key === 'RollOption' || r.key === 'ChoiceSet' || (r.key === 'ActiveEffectLike' && r.path.startsWith('flags.'))

function applies(entry, rule) {
  if (!isModelled(rule.key)) return false
  // An item's choices, grants and Strikes aren't walked: only what changes a number applies.
  if (entry.category === 'equipment' && !NUMERIC_KEYS.includes(rule.key)) return false
  if (rule.key === 'ItemAlteration') return isAlterable(rule)
  return ![rule.selector, rule.selectors].flat().some((s) => typeof s === 'string' && UNREAD.test(s))
}

/** Spells and feats the text names that no GrantItem gives: the engine can't tell a grant from a mention, so someone has to read it. */
function namedInText(entry, names) {
  const granted = new Set((entry.system.rules || []).filter((r) => r.key === 'GrantItem').map((r) => names.get(r.uuid)))
  return [...(entry.description || '').matchAll(/data-ref="Compendium\.pf2e\.(?:spells|feats)-srd\.Item\.([^"]+)"/g)].some((m) => !granted.has(m[1]))
}

/** The ids of the entries the engine fully handles, found by putting each on a character. */
export function automaticallyModelled(bundle) {
  const session = openSession({ bundle })
  const { book } = session.view
  const names = new Map(bundle.entries.map((e) => [e.id, e.name]))
  const character = { ...session.view.character, level: MAX_LEVEL }
  return new Set(bundle.entries.filter((entry) => {
    const rules = entry.system?.rules || []
    if (!WALKED.has(entry.category) || !rules.every((r) => PLAY.has(r.key) || applies(entry, r))) return false
    if (rules.every(idle) || namedInText(entry, names)) return false
    const view = new View(character, book)
    view.build.level = MAX_LEVEL
    view.build.add(entry, { home: 'coverage', phase: 0 })
    view.build.changed(1)
    return !view.sheet.unmodelled.some((x) => x.id === entry.id && !PLAY.has(x.key.split(' ')[0]))
  }).map((e) => e.id))
}

const slugOf = (entry) => entry.id.split(':')[1]
const CATEGORY_GROUPS = { background: 'backgrounds', equipment: 'items', spell: 'spells', action: 'actions', condition: 'conditions', creature: 'creatures', familiarAbility: 'familiar-abilities', table: 'tables', classFeature: 'class-features', ancestryFeature: 'ancestry-features' }

/** The group an entry is pending in, after the content ticket that will classify it: a class, an ancestry or a category. */
export function groupsOf(entries) {
  const of = (category) => entries.filter((e) => e.category === category)
  const classes = new Map(of('class').map((e) => [slugOf(e), e]))
  const ancestries = new Set([...of('ancestry'), ...of('heritage').filter((h) => !h.system.ancestry)].map(slugOf))
  const ownerOf = new Map([...classes].flatMap(([slug, c]) => Object.values(c.system.items || {}).map((i) => [i.uuid, slug])))
  return (entry) => {
    const slug = slugOf(entry)
    const s = entry.system || {}
    if (entry.category === 'class') return `class-${slug}`
    if (entry.category === 'ancestry') return `ancestry-${slug}`
    if (entry.category === 'heritage') return `ancestry-${s.ancestry?.uuid?.split(':')[1] ?? slug}`
    const traits = s.traits?.value || []
    if (['feat', 'classFeature', 'ancestryFeature', 'spell', 'action'].includes(entry.category)) {
      const asks = (s.prerequisites?.value || []).map((p) => p.value).join(' ')
      const dedicated = [...classes.keys()].find((c) => slug === `${c}-dedication` || (traits.includes('archetype') && new RegExp(`${c} dedication`, 'i').test(asks)))
      const own = traits.find((t) => classes.has(t)) ?? dedicated ?? ownerOf.get(entry.id) ?? (s.traits?.otherTags || []).map((t) => t.split('-')[0]).find((t) => classes.has(t))
      if (own) return `class-${own}`
      const kin = traits.find((t) => ancestries.has(t))
      if (kin) return `ancestry-${kin}`
    }
    if (entry.category === 'feat') return ['general', 'skill'].includes(s.category) ? 'general-and-skill-feats' : traits.includes('archetype') ? 'archetype-feats' : 'other-feats'
    return CATEGORY_GROUPS[entry.category] ?? entry.category
  }
}

const isActivity = (e) => e.category === 'spell' || ['action', 'reaction', 'free'].includes(e.system?.actionType?.value)

/**
 * `classified` is [{ file, list: [{ as, reason, ids }] }], `pending` { group: ids }, `baseline` every id that was ever pending.
 * Returns { problems, report: { group: pending }, byHand }.
 */
export function checkCoverage({ entries, auto, classified, pending, baseline }) {
  const problems = []
  const byId = new Map(entries.map((e) => [e.id, e]))
  const byHand = new Map()
  for (const { file, list } of classified) {
    for (const { as, reason, ids } of list) {
      for (const id of ids) {
        const wrong = !byId.has(id) ? 'is not in the rules bundle'
          : byHand.has(id) ? 'is classified twice'
            : !KINDS.includes(as) ? `has an unknown classification "${as}"`
              : !reason?.trim() ? 'has no reason'
                : as === 'prose' && !isActivity(byId.get(id)) ? 'is not an activity, so it can’t be prose' : null
        if (wrong) problems.push(`${file}: ${id} ${wrong}`)
        else byHand.set(id, { as, reason })
      }
    }
  }
  const done = (id) => auto.has(id) || byHand.has(id)
  const listed = new Set()
  for (const [group, ids] of Object.entries(pending)) {
    for (const id of ids) {
      listed.add(id)
      if (!byId.has(id)) problems.push(`${id} is pending in ${group} but is not in the rules bundle`)
      else if (done(id)) problems.push(`${id} is pending in ${group} but already classified`)
      else if (!baseline.has(id)) problems.push(`${id} was added to the pending list (${group}), which may only shrink`)
    }
  }
  for (const { id } of entries) if (!done(id) && !listed.has(id)) problems.push(`${id} is not classified: ${KINDS[0]}, ${KINDS[1]} or ${KINDS[2]}`)
  const report = Object.fromEntries(Object.entries(pending).filter(([, ids]) => ids.length).map(([group, ids]) => [group, ids.length]))
  return { problems, report, byHand }
}
