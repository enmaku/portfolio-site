// Pets written as Pathbuilder keeps them: it has `pets` for animal companions, `familiars` for familiars and the Pet feat's
// pet, and no place for the other kinds (research/pet-export-shapes). Neither list holds numbers. A construct's
// modifications go in `inventorMods`.
import { bardingOf } from '../pets/companion/index.js'
import { constructModifications } from '../pets/construct/index.js'
import { ENERGY_HEART } from '../pets/eidolon/data.js'

const out = (name, note) => ({ kind: 'out', name, note })
const alt = (name, note) => ({ kind: 'alt', name, note })
const GRADE = ['Initial', 'Breakthrough', 'Revolutionary']

/** An eidolon's choices the file has no place for, in words. */
function eidolonLeft(pet, own) {
  return [
    pet.name && 'name', own.preset && 'attribute spread', own.size && 'size', own.attacks?.length && 'attacks', own.boosts && 'attribute boosts',
    own.transcendence && 'transcendence attribute', (own.advanced || own.weighty || own.grasping || own.secondEnergy) && 'evolution choices',
    own.skillFeats && 'skill feats',
  ].filter(Boolean)
}

export function writePets(view) {
  const { build, level, character } = view
  const pets = []
  const familiars = []
  const inventorMods = []
  const specials = []
  const losses = []
  for (const pet of view.pets.filter((p) => !p.planned)) {
    const record = character.pets.find((p) => p.key === pet.key) || null
    const barding = pet.kind === 'animalCompanion' ? bardingOf(record) : null
    const carried = (record?.equipment || []).filter((x) => !(x.worn && x.item.id === barding?.id))
    const shown = pet.name || pet.label
    if (pet.kind === 'animalCompanion') {
      const animal = record?.animalCompanion?.animal?.name
      if (!animal) { losses.push(out(shown, 'No animal chosen')); continue }
      const { mature, incredible, specializations } = pet.advances
      const age = incredible ? incredible.replace(/ \(.*\)$/, '') : mature ? 'Mature' : 'Young'
      // Pathbuilder writes "<name> - <age> <animal>" (or just "<age> <animal>"); an imported name already carries that part.
      const generated = `${age} ${animal}`
      const already = pet.name === generated || pet.name.endsWith(` - ${generated}`)
      const label = already ? pet.name : `${pet.name ? `${pet.name} - ` : ''}${generated}`
      pets.push({
        type: 'Animal Companion', name: label,
        equipment: carried.map((x) => [x.item.name, x.qty ?? 1]), animal, mature, incredible: !!incredible,
        // Pathbuilder writes its first type while there is none.
        incredibleType: incredible || 'Nimble', specializations, armor: barding?.name || 'Unarmored',
      })
    } else if (pet.kind === 'familiar') {
      const specific = pet.label === 'Pet' ? null : record?.familiar?.specific?.name || null
      // Every ability the record holds, including one the rules bundle lacks and a specific familiar's fixed ones:
      // Pathbuilder's list gets them back (the card may not show a fixed ability among the picks).
      const held = (record?.familiar?.abilities || []).map((a) => a.ability.name).filter(Boolean)
      // Pathbuilder writes "<specific or Familiar> (<name>)"; an imported name already carries the base.
      const base = specific || 'Familiar'
      const full = pet.name === base || pet.name === 'Familiar' || (pet.name.startsWith(`${base} (`) && pet.name.endsWith(')'))
      const chosen = full ? pet.name : `${base}${pet.name ? ` (${pet.name})` : ''}`
      familiars.push({
        type: 'Familiar', name: chosen, equipment: [], specific,
        abilities: [...new Set([...held, ...pet.picked.map((a) => a.name)])],
      })
      for (const a of pet.picked) if (a.option && !a.fixed) losses.push(alt(`${shown}: ${a.name}`, `Without its choice (${a.option})`))
      if (pet.shape) losses.push(out(`${shown}: ${pet.shape}`, 'Its form'))
      if (pet.aquatic) losses.push(out(`${shown}: aquatic`, 'Its habitat'))
      if (carried.length) losses.push(out(shown, 'What it carries'))
    } else if (pet.kind === 'construct') {
      const mods = constructModifications(build, record, level)
      inventorMods.push(...mods.map((m) => ({ ref: `${GRADE[m.grade - 1]} Modification`, selection: m.name, level: m.level })))
      losses.push(out(shown, mods.length ? 'Pet: only its modifications are written' : 'Pet'))
    } else if (pet.kind === 'eidolon') {
      const own = record?.eidolon || {}
      const left = eidolonLeft(pet, own)
      losses.push(out(shown, left.length ? `Pet: its ${left.join(', ')}` : 'Pet'))
      // Pathbuilder names an Energy Heart's damage type among the specials.
      if (build.entries.some((e) => e.entry.id === 'feat:energy-heart' && e.level <= level)) {
        specials.push(...(own.attacks || []).map((a) => a.damageType).filter((t) => ENERGY_HEART.includes(t)))
      }
    } else losses.push(out(shown, 'Pet'))
  }
  return { pets, familiars, inventorMods, specials, losses }
}
