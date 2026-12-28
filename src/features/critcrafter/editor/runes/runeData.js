// The rune list the rune screens read, made from the rules bundle: fundamentals by value, property runes by name. Numbers and names are the
// engine's (engine/gear/runes.js). Prices are in copper pieces.
import { FUNDAMENTAL, REINFORCING, costOf, effectOf, isFundamental, runeHost, runeName, strikingText } from '../../engine/index.js'
import { rules } from '../rules/rules.js'
import { plainText } from '../store/plainText.js'

// The fields the screens call them by.
export const SLOT = { pot: 'potency', str: 'striking', reinf: 'reinforcing' }
export const engineSlot = (k, slot) => (slot === 'props' ? 'property' : k === 'armor' && slot === 'str' ? 'resilient' : SLOT[slot])

const USAGE = {
  'thrown-weapon': 'thrown', 'melee-weapon': 'melee', 'piercing-or-slashing-melee-weapon': 'piercing or slashing melee', 'slashing-melee-weapon': 'slashing melee',
  'bludgeoning-weapon': 'bludgeoning', 'light-armor': 'light armor', 'med-heavy-armor': 'medium or heavy armor', 'lm-nonmetal-armor': 'light or medium non-metal armor',
}

// One line on what a rune does: its damage where it has some, else the first sentence of its text.
function shortText(entry) {
  const { damage } = effectOf(entry.id)
  return damage ? `+${damage.number}d${damage.faces} ${damage.type} damage.` : plainText(entry).replace(/\s+/g, ' ').match(/^.*?[.!?](?= |$)/)?.[0] || ''
}

function read(entry, text = '') {
  const usage = USAGE[entry.system.usage.value.replace('etched-onto-', '')]
  return {
    id: entry.id, entry, name: runeName(entry), lvl: entry.system.level.value, price: costOf(entry), rarity: entry.system.traits.rarity || 'common',
    ...(usage ? { usage } : {}), get fx() { return text || shortText(entry) },
  }
}

function build(bundle) {
  const byId = new Map(bundle.entries.filter((e) => e.category === 'equipment' && runeHost(e)).map((e) => [e.id, e]))
  const list = { weapon: { pot: [null], str: [null], props: [] }, armor: { pot: [null], str: [null], props: [] }, shield: { reinf: [null], props: [] } }
  for (const [k, slots] of Object.entries(list)) {
    for (const slot of Object.keys(slots).filter((s) => s !== 'props')) {
      FUNDAMENTAL[k][engineSlot(k, slot)].forEach((id, v) => {
        if (!id) return
        const x = read(byId.get(id), slot === 'str' && k === 'weapon' ? strikingText(v) : '')
        if (slot === 'str' && k === 'weapon') x.dice = v + 1
        if (slot === 'str' && k === 'armor') x.save = v
        if (slot === 'reinf') {
          const [hard, hp, maxHard, maxHp] = REINFORCING[v]
          Object.assign(x, { hard, hp, maxHard, maxHp })
        }
        slots[slot][v] = x
      })
    }
  }
  for (const entry of byId.values()) {
    const k = runeHost(entry)
    if (k === 'shield' || isFundamental(entry.id)) continue
    const x = read(entry)
    const energy = effectOf(entry.id).resist
    if (energy) Object.assign(x, { energy: true, resist: energy })
    if (/-(greater|major)$/.test(entry.id)) x.base = runeName(byId.get(entry.id.replace(/-(greater|major)$/, '')) || entry)
    list[k].props.push(x)
  }
  for (const k of ['weapon', 'armor']) list[k].props.sort((a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name))
  return list
}

const EMPTY = { weapon: { pot: [], str: [], props: [] }, armor: { pot: [], str: [], props: [] }, shield: { reinf: [], props: [] } }
const lists = new WeakMap()
function all() {
  const bundle = rules.bundle.value
  if (!bundle) return EMPTY
  if (!lists.has(bundle)) lists.set(bundle, build(bundle))
  return lists.get(bundle)
}
export const RUNES = { get weapon() { return all().weapon }, get armor() { return all().armor }, get shield() { return all().shield } }
