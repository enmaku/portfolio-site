// The Swarmkeeper's swarm. Pathfinder Howl of the Wild pg. 72-73 (ORC): Swarmkeeper Dedication and the archetype's feats.
// Checked against Archives of Nethys; the numbers and names are the book's, the summaries our own. The record's `swarm`
// block holds `form`, what it looks like.
import { heldFeats } from '../archetype.js'
import { COLLECTIVE_IMMUNE, assault, damageRules, dcOf, defenceText, defences, grantedBy, speedDefs } from '../collective.js'

export const SOURCE = { title: 'Pathfinder Howl of the Wild', license: 'ORC', pages: 'pg. 72-73' }

/** Bite and Sting: 1d4, and one more at 4th level and every 2 levels after. */
const biteDice = (level) => 1 + Math.max(0, Math.floor((level - 2) / 2))
/** Pyre Ant Sting: 1d6, and one more at 8th level and every 4 levels after. */
const stingDice = (level) => 1 + Math.max(0, Math.floor((level - 4) / 4))
/** Sportlebore Choke: 4d4, and one more at 10th level and every 2 levels after. */
const chokeDice = (level) => 4 + Math.max(0, Math.floor((level - 8) / 2))

/** Feats that only say something: [slug, name, text]. */
const TEXTS = [
  ['aphet-flash', 'Aphet Flash', 'One action, once per round, while outside your body: each creature in its space must succeed at a Fortitude save against its DC or be dazzled for 1 round (2 on a critical failure). It then glows like a torch until it returns.'],
  ['pyre-ant-sting', 'Pyre Ant Sting', 'One action, while outside your body: a creature that fails takes the persistent poison damage; on a critical failure it is also enfeebled 1 while it takes it.'],
  ['weavers-web', 'Weaver’s Web', 'One action, while outside your body: when the swarm ends its turn it fills its space with webs for 1 minute. They are difficult terrain; a creature ending its turn in them must succeed at a Reflex save or be immobilized until it Escapes (its DC).'],
  ['distracting-bites', 'Distracting Bites', 'A creature damaged by Bite and Sting is off-guard against your first Strike on it that turn.'],
  ['carried-with-the-swarm', 'Carried with the Swarm', 'When it shares your space and Strides, it can carry you with it.'],
  ['sportlebore-choke', 'Sportlebore Choke', 'One action, while outside your body: Fortitude save. Success takes half and is sickened 1; failure takes all and is sickened 1; a critical failure takes double and is sickened 2. Then immune for 1 hour.'],
  ['veil-of-bugs', 'Veil of Bugs', 'You and your allies have lesser cover in its space.'],
  ['buzzing-death-cicadas', 'Death Drone', 'One action: Will save. Success takes half; failure takes all, is frightened 1 and takes –2 circumstance to hearing Perception checks; a critical failure takes double, is frightened 2 and is deafened until your next turn.'],
  ['expanded-swarm', 'Expanded Swarm', 'Swarm Forth can release it Huge instead of Large.'],
]

function card({ build, record, level, grant, master }) {
  const held = heldFeats(build, Math.max(level, grant?.level ?? 1))
  const form = record?.swarm?.form || null
  const mobile = held.has('mobile-swarm')
  const paces = [['land', [['Swarm', 15], ...(mobile ? [['Mobile Swarm', 5]] : [])]], ['climb', [['Swarm', 15], ...(mobile ? [['Mobile Swarm', 5]] : [])]],
    ...(mobile ? [['swim', [['Mobile Swarm', 20]]]] : []), ...(held.has('buzzing-death-cicadas') ? [['fly', [['Buzzing Death Cicadas', 20]]]] : [])]
  const { stats: moving, speeds } = speedDefs(paces)
  // The higher of your class DC and your spell DC.
  const dc = dcOf(master, 'DC', /^(class-dc(:.+)?|spell-dc:(class|archetype):.+)$/)
  const assaults = [
    assault('Bite and Sting', 'bite-and-sting', { number: biteDice(level), faces: 4, type: 'piercing', save: 'basic Reflex' }),
    held.has('pyre-ant-sting') && assault('Pyre Ant Sting', 'pyre-ant-sting', { number: stingDice(level), faces: 6, type: 'persistent poison', save: 'Fortitude' }),
    held.has('sportlebore-choke') && assault('Sportlebore Choke', 'sportlebore-choke', { number: chokeDice(level), faces: 4, type: 'piercing', save: 'Fortitude' }),
    held.has('buzzing-death-cicadas') && assault('Death Drone', 'death-drone', { number: 6, faces: 4, type: 'mental', save: 'Will' }),
  ].filter(Boolean)
  return {
    choices: [{ key: 'form', level: grant?.level ?? 1, label: 'What it looks like', kind: 'text', optional: true, value: form }],
    sub: form || '', note: null, credit: `${SOURCE.title} (${SOURCE.license})`,
    size: held.has('expanded-swarm') ? 'Large or Huge' : 'Large', senses: [], mods: {}, sharedHp: true, immune: COLLECTIVE_IMMUNE, damageRules: damageRules(level),
    stats: [...defences(master), ...(dc ? [dc, ...assaults.map((a) => a.def)] : []), ...moving],
    attacks: dc ? assaults.map((a) => a.attack) : [], speeds,
    abilities: [
      defenceText(level, ', and effects with the mental trait that target only a number of creatures don’t affect it'),
      ['Swarm Forth', 'Two actions: it boils out into a space next to you, for up to 1 minute if you Sustain it, and Strides when released and each Sustain. It ends if you end your turn more than 60 feet from it.'],
      ['Bite and Sting', 'One action, while outside your body: each creature in its space takes the damage, with a basic Reflex save.'],
      ...TEXTS.filter(([feat]) => held.has(feat)).map(([, name, text]) => [name, text]),
      ['Immunity to your swarm', 'You are immune to its damage, and at daily preparations you can give up to five willing creatures the same immunity.'],
    ],
  }
}

const choose = (record, key, text) => {
  const own = { ...record.swarm }
  if (text) own.form = text
  else delete own.form
  return { swarm: own }
}

export default { kind: 'swarm', key: 'swarm', label: 'Swarm', refs: [], grants: grantedBy('swarmkeeper-dedication'), card, choose }
