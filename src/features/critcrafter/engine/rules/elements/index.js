// The rule elements the engine understands, by Foundry's key. A handler has one or both of:
//   walk({ build, inst, rule })         while the build is walked: open a choice, grant an entry, set a roll option
//   apply({ actor, inst, rule, value }) for the numbers: see numbers/actor.js. `priority` orders the applying.
// To add one: write its file, add it here. A key with no handler is recorded in `unmodelled`, never guessed at.
import adjustModifier from './adjustModifier.js'
import adjustStrike from './adjustStrike.js'
import activeEffectLike from './activeEffectLike.js'
import actorTraits from './actorTraits.js'
import ancestryBoostSwap from './ancestryBoostSwap.js'
import apparition from './apparition.js'
import naturalArmor from './naturalArmor.js'
import innateSpell from './innateSpell.js'
import innateTradition from './innateTradition.js'
import choiceSet from './choiceSet.js'
import criticalSpecialization from './criticalSpecialization.js'
import damageAlteration from './damageAlteration.js'
import damageDice from './damageDice.js'
import deity from './deity.js'
import dexterityModifierCap from './dexterityModifierCap.js'
import flatModifier from './flatModifier.js'
import focusSpell from './focusSpell.js'
import grantItem from './grantItem.js'
import itemAlteration from './itemAlteration.js'
import martialProficiency from './martialProficiency.js'
import { NUMERIC } from './numeric.js'
import rollOption from './rollOption.js'
import skillIncrease from './skillIncrease.js'
import splinterFaith from './splinterFaith.js'
import strike from './strike.js'

const HANDLERS = { ...NUMERIC, ActiveEffectLike: activeEffectLike, Apparition: apparition, ActorTraits: actorTraits, AdjustModifier: adjustModifier, ChoiceSet: choiceSet, DexterityModifierCap: dexterityModifierCap, FlatModifier: flatModifier, FocusSpell: focusSpell, GrantItem: grantItem, MartialProficiency: martialProficiency, RollOption: rollOption, SkillIncrease: skillIncrease,
  AdjustStrike: adjustStrike, AncestryBoostSwap: ancestryBoostSwap, NaturalArmor: naturalArmor, InnateSpell: innateSpell, InnateTradition: innateTradition, CriticalSpecialization: criticalSpecialization, DamageAlteration: damageAlteration, DamageDice: damageDice, Deity: deity, ItemAlteration: itemAlteration, Strike: strike, SplinterFaith: splinterFaith }

export const isModelled = (key) => key in HANDLERS
const pick = (part) => Object.fromEntries(Object.entries(HANDLERS).filter(([, h]) => h[part]).map(([k, h]) => [k, h[part]]))
export const WALK = pick('walk')
export const APPLY = Object.fromEntries(Object.entries(HANDLERS).filter(([, h]) => h.apply))
