// What each kind of slot holds. A kind is:
//   store(value, { build, slot })   the value to keep, tidied; undefined when that leaves the slot empty
//   text({ build, slot, value })    the answer in words, '' when there is none
//   filled({ build, slot, value })  whether nothing is left to choose
//   problems?({ build, slot, value }) what is wrong with the answer: [{ code, ok: false | null, text, why }] (null: can't be checked).
//                                 `code` is saved when the user accepts the problem: stable, no wording, another one for another problem
//   choice({ build, slot, value, without }) what a picker shows. `without` is the build with this slot empty.
// To add one: write its file, add it here, and have a source add slots of that kind.
import apex from './apex.js'
import boosts from './boosts.js'
import choice from './choice.js'
import details from './details.js'
import languages from './languages.js'
import pick from './pick.js'
import potency from './potency.js'
import runes from './runes.js'
import skill from './skill.js'
import skills from './skills.js'
import spells from './spells.js'

export const KINDS = { details, pick, feat: pick, choice, boosts, skills, skill, languages, spells, apex, potency, runes }
