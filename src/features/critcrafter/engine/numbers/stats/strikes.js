// A Strike with every weapon the character carries: the attack is stat "strike:<item uid>", the damage "strike-damage:<item uid>", whose
// value is the flat part and whose `damage` holds the dice. Numbers from Player Core, "Attack Rolls", "Damage Rolls" and "Weapon Traits".
// Runes (gear/runes.js): potency is an item bonus to the attack, striking raises the dice, property runes add their damage.
// Under automatic bonus progression every Strike, unarmed ones too, has attack potency and devastating attacks (GM Core p. 83).
import { adjusted } from '../modifiers.js'
import { abpLine } from '../../abp.js'
import { itemRank } from '../itemRank.js'
import { applies } from '../actor.js'
import { shownName } from '../../gear/inventory.js'
import { hasTrait, isThrown, traitValue } from '../../gear/items.js'
import { damageRules } from '../damageRules.js'
import { damageText } from '../../text/damage.js'
import { test } from '../../rules/predicate.js'
import { activeRunes, fundamentalName } from '../../gear/runes.js'
import { whenText } from '../../text/when.js'

// Every character has a fist (Player Core, "Unarmed Attacks"). Not an item, so it is shaped like an attack an entry gives.
export const FIST = {
  uid: 'unarmed:fist', kind: 'weapon', carried: true, held: 0, grip: 1, name: 'Fist', nickname: '', granted: 'unarmed:fist', situational: false,
  entry: { id: 'equipment:fist', name: 'Fist', category: 'equipment', foundry: { type: 'weapon' }, system: { category: 'unarmed', group: 'brawling', baseItem: 'fist', level: { value: 0 }, range: null, damage: { dice: 1, die: 'd4', damageType: 'bludgeoning' }, traits: { value: ['agile', 'finesse', 'nonlethal', 'unarmed'] } } },
}

const attackKey = (uid) => `strike:${uid}`
const damageKey = (uid) => `strike-damage:${uid}`

// The penalty to the second and third attack: the smallest an entry allows with this weapon. One that depends on play is situational.
export function withPenalty(def, actor) {
  let first = def.agile ? -4 : -5
  const moment = [...def.moment]
  for (const f of actor.facts.filter((x) => x.kind === 'map' && x.selectors.some((s) => def.selectors.includes(s)))) {
    const answer = applies(actor, f, def.options, def.numbers)
    if (answer === true) first = Math.max(first, f.value)
    else if (answer === null && f.value > first) moment.push({ label: `Multiple attack penalty ${f.value}/${f.value * 2} (${f.from})`, value: 0, type: 'untyped' })
  }
  return { ...def, map: [first, first * 2], moment }
}

export default function strikes({ build, gear, actor, attribute, proficiency }) {
  return gear.filter((g) => g.kind === 'weapon' && g.carried).flatMap((g) => {
    const w = weaponOf(g, actor, build.book)
    return [withPenalty({ ...attackOf(w, attribute, proficiency), agile: hasTrait(g.entry, 'agile') }, actor), damageOf(w, actor, attribute, build.book)]
  })
}

/**
 * The rows of the Strikes list: { uid, name, melee, map, attack, damage, text } with the two stat keys; a weapon that deals no
 * damage has `damage: null`. An attack worked out as a save DC (the light mortar's Launch) says `dc: true` and its `save`.
 */
export function strikesOf(gear, stats) {
  return gear.filter((g) => stats[attackKey(g.uid)]).map((g) => {
    const dealt = stats[damageKey(g.uid)]
    const attack = stats[attackKey(g.uid)]
    return { uid: g.uid, name: shownName(g), melee: !g.entry.system.range, map: attack.map, attack: attackKey(g.uid), damage: dealt ? dealt.key : null, text: dealt ? damageText({ ...dealt.damage, bonus: dealt.value }) : '', ...(attack.save ? { dc: true, save: attack.save } : {}),
      // An unarmed attack an entry gives: not an item, so what the list says of it comes from here.
      ...(g.granted ? { granted: g.granted, traits: g.entry.system.traits.value, situational: g.situational } : {}) }
  })
}

function weaponOf(g, actor, book) {
  const { entry } = g
  const { damage, range, splashDamage, group, baseItem, category, level } = entry.system
  const melee = !range
  const { rank, from } = itemRank(actor, book, entry)
  const inHands = g.held || g.grip
  const twoHand = inHands === 2 ? traitValue(entry, 'two-hand') : null
  const faces = Number((twoHand || damage.die || '').slice(1)) || null
  const numbers = { 'item:proficiency:rank': rank, 'item:hands-held': inHands, 'item:level': level?.value ?? 0 }
  const potency = (actor.abp ? actor.abp.attack : g.etched?.counts.potency) || 0
  const striking = (actor.abp ? actor.abp.dice - 1 : g.etched?.counts.striking) || 0
  // Striking replaces the weapon's number of dice (GM Core p. 225): 2, 3 or 4.
  const number = faces && striking ? Math.max(damage.dice, striking + 1) : damage.dice
  const runes = activeRunes(g.etched)
  const words = { slug: entry.id.split(':')[1], group, base: baseItem, side: melee ? 'melee' : 'ranged', kind: category === 'unarmed' ? 'unarmed' : 'weapon' }
  return {
    g, entry, melee, rank, from, words, raisedRunes: actor.abp ? null : raisedRunes(entry, potency, striking, actor.options.with([]), book), fatal: traitValue(entry, 'fatal'), ownSelector: g.granted && `${g.granted.split(':')[1]}-damage`, dice: number, faces, potency, runes,
    potencyLine: actor.abp ? abpLine('Attack', potency) : potency && { label: `${fundamentalName(book, 'weapon', 'potency', potency)} rune${g.etched?.via ? ` (${g.etched.via})` : ''}`, value: potency, type: 'item' },
    diceFrom: !striking ? 'Weapon die' : actor.abp ? 'Devastating attacks (automatic bonus progression)' : `${fundamentalName(book, 'weapon', 'striking', striking)} rune`, type: damage.damageType, persistent: damage.persistent, splash: splashDamage?.value || 0,
    itemBonus: entry.system.bonus?.value || 0, dex: actor.attributes.dex.modifier, str: actor.attributes.str.modifier,
    options: [...book.itemOptions(entry).set, `item:id:${entry.id.split(':')[1]}`, `item:id:${g.uid}`, `item:damage:type:${damage.damageType}`, ...(entry.system.traits?.value || []), ...(isThrown(entry) ? ['item:thrown'] : []), ...(hasTrait(entry, 'magical') ? ['item:magical'] : []), ...(g.held ? ['item:equipped'] : [])],
    numbers: (t) => numbers[t] ?? null,
    lookup: (path) => actor.lookup(path) ?? { 'weapon.system.damage.dice': number, 'weapon.level': level?.value ?? 0, 'weapon.system.runes.striking': striking, 'weapon.system.runes.potency': potency }[path] ?? null,
  }
}
/** What a weapon's own rules make its runes while something at the table holds (Gloom Blade in the dark): no switch, a line. */
function raisedRunes(entry, potency, striking, options, book) {
  const raised = (entry.system.rules || []).filter((r) => r.key === 'ItemAlteration' && ['runes-potency', 'runes-striking'].includes(r.property) && test(r.predicate, options) === null)
  const best = (property, etched) => Math.max(etched, ...raised.filter((r) => r.property === property).map((r) => r.value))
  const to = [best('runes-potency', potency), best('runes-striking', striking)]
  if (to[0] === potency && to[1] === striking) return null
  const dice = to[1] ? ` ${fundamentalName(book, 'weapon', 'striking', to[1]).toLowerCase()}` : ''
  return `Works as a +${to[0]}${dice} weapon ${whenText(raised[0].predicate, options)}`
}
const shared = ({ options, numbers, lookup }) => ({ options, numbers, lookup })
const moment = (label, value, type) => ({ label, value, type })

function attackOf(w, attribute, proficiency) {
  const { entry, melee, words: { slug, group, side, kind } } = w
  const key = !melee || (hasTrait(entry, 'finesse') && w.dex >= w.str) ? 'dex' : 'str'
  const volley = traitValue(entry, 'volley')
  return {
    ...shared(w), key: attackKey(w.g.uid), label: `${shownName(w.g)} attack`, rank: w.rank, attribute: key,
    selectors: ['attack', 'attack-roll', 'strike-attack-roll', `${side}-strike-attack-roll`, `${side}-attack-roll`, `${group}-group-attack-roll`, `${kind}-attack`, `${kind}-attack-roll`, `${key}-based`, `${slug}-attack`, `${w.g.uid}-attack`, 'all', 'check'],
    base: [attribute(key), ...proficiency(w.rank, w.from), w.itemBonus && { label: shownName(w.g), value: w.itemBonus, type: 'item' }, w.potencyLine],
    moment: [
      w.raisedRunes && moment(w.raisedRunes, 0, 'untyped'),
      volley && moment(`Volley (target within ${volley} feet)`, -2, 'untyped'),
      hasTrait(entry, 'sweep') && moment('Sweep (another target than your last attack this turn)', 1, 'circumstance'),
      hasTrait(entry, 'backswing') && moment('Backswing (after a miss with it this turn)', 1, 'circumstance'),
    ],
  }
}

/** The line a Strike's damage gets when something gives critical specialization with this weapon. */
function critical(w, actor, book) {
  const text = book.criticalSpecializations.get(w.words.group)
  if (!text) return null
  const found = actor.facts.filter((f) => f.kind === 'critical').map((f) => [f, applies(actor, f, w.options, w.numbers)])
  if (w.g.etched?.armament?.critical || found.some(([, holds]) => holds === true)) return moment(`Critical specialization (${w.words.group}): ${text}`, 0, 'untyped')
  // One that depends on play says when: a rogue's against an off-guard target, the barbarian's Brutality while raging.
  const [maybe] = found.find(([, holds]) => holds === null) || []
  if (!maybe) return null
  if (JSON.stringify(maybe.predicate).includes('"target:condition:off-guard"')) return moment(`Critical specialization (${w.words.group}, against an off-guard target): ${text}`, 0, 'untyped')
  return moment(`Critical specialization (${w.words.group}), when ${maybe.from} applies: ${text}`, 0, 'untyped')
}

function damageOf(w, actor, attribute, book) {
  const { entry, melee, words: { slug, group, base, side, kind }, dice, faces, type, splash, persistent } = w
  if (!dice && !splash && !persistent) return null
  const half = !melee && hasTrait(entry, 'propulsive') && w.str > 0
  const str = half ? { ...attribute('str'), label: 'Str (half, propulsive)', value: Math.floor(w.str / 2) }
    : (melee && !hasTrait(entry, 'splash')) || isThrown(entry) || hasTrait(entry, 'propulsive') ? attribute('str') : null
  const selectors = ['damage', 'strike-damage', 'attack-damage', `${side}-strike-damage`, `${side}-damage`, `${kind}-damage`, `${group}-weapon-group-damage`, `${base}-damage`, `${base}-base-type-damage`, `${slug}-damage`, `${w.g.uid}-damage`, ...(actor.abp && kind === 'unarmed' ? ['weapon-damage'] : []), ...(str ? ['str-damage'] : []), ...(w.ownSelector ? [w.ownSelector] : [])]
  const ruled = damageRules(actor, w, selectors)
  // An AdjustModifier may raise the splash (a bomber's Field Discovery: Intelligence, at least 1, when that is more).
  const burst = splash ? adjusted(actor, { slug: 'splash', label: 'Splash', value: splash }, selectors, w.options, w.numbers).value : 0
  return {
    ...shared(w), lookup: (path) => (path === 'weapon.system.splashDamage.value' ? burst : w.lookup(path)), key: damageKey(w.g.uid), label: `${shownName(w.g)} damage`, ...(str ? { attribute: 'str' } : {}),
    selectors, diceFrom: w.diceFrom,
    // A weapon without a die deals its number of dice as plain damage (a blowgun's 1).
    base: [!faces && dice && { label: shownName(w.g), value: dice, type: 'base' }, str?.value && str],
    damage: {
      number: ruled.number, faces: ruled.faces, type: ruled.type,
      extra: [
        ...ruled.extra,
        ...w.runes.filter((r) => r.damage).map((r) => ({ ...r.damage, bonus: 0, from: `${r.name} rune` })),
        ...w.runes.filter((r) => r.splash).map((r) => ({ number: 0, faces: null, bonus: ruled.number, type: r.splash, category: 'splash', from: `${r.name} rune` })),
        ...(burst ? [{ number: 0, faces: null, bonus: burst, type, category: 'splash' }] : []),
        ...(persistent ? [persistent.faces ? { number: persistent.number, faces: persistent.faces, bonus: 0, type: persistent.type, category: 'persistent' } : { number: 0, faces: null, bonus: persistent.number, type: persistent.type, category: 'persistent' }] : []),
      ],
    },
    moment: [
      critical(w, actor, book),
      w.g.etched?.armament?.rune && moment(`Blessed armament: ${w.g.etched.armament.rune.replace(' (blessed)', '')} rune, beside its property runes`, 0, 'untyped'),
      ...ruled.situational,
      ...w.runes.flatMap((r) => (r.situational || []).map((text) => moment(`${r.name} rune: ${text}`, 0, 'untyped'))),
      hasTrait(entry, 'forceful') && moment('Forceful (second attack this turn)', dice, 'circumstance'),
      hasTrait(entry, 'forceful') && moment('Forceful (third attack or later this turn)', dice * 2, 'circumstance'),
      hasTrait(entry, 'twin') && moment('Twin (after an attack with the other one this turn)', dice, 'circumstance'),
      hasTrait(entry, 'backstabber') && moment('Backstabber (off-guard target, precision)', w.potency >= 3 ? 2 : 1, 'untyped'),
    ],
  }
}
