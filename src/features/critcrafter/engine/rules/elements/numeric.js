// The elements that only put numbers and facts on the sheet (#728).
import baseSpeed from './baseSpeed.js'
import craftingAbility from './craftingAbility.js'
import creatureSize from './creatureSize.js'
import fastHealing from './fastHealing.js'
import immunity from './immunity.js'
import multipleAttackPenalty from './multipleAttackPenalty.js'
import resistance from './resistance.js'
import sense from './sense.js'
import specialResource from './specialResource.js'
import specialStatistic from './specialStatistic.js'
import tempHp from './tempHp.js'
import weakness from './weakness.js'

export const NUMERIC = {
  BaseSpeed: baseSpeed, CraftingAbility: craftingAbility, CreatureSize: creatureSize, FastHealing: fastHealing, Immunity: immunity,
  MultipleAttackPenalty: multipleAttackPenalty, Resistance: resistance, Sense: sense, SpecialResource: specialResource,
  SpecialStatistic: specialStatistic, TempHP: tempHp, Weakness: weakness,
}

/** Every key that changes a number, a proficiency or a fact of the sheet; the older files' too. */
export const NUMERIC_KEYS = ['ActiveEffectLike', 'ActorTraits', 'AdjustModifier', 'DexterityModifierCap', 'FlatModifier', 'MartialProficiency', ...Object.keys(NUMERIC)]
