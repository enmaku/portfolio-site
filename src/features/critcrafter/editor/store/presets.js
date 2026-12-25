// The toy characters: a blank level 1 ('new'), one levelling to 5 ('levelup') and an imported one ('import').
import { state } from './state.js'
import { lv, progression, syncGrants } from '../plan/build.js'
import { presetCh } from '../plan/choices.js'
import { starterInventory } from '../gear/gear.js'

function fill(slots, vals, imported) {
  for (const [id, v] of Object.entries(vals)) {
    const s = slots.find((x) => x.id === id)
    if (s) { s.value = v; s.imported = imported }
  }
}

function loadPreset(name) {
  state.preset = name
  const inv = starterInventory(name)
  state.gear = inv.items; state.money = inv.money; state.abp = false
  state.overrides = []
  state.variants = { freeArchetype: false, ancestryParagon: false, pwl: false, weightlessCoins: false, noBulk: false }; state.variantsFromImport = [] // #675; #673 Bulk house rules
  state.diffs = []
  state.history = []
  state.future = []
  state.picking = null
  state.inspect = null
  state.conds = { self: [], companion: [], eidolon: [], familiar: [] }
  state.petHp = { companion: null, familiar: null }
  state.pets = petPreset(name)
  state.petChoice = null
  state.hpCur = null
  state.hpTemp = 0
  state.offer = null
  lv.broke = null; lv.fresh = null; state.batching = false
  state.slots = progression()
  syncGrants()
  if (name === 'new') {
    state.level = 1
    return
  }
  state.level = 5
  // #664: si3 trains Medicine, so Battle Medicine (L4) and the Medic chain planned at 6 and 8 hold until it changes.
  const imp = name === 'import'
  fill(state.slots, { anc: 'Human', her: 'Versatile Human', bg: 'Scholar', cls: 'Wizard', b1: { anc: ['Int', 'Con'], bg: ['Int'], bgFree: ['Dex'], free: ['Int', 'Con', 'Dex', 'Wis'] } }, imp)
  syncGrants()
  fill(state.slots, {
    'cls:school': 'Civic Wizardry', 'cls:thesis': 'Improved Familiar Attunement', 'sk:bg': ['Occultism'],
    train: ['Crafting', 'Society', 'Nature', 'Religion', 'Stealth', 'Diplomacy'], lang: ['Draconic', 'Elven', 'Dwarven', 'Fey', 'Jotun'],
    af1: imp ? 'Adapted Cantrip' : 'Natural Ambition', cf2: 'Conceal Spell', sf2: 'Dubious Knowledge',
    gf3: 'Toughness', si3: 'Medicine', cf4: 'Counterspell', sf4: 'Battle Medicine',
  }, imp)
  syncGrants()
  fill(state.slots, { 'g:af1': 'Reach Spell', 'g:her': 'Fleet' }, imp)
  // Planned ahead (levels 6 to 8), so levelling and chains have something to show.
  if (name === 'levelup') fill(state.slots, { cf6: 'Medic Dedication', sf6: 'Ward Medic', gf7: 'Diehard', si7: 'Medicine', cf8: "Doctor's Visitation" }, false)
  if (name === 'import') {
    fill(state.slots, { af5: 'Clever Improviser', b5: { free: ['Int', 'Con', 'Dex', 'Wis'] }, si5: 'Medicine' }, true)
    const sf4 = state.slots.find((x) => x.id === 'sf4')
    sf4.value = 'Impulse Junkie (Rage of Elements)'
    sf4.unsupported = 'Impulse Junkie (Rage of Elements)'
    state.diffs = [
      { stat: 'Armor Class', engine: 19, exported: 20, note: 'Pathbuilder has a +1 item bonus the editor cannot identify. Engine value used; a +1 custom modifier on AC carries it.' },
      { stat: 'Max HP', engine: 53, exported: 53, note: 'Matches.' },
      { stat: 'Fortitude', engine: 9, exported: 8, note: 'Pathbuilder omits a bump the rules grant at level 5. Rules win.' },
    ].filter((d) => d.engine !== d.exported)
    state.overrides = [{ stat: 'Armor Class', delta: 1 }]
  }
}

// #663: the pets this toy character owns, by preset. Who grants each pet is fixed toy text (in the real editor: the feat or
// class feature that grants it). The imported character's companion and familiar arrive marked imported.
function petPreset(name) {
  if (name === 'new') return {}
  const imp = name === 'import'
  return {
    companion: { name: 'Ashfang', animal: 'Wolf', incredible: imp ? 'Nimble' : null, spec: null, imported: imp, barding: false },
    familiar: { name: 'Whiskers', form: 'Cat', abilities: ['Darkvision', 'Skilled', 'Cantrip Connection'], skilled: imp ? null : 'Stealth', fastSpeed: null, resist: [], imported: imp },
    eidolon: { name: '', type: 'Dragon', preset: 'Brazen', boosts: { 5: imp ? ['Str', 'Dex', 'Con', 'Wis'] : null, 10: null, 15: null, 20: null }, evolutions: ['Glider Form'], imported: imp },
    ...(imp ? { follower: { name: 'Brannoc', type: null, unsupported: 'Captain Dedication (Battlecry!)', tier: 'Novice' } } : {}),
  }
}

/** Open a toy character: its choices, spellbook, details and variant rules, with an empty undo stack. */
export function openPreset(preset, name = null) {
  state.ch = presetCh(preset)
  loadPreset(preset)
  // Feats with a choice inside them. Level-up: Assurance with its skill still open. Imported: both answered.
  const sl = (id) => state.slots.find((x) => x.id === id)
  if (preset === 'levelup') sl('sf2').value = 'Assurance'
  if (preset === 'import') { sl('sf2').value = 'Additional Lore'; state.ch.subs['sf2:Additional Lore'] = 'Engineering Lore'; state.ch.subs['af1:Adapted Cantrip'] = 'Produce Flame' }
  syncGrants()
  // Free Archetype and Ancestry Paragon on, with picks (General Training in a paragon slot grants a general feat).
  if (preset !== 'new') {
    const imported = preset === 'import'
    state.variants.freeArchetype = true; state.variants.ancestryParagon = true
    if (imported) state.variantsFromImport = ['freeArchetype', 'ancestryParagon']
    syncGrants()
    const put = (vals) => { for (const [id, v] of Object.entries(vals)) { const x = sl(id); if (x) { x.value = v; x.imported = imported } } }
    put({ fa2: 'Linguist Dedication', fa4: 'Spot Translate', ap1: 'Cooperative Nature', ap3: 'General Training' })
    syncGrants()
    put({ 'g:ap3': 'Incredible Initiative' })
    if (!imported) sl('fa6').value = 'Scroll Trickster Dedication'
    syncGrants()
  }
  state.history = []
  if (name !== null) state.ch.details.name = name
}
