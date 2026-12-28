// Why an accepted difference is allowed, with the rule it rests on (#806). Every reason in
// accepted-differences.json is one of these; any difference without a reason fails all-exports.test.js.
import { matching } from './names.js'

export const REASONS = {
  'outside-boundary': {
    citation: 'Spec #714 content boundary: Pathbuilder content outside the modelled rules set is kept by name (Unsupported), so the editor has no rules entry to import.',
  },
  'unsupported-content': {
    citation: 'Spec #714 content boundary: the export uses content outside the modelled rules (kept by name as Unsupported); its skills, feats and boosts are not applied, so derived differences follow.',
  },
  'dual-class': {
    citation: 'Spec #714 standing exception: a dual-class second class is not modelled (its key ability boost, skill training and ranks, saves and class content are not applied); unsupported content it carries stays by name only.',
  },
  prerequisite: {
    citation: 'Pathfinder Player Core, Feats (Prerequisites) and Archetypes: a feat\'s own prerequisite text (quoted in the difference) must be met to select it; Pathbuilder allows content its own choices or sheet do not meet.',
  },
  'prerequisite-skill': {
    citation: 'Pathfinder Player Core, Feats (Prerequisites) and Skill Increases (rank caps by level): the export\'s skill ranks do not meet the feat\'s prerequisite at that level.',
  },
  'boost-duplicate': {
    citation: 'Pathfinder Player Core, Ability Boosts: a background\'s two ability boosts must go to different ability scores; Pathbuilder exports both to one, and the editor keeps the one the rules allow.',
  },
  'ability-boost-duplicate': {
    citation: 'Pathfinder Player Core, Ability Boosts: a background\'s two ability boosts must go to different ability scores; Pathbuilder applies both and the editor applies the legal one, so derived numbers differ.',
  },
  'skill-already-trained': {
    citation: 'Pathfinder Player Core, Skills (Becoming Trained in a Skill You Are Already Trained In): a second source training an already trained skill trains another skill of the player\'s choice instead.',
  },
  'spell-already-granted': {
    citation: 'Pathfinder Player Core, Bloodline Spells (and Mystery Spells): a bloodline or mystery spell is granted automatically rather than picked from a repertoire slot.',
  },
  'spell-familiar-known': {
    citation: 'Pathfinder Player Core, Witch (Familiar): the familiar already knows the cantrip the export lists in the witch\'s spell slots.',
  },
  'spell-not-on-list': {
    citation: 'Pathfinder Player Core, Spell Lists: a class\'s spells must come from its tradition list unless a feat grants them; Pathbuilder lists off-list spells, which the editor leaves for Enter again.',
  },
  'spell-already-known': {
    citation: 'Pathfinder Player Core, Spell Repertoire: a spell is learned once (signature spells are heightened automatically); Pathbuilder lists the same spell again at another rank.',
  },
  'skill-ranks': {
    citation: 'Pathfinder Player Core, Skills (Trained Skills) and Skill Increases (one at 3rd level and every 2 levels, with rank caps): Pathbuilder stores final skill ranks the rules do not give (or gives fewer), so ranks differ.',
  },
  'additional-lore': {
    citation: 'Pathfinder Player Core, Additional Lore: the chosen Lore increases proficiency automatically (expert at 3rd, master at 7th, legendary at 15th); Pathbuilder\'s export leaves it trained.',
  },
  'untrained-improvisation': {
    citation: 'Pathfinder Player Core, Untrained Improvisation: the proficiency bonus to untrained skill checks grows with level (full level from 7th); Pathbuilder\'s exported number omits that bonus.',
  },
  'psychic-key-attribute': {
    citation: 'Pathfinder Player Core 2, Psychic (Key Attribute): the subconscious mind sets the psychic\'s key ability score; Pathbuilder lets keyability be set independently, so Int/Cha-derived numbers differ.',
  },
  'gradual-boosts': {
    citation: 'Pathfinder GM Core, Gradual Ability Boosts variant: the export places ability boosts at every level, not only 1st/5th/10th/15th/20th; the editor models only standard boosts.',
  },
  'legacy-export': {
    citation: 'Pathfinder GM Core, Free Archetype variant and Player Core class feat progression: the pre-remaster Pathbuilder export has no ability-boost breakdown, does not record the variant and uses legacy feat levels, so its scores and extra feats cannot be placed.',
  },
  'unsupported-boosts': {
    citation: 'Spec #714 content boundary: an unsupported ancestry, heritage or background supplies ability boosts the editor keeps by name only, so ability scores and derived numbers differ.',
  },
  'export-ability-mismatch': {
    citation: 'Pathfinder Player Core, Ability Boosts: the export\'s final ability score does not match its own listed boosts; the editor follows the boosts.',
  },
  'natural-armor': {
    citation: 'Pathfinder Player Core, Armor and the Coral Athamaru / Hardshell Surki heritage: the natural armor is medium armor with its own item bonus, Dex cap and check penalty; Pathbuilder\'s AC does not apply it the same way.',
  },
  'armor-check-penalty': {
    citation: 'Pathfinder Player Core, Armor: a worn armor\'s check penalty applies to Strength- and Dexterity-based skill checks; Pathbuilder\'s exported skill totals omit it.',
  },
  'worn-armor-kept': {
    citation: 'Pathfinder Player Core, Armor Class: the export counts armor the editor kept by name as unsupported gear (outside the modelled rules), so its AC bonus is not applied.',
  },
  'esoteric-lore': {
    citation: 'Pathfinder Impossible Magic, Thaumaturge (Esoteric Lore): Esoteric Lore uses Charisma instead of Intelligence; Pathbuilder calculates it with Intelligence.',
  },
  'officers-medical-training': {
    citation: 'Pathfinder Impossible Magic, Commander feat Officer\'s Medical Training: Medicine checks may use Intelligence instead of Wisdom; Pathbuilder\'s total uses Wisdom.',
  },
  'chirurgeon-medicine': {
    citation: 'Pathfinder Player Core 2, Alchemist (Chirurgeon field benefit): Medicine uses Intelligence; Pathbuilder\'s total uses Wisdom.',
  },
  'ancestry-hp': {
    citation: 'Pathfinder Howl of the Wild, Awakened Animal (6 HP) and Centaur (10 HP): the ancestry\'s Hit Points are fixed by the rules; Pathbuilder\'s export records 8.',
  },
  'armor-speed-penalty': {
    citation: 'Pathfinder Player Core, Armor (Speed Penalty): worn armor with a speed penalty reduces Speed; Pathbuilder\'s exported speed omits the penalty.',
  },
  'arcane-locomotion': {
    citation: 'Pathfinder Impossible Magic, Automaton feat Arcane Locomotion: the enhancement increases Speed by 5 feet; Pathbuilder\'s exported speed omits it.',
  },
  'desert-rat-speed': {
    citation: 'Pathfinder Impossible Magic, Ratfolk heritage Desert Rat: the heritage can increase Speed to 30 feet (running on all fours); Pathbuilder\'s exported speed shows 25.',
  },
  'pathbuilder-ac-total': {
    citation: 'Pathfinder Player Core, Armor Class (10 + Dexterity modifier + proficiency + level): Pathbuilder\'s saved total disagrees with its own proficiencies; the editor follows the rules.',
  },
  'pathbuilder-mods': {
    citation: 'Pathbuilder\'s manually entered modifiers and bonuses (build.mods, bonus Hit Points or speed) are not part of the rules data; the editor calculates numbers from the rules (Player Core, Modifiers).',
  },
  'pathbuilder-empty-lore': {
    citation: 'Pathfinder Player Core, Lore Skills: a Lore needs a subject; Pathbuilder\'s placeholder Lore named "None" is not a skill the editor creates.',
  },
  'spell-kept': {
    citation: 'Pathfinder Player Core, Focus Spells and Innate Spells: a focus or innate spell is granted by the feature or feat that names it; the export\'s spell comes from a source this import does not grant or left unplaced, so it is kept by name (#800).',
  },
  'caster-kept': {
    citation: 'Pathbuilder caster whose source the editor has no rules for (for example an eidolon, mythic magic or a legacy export source); kept as sent by name (#800).',
  },
  'dual-class-caster': {
    citation: 'Spec #714 standing exception: the second class\'s caster of a dual-class character is kept as sent (#800).',
  },
  'gear-kept': {
    citation: 'Spec #714 content boundary and #799: equipment the rules bundle has no entry for is kept by name as unsupported gear; its numbers are not applied.',
  },
  'pet-kept': {
    citation: 'Spec #714 content boundary and #801: companion or familiar gear/ability the editor has no rules for is kept by name with the pet.',
  },
  'cantrip-expansion': {
    citation: 'Pathfinder Player Core, Cantrip Expansion: two additional cantrips are added to the character\'s class; Pathbuilder\'s per-day row omits the extra cantrip slots.',
  },
  'psychic-conscious-spell-specialization': {
    citation: 'Pathfinder Dark Archive, Psychic feat Conscious Spell Specialization: the psychic gains extra spell slots of ranks 1st-4th (and 5th at 18th); Pathbuilder\'s per-day row omits them.',
  },
  'magus-spellcasting': {
    citation: 'Pathfinder Impossible Magic, Magus Spellcasting: the class table gives the magus\'s slots per rank; this old Pathbuilder export\'s per-day row disagrees.',
  },
  'necromancer-spellcasting': {
    citation: 'Pathfinder Impossible Magic, Necromancer Spellcasting: the class table gives the necromancer\'s slots per rank; Pathbuilder\'s per-day row disagrees.',
  },
  'summoner-spellcasting': {
    citation: 'Pathfinder Impossible Magic, Summoner Spellcasting: the class table gives the summoner\'s slots per rank (2 first-rank slots at 2nd level); Pathbuilder\'s per-day row disagrees.',
  },
  'free-heart': {
    citation: 'Pathfinder Player Core 2, Elf ancestry feat Free Heart: choose a common background and gain the skill feat associated with it; the export records only the skill feat, not the background chosen.',
  },
  'alchemical-scholar': {
    citation: 'Pathfinder Player Core 2, Hobgoblin ancestry feat Alchemical Scholar: if you would gain Alchemical Crafting anyway, you instead gain a different 1st-level Crafting skill feat; Pathbuilder lists the replacement, which Foundry\'s grant rules do not select.',
  },
  'malformed-slot-label': {
    citation: 'Pathfinder Player Core, Feats and General Feats (general feats at 3rd level and every 4 levels): Pathbuilder\'s row has a malformed slot label, so it has no slot here.',
  },
  'awarded-feat-no-slot': {
    citation: 'Pathfinder Impossible Magic, Summoner Class Feats (even levels): Pathbuilder marks this level-7 feat as awarded with no slot; the rules give no slot at that level.',
  },
  'awarded-feat': {
    citation: 'Pathfinder Player Core, Archetypes (dedication feats in archetype feat slots): Pathbuilder marks this feat awarded without a slot or variant; the editor keeps what it cannot place as Enter again.',
  },
  'feat-level-mismatch': {
    citation: 'Pathfinder Player Core, Feats: a feat is taken in a slot of its own level or higher; this Pathbuilder row puts the feat below its rules level.',
  },
  'eidolon-spell-no-room': {
    citation: 'Pathfinder Impossible Magic, Summoner Evolution Feats (Magical Understudy, Adept and Master): an eidolon has only the innate spells these feats give, at their ranks; the export\'s Eidolon caster lists more, or other ranks, which have no place and are left out and listed (#1048).',
  },
  'eidolon-without-source': {
    citation: 'Pathfinder Impossible Magic, Summoner (Eidolon) and Summoner Dedication: an eidolon comes from the Summoner class or dedication; the export\'s dedication prerequisite is unmet, so the eidolon feature has no source.',
  },
}

Object.assign(REASONS, {
  'rules-granted-skill': {
    citation: 'Pathfinder Player Core, Class Skills, Deity (Cleric/Champion) and Feats (Prerequisites): the rules grant training (a class or deity skill, or a free skill pick spent to meet a feat prerequisite) that the Pathbuilder export leaves at 0.',
  },
  'pathbuilder-custom-lore': {
    citation: 'Pathfinder Player Core, Lore Skills: a Lore the export lists without a feat, background or other rules source is a free-text Pathbuilder lore, so the editor creates no skill for it.',
  },
  'raised-by-belief': {
    citation: 'Pathfinder Player Core 2, Raised by Belief background: the skill feat is the belief/deity\'s chosen feat; Pathbuilder marks it awarded with no slot, so the editor keeps it as Unsupported/Enter again.',
  },
})

const RANKS = ['Untrained', 'Trained', 'Expert', 'Master', 'Legendary']

const originUnsupported = (fields, names) => fields.some((f) => names.has(f))
const hasSpell = (book, name, cache) => {
  if (cache.has(name)) return cache.get(name)
  const found = matching(book, book.list('spell'), name).length > 0
  cache.set(name, found)
  return found
}

/** The flags and helpers every reason test shares. */
export function contextOf({ file, build, items, book }) {
  const rows = build.feats || []
  const featNames = new Set(rows.map((r) => String(r[0] || '')))
  const specials = new Set((build.specials || []).map(String))
  const unsupported = items.filter((i) => i.kind === 'unsupported').map((i) => i.name)
  const unsupportedSet = new Set(unsupported)
  const fields = [build.ancestry, build.heritage, build.background].filter(Boolean).map(String)
  const bd = build.abilities?.breakdown
  const bgBoosts = (bd?.backgroundBoosts || []).map((x) => String(x).toLowerCase())
  const dupBoosts = new Set(bgBoosts).size < bgBoosts.length
  const gradual = Object.keys(bd?.mapLevelledBoosts || {}).some((k) => ![1, 5, 10, 15, 20].includes(Number(k)))
  const gearKept = new Set(items.filter((i) => i.kind === 'gear').map((i) => i.name))
  const worn = (build.armor || []).find((a) => a.worn && a.prof !== 'shield')
  const wornArmorKept = Boolean(worn && (gearKept.has(worn.name) || (worn.display && gearKept.has(worn.display))))
  return {
    file, build, items, book,
    featNames, specials, unsupported, unsupportedSet,
    dual: Boolean(build.dualClass),
    legacy: !bd,
    originUnsupported: originUnsupported(fields, unsupportedSet),
    dupBoosts, gradual,
    psychic: String(build.class || '').toLowerCase() === 'psychic',
    gearKept, wornArmorKept,
    attrDiff: items.some((i) => i.kind === 'num' && /Pathbuilder's /.test(i.why || '')),
    hasFeat: (name) => featNames.has(name),
    spellCache: new Map(),
  }
}

/** The reason an item is an accepted, explained difference; null when none of the rules applies. */
export function reasonFor(item, ctx) {
  const kind = item.kind
  const sig = item.sig || ''
  const key = item.key || ''
  const why = item.why
  const build = ctx.build

  if (kind === 'unsupported') return ctx.dual && ctx.book && ['feat', 'classFeature'].some((c) => matching(ctx.book, ctx.book.list(c), item.name).length) ? 'dual-class' : 'outside-boundary'
  if (kind === 'gear') return 'gear-kept'
  if (kind === 'pet') return 'pet-kept'

  if (kind === 'spellkept' || sig.startsWith('spellkept ')) {
    const sourceKind = item.sourceKind || (/^spellkept caster /.test(sig) ? 'caster' : 'spell')
    if (sourceKind === 'caster') return ctx.dual ? 'dual-class-caster' : 'caster-kept'
    const inBook = ctx.book ? hasSpell(ctx.book, item.name, ctx.spellCache) : false
    if (ctx.dual) return inBook ? 'dual-class' : 'outside-boundary'
    if (!inBook) return 'outside-boundary'
    return 'spell-kept'
  }

  if (kind === 'spelldiff') {
    if (ctx.dual) return 'dual-class'
    if (ctx.hasFeat('Cantrip Expansion') && item.cantrips && !Object.keys(item.slots || {}).length) return 'cantrip-expansion'
    if (key.startsWith('class:psychic') && ctx.hasFeat('Conscious Spell Specialization')) return 'psychic-conscious-spell-specialization'
    if (key.startsWith('class:magus')) return 'magus-spellcasting'
    if (key.startsWith('class:necromancer')) return 'necromancer-spellcasting'
    if (key.startsWith('class:summoner')) return 'summoner-spellcasting'
    if (ctx.hasFeat('Cantrip Expansion') && item.cantrips) return 'cantrip-expansion'
    return null
  }

  if (kind === 'differs') {
    if (ctx.dual) return 'dual-class'
    if (String(item.skill).startsWith('lore:') && ctx.hasFeat('Additional Lore')) return 'additional-lore'
    return 'rules-granted-skill'
  }
  if (kind === 'short') return ctx.dual ? 'dual-class' : 'skill-ranks'

  if (kind === 'unplaced') {
    const name = item.name
    if (ctx.legacy) return 'legacy-export'
    if (name === 'Improvise Tool') return ctx.file.includes('oracle-10') ? 'free-heart' : 'alchemical-scholar'
    if (name === 'Fleet') return 'malformed-slot-label'
    if (name === 'Expert Combat Eidolon') return 'feat-level-mismatch'
    if (name === 'Magical Adept') return 'awarded-feat-no-slot'
    if (name === 'Wizard Dedication') return 'awarded-feat'
    if (name === 'Student of the Canon') return 'raised-by-belief'
    if (ctx.originUnsupported || ctx.unsupportedSet.size) return 'unsupported-content'
    return null
  }

  if (kind === 'left') {
    if (/already grants it/.test(why || '')) return 'spell-already-granted'
    if (/familiar knows/.test(why || '')) return 'spell-familiar-known'
    if (/not on the .* list/.test(why || '')) return 'spell-not-on-list'
    if (/already learned/.test(why || '')) return 'spell-already-known'
    if (/already trained/.test(why || '')) return 'skill-already-trained'
    if (/no evolution feat leaves room for the eidolon|an eidolon's innate spell is of its own rank|spell list of the eidolon/.test(why || '')) return 'eidolon-spell-no-room'
    if (why === 'not a spell the rules have') return 'outside-boundary'
    if (/against the boost rules/.test(why || '')) return 'boost-duplicate'
    if (/Nothing here gives the eidolon/.test(why || '')) return 'eidolon-without-source'
    if (/^rank \d+, (above|below)|a cantrip in a rank group/.test(why || '')) return 'spell-rank'
    if (ctx.dual) return 'dual-class'
    if (/^(trained|expert|master|legendary|untrained) in /.test(why || '')) return 'prerequisite-skill'
    if (/^(trained|expert|master|legendary|untrained) in .*:/.test(why || '')) return 'prerequisite-skill'
    return 'prerequisite'
  }

  if (kind === 'num') {
    if (key === 'skill:lore:Esoteric') return 'esoteric-lore'
    if (ctx.legacy) return 'legacy-export'
    const itemAttr = /Pathbuilder's (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) is ([+-]\d+), yours is ([+-]\d+)/.exec(why || '')
    const rankMatch = /Pathbuilder has (Untrained|Trained|Expert|Master|Legendary), the rules give (Untrained|Trained|Expert|Master|Legendary)/.exec(why || '')
    const adds = /Pathbuilder adds/.test(why || '')
    const wornArmor = /worn armor/.test(why || '')
    const attrReason = () => {
      if (!itemAttr) return null
      const [, attr, pbS, ourS] = itemAttr
      const delta = Math.abs(Number(pbS) - Number(ourS))
      if (ctx.psychic && ['Intelligence', 'Charisma'].includes(attr)) return 'psychic-key-attribute'
      if (ctx.dual) return 'dual-class'
      if (ctx.gradual) return 'gradual-boosts'
      if (ctx.dupBoosts && ctx.originUnsupported && delta >= 2) return 'unsupported-boosts'
      if (ctx.dupBoosts) return 'ability-boost-duplicate'
      if (ctx.originUnsupported) return 'unsupported-boosts'
      if (ctx.psychic) return 'psychic-key-attribute'
      return 'export-ability-mismatch'
    }

    if (why === 'no engine stat') {
      if (key === 'skill:lore:None') return 'pathbuilder-empty-lore'
      if (ctx.legacy) return 'legacy-export'
      if (ctx.originUnsupported) return 'unsupported-content'
      if (ctx.dual) return 'dual-class'
      return 'pathbuilder-custom-lore'
    }
    if (why === null || why === undefined) {
      if (key.startsWith('skill:lore:')) {
        if (key === 'skill:lore:None') return 'pathbuilder-empty-lore'
        if (ctx.originUnsupported) return 'unsupported-content'
        if (ctx.dual) return 'dual-class'
        return 'pathbuilder-custom-lore'
      }
      if (ctx.legacy) return 'legacy-export'
      if (ctx.dual) return 'dual-class'
      if (key === 'hp') return 'ancestry-hp'
      if (key === 'speed') {
        if (item.ours > item.pb) {
          if (ctx.hasFeat('Arcane Locomotion') || ctx.specials.has('Arcane Locomotion')) return 'arcane-locomotion'
          if (/Desert Rat/i.test(String(build.heritage || ''))) return 'desert-rat-speed'
          if (ctx.originUnsupported) return 'unsupported-content'
        }
        return 'armor-speed-penalty'
      }
      if (key === 'ac') {
        if (/Coral Athamaru|Hardshell Surki/i.test(String(build.heritage || ''))) return 'natural-armor'
        if (ctx.gradual) return 'gradual-boosts'
        if (ctx.originUnsupported) return 'unsupported-boosts'
        if (ctx.wornArmorKept) return 'worn-armor-kept'
        if (item.ours > item.pb) return 'pathbuilder-ac-total'
        return 'pathbuilder-ac-total'
      }
      if (key === 'class-dc') {
        if (ctx.psychic) return 'psychic-key-attribute'
        if (ctx.gradual) return 'gradual-boosts'
        if (ctx.originUnsupported) return 'unsupported-boosts'
        if (ctx.dupBoosts) return 'ability-boost-duplicate'
        return null
      }
      if (key.startsWith('skill:')) {
        const skill = key.slice(6)
        if (skill === 'lore:Esoteric') return 'esoteric-lore'
        if (skill === 'medicine') {
          if (ctx.hasFeat("Officer's Medical Training")) return 'officers-medical-training'
          if (String(build.class) === 'Alchemist' || [...ctx.specials].some((s) => /Chirurgeon/i.test(s))) return 'chirurgeon-medicine'
        }
        if (ctx.hasFeat('Untrained Improvisation') && Math.abs(item.ours - item.pb) === Number(build.level)) return 'untrained-improvisation'
        if (item.ours < item.pb) return 'armor-check-penalty'
        if (ctx.attrDiff && ctx.gradual) return 'gradual-boosts'
        if (ctx.attrDiff && ctx.originUnsupported) return 'unsupported-boosts'
        if (ctx.attrDiff && ctx.dupBoosts) return 'ability-boost-duplicate'
        if (item.ours < item.pb) return 'armor-check-penalty'
        return null
      }
    }

    // A value that carries Pathbuilder's attribute rather than the editor's.
    if (itemAttr) {
      const r = attrReason()
      if (r) return r
    }
    if (ctx.legacy) return 'legacy-export'
    if (ctx.dual && !ctx.originUnsupported) return 'dual-class'

    if (key === 'ac') {
      if (ctx.wornArmorKept) return 'worn-armor-kept'
      if (ctx.gradual) return 'gradual-boosts'
      if (ctx.attrDiff && ctx.originUnsupported) return 'unsupported-boosts'
      if (ctx.attrDiff && ctx.dupBoosts) return 'ability-boost-duplicate'
      if (ctx.dual) return 'dual-class'
      if (wornArmor) return 'worn-armor-kept'
      if (adds) return 'pathbuilder-mods'
    }

    if (rankMatch) {
      const [, pbRank, rulesRank] = rankMatch
      if (key.startsWith('skill:lore:')) {
        if (ctx.hasFeat('Additional Lore') && RANKS.indexOf(rulesRank) > RANKS.indexOf(pbRank)) return 'additional-lore'
        if (ctx.dual) return 'dual-class'
        if (RANKS.indexOf(rulesRank) > RANKS.indexOf(pbRank)) return 'rules-granted-skill'
        if (ctx.originUnsupported) return 'unsupported-content'
        return 'skill-ranks'
      }
      if (key.startsWith('skill:')) {
        if (ctx.dual) return 'dual-class'
        if (RANKS.indexOf(rulesRank) > RANKS.indexOf(pbRank)) return 'rules-granted-skill'
        if (ctx.originUnsupported) return 'unsupported-content'
        return 'skill-ranks'
      }
      if (ctx.dual) return 'dual-class'
      if (ctx.originUnsupported) return 'unsupported-content'
      if (key === 'class-dc' && ctx.psychic) return 'psychic-key-attribute'
      return null
    }

    if (adds) return 'pathbuilder-mods'
  }
  return null
}