// Who adds slots and entries to a build, in this order at every level. A source is a function (build) reading build.level.
// To add one (a spellbook, a deity): write its file, add it here; its slots sort themselves by `phase` (build/levels.js).
import abp from './abp.js'
import details from './details.js'
import origin from './origin.js'
import boosts from './boosts.js'
import feats from './feats.js'
import skills from './skills.js'
import languages from './languages.js'
import variants from './variants.js'
import granted from './granted.js'
import spells from './spells.js'
import tactics from './tactics.js'
import attunement from './attunement.js'
import later from './later.js'
import runes from './runes.js'
import armament from './armament.js'
import dualForm from './dualForm.js'
import lightMortar from './lightMortar.js'

export const SOURCES = [details, origin, boosts, skills, feats, variants, abp, granted, languages, tactics, attunement, later, spells, runes, armament, dualForm, lightMortar]
