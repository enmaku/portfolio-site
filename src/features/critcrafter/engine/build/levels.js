export const MAX_LEVEL = 20
export const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1)

/** Where a slot stands inside its level: whatever a later choice can depend on comes first. */
export const PHASE = { details: 0, origin: 1, boosts: 2, skills: 3, languages: 4, spells: 4.5, feats: 5, variants: 6, archetypeSpells: 7 }
