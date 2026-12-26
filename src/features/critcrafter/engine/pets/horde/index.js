// The Necrologist's undead horde. Pathfinder Battlecry! pg. 66-67 (ORC): Necrologist Dedication and the archetype's feats.
// Checked against Archives of Nethys; the numbers and names are the book's, the summaries our own. The record's `horde`
// block holds `creature`, what it is raised as.
import { heldFeats } from '../archetype.js'
import { COLLECTIVE_IMMUNE, assault, damageRules, dcOf, defenceText, defences, grantedBy, speedDefs } from '../collective.js'

export const SOURCE = { title: 'Pathfinder Battlecry!', license: 'ORC', pages: 'pg. 66-67' }

export const FORMS = {
  skeletons: { name: 'Skeletons', damage: 'slashing' },
  zombies: { name: 'Zombies', damage: 'bludgeoning' },
  spirits: { name: 'Spirits', damage: 'void', needs: 'ghostsong' },
}
const formId = (key) => `hordeForm:${key}`

/** Mobbing Assault: 2d6, and 2d6 more at 10th level and every 4 levels after. */
const mobDice = (level) => 2 + Math.max(0, Math.floor((level - 6) / 4)) * 2
/** Wailing Dead: 5d10, and one more at 14th level and every 2 levels after. */
const wailDice = (level) => 5 + Math.max(0, Math.floor((level - 12) / 2))

const texts = (level) => [
  ['dismal-harvest', 'Dismal Harvest', `Free action, once per round, when Mobbing Assault reduces a living creature to 0 HP: ${15 + Math.max(0, Math.floor((level - 8) / 2)) * 5} temporary HP for 1 minute.`],
  ['grasping-corpses', 'Grasping Corpses', 'A creature damaged by Mobbing Assault is off-guard until your next turn.'],
  ['deathguard', 'Deathguard', 'You and your allies can share the horde’s space, and are concealed there.'],
  ['ghostsong', 'Ghostsong', 'It can be raised as spirits: incorporeal, immune to disease, poison and precision damage, dealing void damage.'],
  ['preserve-the-horde', 'Preserve the Horde', 'Free action when you cast summon undead: you Sustain the horde.'],
  ['danse-macabre', 'Danse Macabre', 'Two actions, once per 10 minutes: it Strides through Large and smaller creatures, each attempting Mobbing Assault’s save; one that fails is repositioned next to where it stops.'],
  ['shift-horde', 'Shift Horde', 'One action, once per round: you Sustain it and replace it with another kind of undead.'],
  ['wailing-dead', 'Wailing Dead', 'Two actions, once per 10 minutes, raised as spirits: each living enemy within 20 feet attempts a Will save. Success takes half and is frightened 1; failure takes all and is frightened 2; a critical failure takes double and is frightened 3.'],
  ['death-rattle', 'Death Rattle', 'Dismiss it: each living creature in its space or within 5 feet attempts a Fortitude save against its DC or is drained 1 (2 on a critical failure).'],
  ['in-the-hordes-grip', 'In the Horde’s Grip', 'One action, a Mobbing Assault: a creature that fails and takes physical damage is grabbed (restrained on a critical failure), Escape against your spell DC. A grabbed creature that fails a later save takes 2d6 persistent bleed.'],
]

function card({ build, record, level, grant, master }) {
  const held = heldFeats(build, Math.max(level, grant?.level ?? 1))
  const chosen = record?.horde?.creature?.id.split(':')[1]
  const form = FORMS[chosen] && (!FORMS[chosen].needs || held.has(FORMS[chosen].needs)) ? FORMS[chosen] : null
  const spirits = form === FORMS.spirits
  const march = held.has('shambling-march')
  const { stats: moving, speeds } = speedDefs([['land', [['Horde', 20], ...(march ? [['Shambling March', 10]] : [])]]])
  const dc = dcOf(master, 'DC', /^spell-dc:(class|archetype):/)
  const assaults = [
    assault('Mobbing Assault', 'mobbing-assault', { number: mobDice(level), faces: 6, type: form ? form.damage : 'slashing (skeletons) or bludgeoning (zombies)', save: 'basic Reflex' }),
    held.has('wailing-dead') && assault('Wailing Dead', 'wailing-dead', { number: wailDice(level), faces: 10, type: 'mental', save: 'Will' }),
  ].filter(Boolean)
  return {
    choices: [{
      key: 'form', level: grant?.level ?? 1, label: 'Raised as', kind: 'single', optional: true, value: chosen ? FORMS[chosen]?.name || null : null,
      ...(chosen && !form ? { short: true, optional: false } : {}),
      options: Object.entries(FORMS).map(([k, f]) => ({ id: formId(k), name: f.name, fx: `Mobbing Assault deals ${f.damage} damage. Chosen each time you raise it.`, why: f.needs && !held.has(f.needs) ? 'Needs Ghostsong' : '' })),
    }],
    sub: form ? form.name : '', note: null, credit: `${SOURCE.title} (${SOURCE.license})`,
    size: 'Huge', senses: [], mods: {}, sharedHp: true, damageRules: damageRules(level),
    immune: [...COLLECTIVE_IMMUNE, ...(spirits ? ['persistent:poison'] : [])],
    stats: [...defences(master), ...(dc ? [dc, ...assaults.map((a) => a.def)] : []), ...moving],
    attacks: dc ? assaults.map((a) => a.attack) : [], speeds,
    abilities: [
      defenceText(level, spirits ? '; as spirits it is incorporeal and immune to disease, poison and precision damage' : ''),
      ['Raise the Horde', 'Two actions, once per 10 minutes: it appears within 30 feet, Huge, mindless and undead, for up to 1 minute if you Sustain it, and Strides when raised and each Sustain. It ends if you end your turn more than 120 feet from it.'],
      ['Mobbing Assault', 'One action: each enemy within 5 feet of the horde takes the damage, with a basic Reflex save.'],
      ...texts(level).filter(([feat]) => held.has(feat)).map(([, name, text]) => [name, text]),
    ],
  }
}

const choose = (record, key, option) => {
  const own = { ...record.horde }
  if (option) own.creature = { id: option.id, name: option.name }
  else delete own.creature
  return { horde: own }
}

export default { kind: 'horde', key: 'horde', label: 'Undead horde', refs: Object.keys(FORMS).map(formId), grants: grantedBy('necrologist-dedication'), card, choose }
