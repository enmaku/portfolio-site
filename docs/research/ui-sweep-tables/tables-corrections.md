# Hand-authored tables and corrections — what opens a step or reaches a UI surface

**Ticket:** [#814](https://github.com/enmaku/portfolio-site/issues/814) (wayfinder research; parent [#812](https://github.com/enmaku/portfolio-site/issues/812), map [#811](https://github.com/enmaku/portfolio-site/issues/811), spec [#714](https://github.com/enmaku/portfolio-site/issues/714), decisions [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Branch:** `research/ui-sweep-tables` (based on `feat/critcrafter-desktop-editor`). **Bundle:** v43, `public/critcrafter/rules/manifest.json`; 8,062 records loaded from `public/critcrafter/rules/{orc,ogl}/*.json` (7,754 ORC + 308 OGL), the 86 `table` entries among them.

The 86 hand-authored table files and the 651 corrections in 39 files ship **exactly as authored**: every `scripts/critcrafter-hand-authored/tables/*.json` is deep-equal to its record in `public/critcrafter/rules/{orc,ogl}/table.*.json` once the build's added `category: "table"` is removed (86/86, 0 differences), and every correction lands on an entry that is in the bundle (0 orphans) via `mergeHandAuthored()` in `scripts/critcrafter-hand-authored-lib.mjs`. Of the 86 tables, **43 open a plan slot** at some row (29 `feat-slots-*`, 10 of the 14 `spellcasting-*`, `apparitions`, `tactics-commander`, `light-mortar` and — a correction to #812's classifier — `runic-repertoire`), and the other 43 put nothing in the plan: 39 data/pick tables that put numbers on the sheet or fill a picker pool (`prerequisites-*`, `focus-spells-*`, `formulas-*`, `take-levels-*`, `critical-specializations*`, `deities`, `runesmith-runes`, `key-attributes-eldritch-trickster`, `thralls-necromancer`) plus the 4 casting tables that learn nothing by level (cleric, druid, animist, animist-apparition, §1.3). #812's table classifier mislabels three things that matter to the sweep: the two `focus-spells-*` tables are **read** (`engine/casting/focus.js`) with 133 + 14 rows, not "not read … 0 rows"; `runic-repertoire` **does** open steps (`ChoicePanel → RuneLearn`); and `thralls-necromancer`, `apparitions`, `spellcasting-archetype` and `light-mortar` carry structure the scan never counted. Row-level gaps found: six ORC focus domain rows no hand-authored deity offers, the commander's `folio` column that nothing reads, and one archetype feat (`feat:advanced-mysteries`, Oracle) that grants a class feat with no `feat-slots` row behind it.

## How the two layers reach the app

- **Merge.** `npm run critcrafter:ingest` → `mergeHandAuthored(entries, { corrections, tables })` in `scripts/critcrafter-hand-authored-lib.mjs`: a correction is applied to a `structuredClone` of its entry (JSON-Pointer paths restricted to `/name`, `/description`, `/system`; `from`+`to` replace, `from` alone removes, `to` alone adds), and each table is added as one entry of category `table` under `assertCited()` (licence, `remaster`, `title`, `source`, id `table:<slug>`). Both are copied into `public/critcrafter/rules/{orc,ogl}/`, and one `manifest.json` lists both licences, so the engine's `Rulebook` sees all 86 tables in one book (`engine/rulebook.js` constructor).
- **Because the corrections are merged before the bundle is written, #812's scan of the shipped bundle already saw every rule element they inject** — proven by the totals: the bundle holds `SkillIncrease` × 3, `Apparition` × 14, `FocusSpell` × 154 and `InnateSpell` × 285, exactly what the corrections add, and 634 entries carry a `corrections` trailer. What the scan cannot see is table data and engine code, which is this file.
- **Plan steps.** `editor/plan/StepDialog.vue` routes a slot by kind: `feat`/`pick` → `FeatPicker.vue`; `spells`/`runes`/`sub`/`details` → `ChoicePanel.vue` (`SpellLearn`, `RuneLearn`, `SubChoice`, `DetailsForm`); anything else (`boost`, `skills`, `skill`, `langs`) → `PickerModal.vue` (`BoostGroups`, `SkillList`, `LangPicker`); `unsupported` → `UnsupportedPanel.vue`; a pet row → `PetChoiceDialog`. Rows are judged in `engine/build/kinds/pick.js` `judge()` (`ok`/`unmet`/`unchecked`/`other` + `checks[]`), shown greyed with their reason in `FeatPicker`, flagged in `AttentionList.vue`, and repaired one-click from `engine/prerequisites/repairs.js`.
- **Non-plan surfaces.** `SpellsTab`/`SpellSections.vue` (focus, innate, thralls), `SpellPicker`/`SlotTableDialog` (casting), `ActionsTab.vue` (runic repertoire), `SheetVitals.vue` + `store/engine.js` `supplies()` (formulas, vials, max etched runes), `WeaponsTab`/strikes (critical specialization, light mortar), `GearTab` → `ItemDialog.vue` (item `ChoiceSet`s), `DetailsForm` (deity field).

### Reader map (table family → code → surface)

| Family | Read by | Surface |
| --- | --- | --- |
| `feat-slots-*` | `engine/rulebook.js` `this.featSlots`; `engine/build/sources/granted.js`; `engine/build/sources/feats.js` (`limit`, `skillsOf`); `engine/build/kinds/pick.js` | `FeatPicker` |
| `spellcasting-*` (+ `archetype`) | `engine/casting/casters.js` (`castersOf`, `perDay`, `wantedAt`), `engine/casting/archetype.js`, `engine/build/sources/spells.js`, `engine/casting/view.js` | `ChoicePanel → SpellLearn`, `SpellsTab`, `SlotTableDialog` |
| `runic-repertoire` | `engine/rulebook.js` `this.repertoire`; `engine/build/sources/runes.js`; `engine/runesmith.js` `repertoireAt` | `ChoicePanel → RuneLearn`, `ActionsTab`, breakdown |
| `runesmith-runes` | `engine/rulebook.js` constructor (`runeEntries`); `engine/build/kinds/runes.js` | `RuneLearn` pool |
| `apparitions` | `engine/build/sources/attunement.js`; `engine/casting/casters.js` `apparitionRepertoire`; `engine/rules/elements/apparition.js`; `engine/casting/archetype.js` | `FeatPicker` (attuned + primary), `SpellsTab`, sheet skills |
| `tactics-*` | `engine/build/sources/tactics.js`; `engine/prerequisites/standing.js` (`prepared-tactics`) | `FeatPicker` ("Prepared tactic") |
| `light-mortar` | `engine/build/sources/lightMortar.js`; `engine/gear/lightMortar.js` `lightMortarOf` | `SubChoice`; strike + siege object stats |
| `prerequisites-*` | `engine/rulebook.js` `this.prerequisites`/`this.standIns`; `engine/prerequisites/{parse,check,repairs}.js`; `engine/build/kinds/pick.js` | `FeatPicker` status/why/repairs, `AttentionList` |
| `focus-spells-*` | `engine/casting/focus.js` (`tables`, `rowsOf`, `focusSource`, `traditionOf`); `engine/rules/elements/focusSpell.js`; `engine/actions/focus.js` | `SpellsTab` focus sources; sheet pool/tradition/proficiency |
| `formulas-*` | `engine/numbers/formulas.js`; `engine/view.js` `sheet.formulas` | `SheetVitals` supplies line |
| `take-levels-*` | `engine/rulebook.js` `this.takeLevels`; `engine/build/kinds/pick.js` `judge()` | `FeatPicker` "Level N" bar |
| `critical-specializations*` | `engine/rulebook.js` `this.criticalSpecializations`; `engine/numbers/stats/strikes.js` `critical()` | Strike damage line |
| `deities` | `engine/rulebook.js` constructor (`deityEntries`); `engine/deities.js`; `engine/rules/elements/deity.js`; `engine/casting/casters.js` `deitySpells` | deity `FeatPicker`, `DetailsForm`, domain `SubChoice`, `SpellsTab` |
| `key-attributes-*` | `engine/rulebook.js` `this.grantedKeys`; `engine/build/boostGroups.js` | `PickerModal → BoostGroups` |
| `thralls-necromancer` | `engine/thralls.js` `thrallsOf`; `engine/view.js` | `SpellsTab` "Thralls · not pets" |

## 1. Table inventory and the step tables

### 1.1 Inventory (86 tables, 640 authored rows)

`rows` counts the table's own list (`focusLines`, `rows`, or the sub-lists named); "opens" says whether any row of the table itself adds a plan slot.

| Table | File | Licence | Rows | Opens | Read by (short) |
| --- | --- | --- | --- | --- | --- |
| `table:feat-slots-alchemist` | feat-slots-alchemist.json | ORC | 1 | step | granted.js |
| `table:feat-slots-animist` | feat-slots-animist.json | ORC | 1 | step | granted.js |
| `table:feat-slots-barbarian` | feat-slots-barbarian.json | ORC | 1 | step | granted.js |
| `table:feat-slots-bard` | feat-slots-bard.json | ORC | 1 | step | granted.js |
| `table:feat-slots-champion` | feat-slots-champion.json | ORC | 1 | step | granted.js |
| `table:feat-slots-cleric` | feat-slots-cleric.json | ORC | 1 | step | granted.js |
| `table:feat-slots-commander` | feat-slots-commander.json | ORC | 1 | step | granted.js |
| `table:feat-slots-druid` | feat-slots-druid.json | ORC | 1 | step | granted.js |
| `table:feat-slots-exemplar` | feat-slots-exemplar.json | ORC | 2 | step (1 daily) | granted.js |
| `table:feat-slots-fighter` | feat-slots-fighter.json | ORC | 4 | step (3 daily) | granted.js |
| `table:feat-slots-guardian` | feat-slots-guardian.json | ORC | 1 | step | granted.js |
| `table:feat-slots-gunslinger` | feat-slots-gunslinger.json | ORC | 1 | step | granted.js |
| `table:feat-slots-inventor` | feat-slots-inventor.json | ORC | 1 | step | granted.js |
| `table:feat-slots-investigator` | feat-slots-investigator.json | ORC | 2 | step + limits a slot | granted.js, feats.js |
| `table:feat-slots-kineticist` | feat-slots-kineticist.json | OGL | 1 | step | granted.js |
| `table:feat-slots-magus` | feat-slots-magus.json | ORC | 1 | step | granted.js |
| `table:feat-slots-monk` | feat-slots-monk.json | ORC | 1 | step | granted.js |
| `table:feat-slots-necromancer` | feat-slots-necromancer.json | ORC | 1 | step | granted.js |
| `table:feat-slots-psychic` | feat-slots-psychic.json | ORC | 1 | step | granted.js |
| `table:feat-slots-ranger` | feat-slots-ranger.json | ORC | 1 | step | granted.js |
| `table:feat-slots-rogue` | feat-slots-rogue.json | ORC | 1 | step | granted.js |
| `table:feat-slots-runesmith` | feat-slots-runesmith.json | ORC | 1 | step | granted.js |
| `table:feat-slots-sorcerer` | feat-slots-sorcerer.json | ORC | 1 | step | granted.js |
| `table:feat-slots-summoner` | feat-slots-summoner.json | ORC | 2 | step (1 daily) | granted.js |
| `table:feat-slots-summoner-ogl` | feat-slots-summoner-ogl.json | OGL | 1 | step | granted.js |
| `table:feat-slots-swashbuckler` | feat-slots-swashbuckler.json | ORC | 2 | step + limits a slot | granted.js, feats.js |
| `table:feat-slots-thaumaturge` | feat-slots-thaumaturge.json | ORC | 1 | step | granted.js |
| `table:feat-slots-witch` | feat-slots-witch.json | ORC | 1 | step | granted.js |
| `table:feat-slots-wizard` | feat-slots-wizard.json | ORC | 2 | step (1 daily) | granted.js |
| `table:spellcasting-animist` | spellcasting-animist.json | ORC | 20 | no (fromList) | casters.js |
| `table:spellcasting-animist-apparition` | spellcasting-animist-apparition.json | ORC | 20 | no (apparitions) | casters.js |
| `table:spellcasting-archetype` | spellcasting-archetype.json | ORC | 3 (+12 archetypes) | step | archetype.js |
| `table:spellcasting-bard` | spellcasting-bard.json | ORC | 20 | 19 levels | casters.js |
| `table:spellcasting-cleric` | spellcasting-cleric.json | ORC | 20 | no (fromList) | casters.js |
| `table:spellcasting-druid` | spellcasting-druid.json | ORC | 20 | no (fromList) | casters.js |
| `table:spellcasting-magus` | spellcasting-magus.json | ORC | 20 | 20 levels | casters.js |
| `table:spellcasting-necromancer` | spellcasting-necromancer.json | ORC | 20 | 20 levels | casters.js |
| `table:spellcasting-oracle` | spellcasting-oracle.json | ORC | 20 | 19 levels | casters.js |
| `table:spellcasting-psychic` | spellcasting-psychic.json | ORC | 20 | 19 levels | casters.js |
| `table:spellcasting-sorcerer` | spellcasting-sorcerer.json | ORC | 20 | 19 levels | casters.js |
| `table:spellcasting-summoner` | spellcasting-summoner.json | ORC | 20 | 18 levels | casters.js |
| `table:spellcasting-witch` | spellcasting-witch.json | ORC | 20 | 20 levels | casters.js |
| `table:spellcasting-wizard` | spellcasting-wizard.json | ORC | 20 | 20 levels (+2 picks) | casters.js |
| `table:apparitions` | apparitions.json | ORC | 3 (+14 apparitions, 3 bond ranks) | step | attunement.js |
| `table:tactics-commander` | tactics-commander.json | ORC | 8 | step (7 rows; `folio` dead) | tactics.js |
| `table:light-mortar` | light-mortar.json | ORC | 9 (+weapon block) | step (4 steps) | lightMortar.js |
| `table:runic-repertoire` | repertoire-runesmith.json | ORC | 7 | step | runes.js |
| `table:prerequisites-animist` | prerequisites-animist.json | ORC | 2 | no | prerequisites/* |
| `table:prerequisites-bard` | prerequisites-bard.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-champion` | prerequisites-champion.json | ORC | 7 | no | prerequisites/* |
| `table:prerequisites-commander` | prerequisites-commander.json | ORC | 1 (+1 stand-in) | no | prerequisites/* |
| `table:prerequisites-deity` | prerequisites-deity.json | ORC | 10 | no | prerequisites/* |
| `table:prerequisites-druid` | prerequisites-druid.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-exemplar` | prerequisites-exemplar.json | ORC | 2 | no | prerequisites/* |
| `table:prerequisites-gunslinger` | prerequisites-gunslinger.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-impossible-magic` | prerequisites-impossible-magic.json | ORC | 3 | no | prerequisites/* |
| `table:prerequisites-inventor` | prerequisites-inventor.json | ORC | 2 | no | prerequisites/* |
| `table:prerequisites-magus` | prerequisites-magus.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-monk` | prerequisites-monk.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-player-core` | prerequisites-player-core.json | ORC | 4 | no | prerequisites/* |
| `table:prerequisites-player-core-2` | prerequisites-player-core-2.json | ORC | 4 | no | prerequisites/* |
| `table:prerequisites-rage-of-elements` | prerequisites-rage-of-elements.json | OGL | 2 | no | prerequisites/* |
| `table:prerequisites-ranger` | prerequisites-ranger.json | ORC | 2 | no | prerequisites/* |
| `table:prerequisites-rogue` | prerequisites-rogue.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-rogue-high-seas` | prerequisites-rogue-high-seas.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-runesmith` | prerequisites-runesmith.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-swashbuckler` | prerequisites-swashbuckler.json | ORC | 1 | no | prerequisites/* |
| `table:prerequisites-thaumaturge` | prerequisites-thaumaturge.json | ORC | 3 | no | prerequisites/* |
| `table:prerequisites-wizard` | prerequisites-wizard.json | ORC | 3 | no | prerequisites/* |
| `table:focus-spells-orc` | focus-spells-orc.json | ORC | 133 `focusLines` (+15 `sources`) | no (pool) | focus.js |
| `table:focus-spells-ogl` | focus-spells-ogl.json | OGL | 14 `focusLines` | no (pool) | focus.js |
| `table:formulas-alchemist` | formulas-alchemist.json | ORC | 11 | no | formulas.js |
| `table:formulas-gunslinger` | formulas-gunslinger.json | ORC | 1 | no | formulas.js |
| `table:formulas-runesmith` | formulas-runesmith.json | ORC | 2 | no | formulas.js |
| `table:formulas-witch` | formulas-witch.json | ORC | 1 | no | formulas.js |
| `table:take-levels-alchemist` | take-levels-alchemist.json | ORC | 1 | no | pick.js |
| `table:take-levels-commander` | take-levels-commander.json | ORC | 1 | no | pick.js |
| `table:take-levels-kineticist` | take-levels-kineticist.json | OGL | 1 | no | pick.js |
| `table:take-levels-thaumaturge` | take-levels-thaumaturge.json | ORC | 1 | no | pick.js |
| `table:take-levels-witch` | take-levels-witch.json | ORC | 1 | no | pick.js |
| `table:critical-specializations` | critical-specializations.json | ORC | 16 | no | strikes.js |
| `table:critical-specializations-guns-and-gears` | critical-specializations-guns-and-gears.json | ORC | 1 | no | strikes.js |
| `table:deities` | deities.json | ORC | 20 | one row (Shelyn) | deities.js |
| `table:runesmith-runes` | runes-runesmith.json | ORC | 44 | no (pool) | runesmith.js |
| `table:key-attributes-eldritch-trickster` | key-attributes-eldritch-trickster.json | OGL | 11 | no | boostGroups.js |
| `table:thralls-necromancer` | thralls-necromancer.json | ORC | 2 sources, 4 enhancements, 1 note | no | thralls.js |

### 1.2 Feat slots (29 tables, 37 rows)

A row is `{ from, trait, also?, not?, only?, since?, maxLevel, label?, daily? }` (`engine/build/sources/granted.js` header). Whoever has `from` gets a `FeatPicker` slot for a **class** feat with `trait` (and `also`, without `not`, one of `only`), at most `maxLevel` (`half` = half the character level rounded down; `{below: n}` = level − n). A non-daily slot is added at the level `from` is gained (`granted:<home>:feat`); a `daily` slot is added at **the character's own level only**, every level ≥ `since`, ordered by a global index across all classes (`daily:<slug>`, `slot.daily = i+1`). A row with `category` + `levels` gives no slot: it *limits* the class's own slot of that category at those levels (`engine/build/sources/feats.js` `limit()`, `skillsOf`). There are **6 daily rows in all**, and their `daily` index is global, in table-name order: exemplar `cutting-without-blade` = 1, fighter `combat-flexibility` = 2, `improved-flexibility` = 3, `ultimate-flexibility` = 4, summoner `flexible-transmogrification` = 5, wizard `experimental-spellshaping` = 6 — so the "a later daily pick cannot meet an earlier daily one's prerequisite" rule (`check.js` `tooLate`) orders a fighter's daily picks before a wizard's.

| Table row / trigger | Code path opened | UI surface reached | Source |
| --- | --- | --- | --- |
| alchemist · `feat:advanced-concoction` L6 (Archetype: "gain one alchemist feat; alchemist level = half") · trait alchemist · maxLevel half | `granted:<home>:feat`, kind `feat`, category `class` | `FeatPicker` (alchemist class feats ≤ half level) | granted.js; alchemist row 1 |
| animist · `feat:animists-power` L6 · trait animist · **not** `wandering` · half | slot; wandering feats greyed ("Wandering feat") | `FeatPicker` | granted.js; animist row 1 |
| barbarian · `feat:advanced-fury` L6 · trait barbarian · half | slot | `FeatPicker` | granted.js; barbarian row 1 |
| bard · `feat:advanced-muses-whispers` L6 · trait bard · half | slot | `FeatPicker` | granted.js; bard row 1 |
| champion · `feat:advanced-devotion` L6 · trait champion · half | slot | `FeatPicker` | granted.js; champion row 1 |
| cleric · `feat:advanced-dogma` L6 · trait cleric · half | slot | `FeatPicker` | granted.js; cleric row 1 |
| commander · `feat:advanced-field-training` L6 · trait commander · half | slot | `FeatPicker` | granted.js; commander row 1 |
| druid · `feat:advanced-wilding` L6 · trait druid · half | slot | `FeatPicker` | granted.js; druid row 1 |
| exemplar 1 · `feat:advanced-glory` L6 · trait exemplar · half | slot | `FeatPicker` | granted.js; exemplar row 1 |
| exemplar 2 · `feat:cutting-without-blade` L20 · trait **ikon** · **daily** · maxLevel 16 | `daily:cutting-without-blade`, one at each level ≥ 1 at the character's own level | `FeatPicker` "Daily feat" | granted.js; exemplar row 2 |
| fighter 1 · `feat:advanced-maneuver` L6 · trait fighter · half (repeatable feat: each copy one slot) | slot per copy | `FeatPicker` | granted.js; fighter row 1 |
| fighter 2 · `classFeature:combat-flexibility` (fighter class item L9) · trait fighter · **daily** · maxLevel 8 | `daily:combat-flexibility` | `FeatPicker` "Daily feat" | granted.js; fighter row 2 |
| fighter 3 · `classFeature:improved-flexibility` (fighter L15) · **daily** · maxLevel 14 | `daily:improved-flexibility` | `FeatPicker` | granted.js; fighter row 3 |
| fighter 4 · `feat:ultimate-flexibility` L20 · fighter · **daily** · maxLevel 18 | `daily:ultimate-flexibility` | `FeatPicker` | granted.js; fighter row 4 |
| guardian · `feat:advanced-defender` L6 · trait guardian · half | slot | `FeatPicker` | granted.js; guardian row 1 |
| gunslinger · `feat:advanced-shooting` L6 · trait gunslinger · half | slot | `FeatPicker` | granted.js; gunslinger row 1 |
| inventor · `feat:advanced-breakthrough` L6 · trait inventor · half | slot | `FeatPicker` | granted.js; inventor row 1 |
| investigator 1 · `classFeature:skillful-lessons` (investigator L3) · **category skill**, levels 3/5/7/9/11/13/15/17/19, attributes int/wis/cha, `allow: [feat:additional-lore]` | `limit()` applies to the class's own skill slot; `ofSkills()` judges each skill feat | `FeatPicker` label "Skillful Lessons feat", wrong-skill rows greyed "Not a feat for the … skill" | feats.js `limit`; granted.js header; investigator row 1 |
| investigator 2 · `feat:advanced-deduction` L6 · investigator · half | slot | `FeatPicker` | granted.js; investigator row 2 |
| kineticist · `feat:advanced-element-control` L6 (OGL) · trait kineticist · half | slot | `FeatPicker` | granted.js; kineticist row 1 |
| magus · `feat:advanced-martial-magic` L6 · trait magus · half | slot | `FeatPicker` | granted.js; magus row 1 |
| monk · `feat:advanced-kata` L6 · trait monk · half | slot | `FeatPicker` | granted.js; monk row 1 |
| necromancer · `feat:advanced-death-dealing` L6 · trait necromancer · half | slot | `FeatPicker` | granted.js; necromancer row 1 |
| psychic · `feat:advanced-thoughtform` L6 · trait psychic · half | slot | `FeatPicker` | granted.js; psychic row 1 |
| ranger · `feat:advanced-hunters-trick` L6 · trait ranger · half | slot | `FeatPicker` | granted.js; ranger row 1 |
| rogue · `feat:advanced-trickery` L6 · trait rogue · half | slot | `FeatPicker` | granted.js; rogue row 1 |
| runesmith · `feat:advanced-rune-magic` L6 · trait runesmith · half | slot | `FeatPicker` | granted.js; runesmith row 1 |
| sorcerer · `feat:advanced-blood-potency` L6 · trait sorcerer · half | slot | `FeatPicker` | granted.js; sorcerer row 1 |
| summoner · `feat:advanced-synergy` L6 · trait summoner · **not** `tandem` · half | slot | `FeatPicker` | granted.js; summoner row 1 |
| summoner · `feat:flexible-transmogrification` L12 · summoner · **also** `evolution` · **daily** · maxLevel 6 | `daily:flexible-transmogrification` | `FeatPicker` "Daily evolution feat" | granted.js; summoner row 2 |
| summoner-ogl · `feat:signature-synergy` L14 (Secrets of Magic) · trait summoner · **also** evolution · `only` [airborne-form L12, burrowing-form L10, ever-vigilant-senses L16, hulking-size L8] · maxLevel `{below: 4}` | slot; only those four feats may fit | `FeatPicker` (3 fit at 14–17, 4 from 18) | granted.js; summoner-ogl row 1 |
| swashbuckler 1 · `classFeature:stylish-tricks` (swashbuckler L3) · **category skill**, levels 3/7/15, skills acrobatics always + performance/intimidation/deception/athletics/thievery/diplomacy each *with* its style feature | `skillsOf()` reads the row's `with` entries; `ofSkills()` judges | `FeatPicker` label "Stylish Tricks feat" | feats.js `skillsOf`; swashbuckler row 1 |
| swashbuckler 2 · `feat:advanced-flair` L6 · swashbuckler · half | slot | `FeatPicker` | granted.js; swashbuckler row 2 |
| thaumaturge · `feat:advanced-thaumaturgy` L6 · thaumaturge · half | slot | `FeatPicker` | granted.js; thaumaturge row 1 |
| witch · `feat:advanced-witchcraft` L6 · witch · half | slot | `FeatPicker` | granted.js; witch row 1 |
| wizard 1 · `classFeature:experimental-spellshaping` (wizard Arcane Thesis option, level 1) · wizard · **also** `spellshape` · **daily** · `since` 4 · half | `daily:experimental-spellshaping`, from level 4 | `FeatPicker` "Daily spellshape feat" (only spellshape feats) | granted.js; wizard row 1 |
| wizard 2 · `feat:advanced-arcana` L6 · wizard · half | slot | `FeatPicker` | granted.js; wizard row 2 |

All 37 `from` targets exist in the bundle; 28 classes are covered (Summoner twice, ORC and OGL) and **Oracle is the only class without a `feat-slots` table** — its multiclass "Advanced Mysteries" grants an oracle feat but no row exists (see §5).

### 1.3 Spellcasting (14 tables)

`engine/casting/casters.js` `castersOf()` finds a caster through every table with `casting` set and `class` present; `wantedAt(caster, level)` decides whether a level opens a `spells:<key>:<level>` slot (`engine/build/sources/spells.js`), rendered by `ChoicePanel → SpellLearn` (a `pick` inside the source uses `SpellPicker`). The per-level counts below were produced by calling the shipped `wantedAt()` on each table's own caster object.

| Table | Caster | Rows that open a step | What each row adds |
| --- | --- | --- | --- |
| `table:spellcasting-bard` | bard, spontaneous, cha/occult | **19 of 20** (L1–L19; **L20 adds nothing**) | L1: 5 cantrips + 2 repertoire spells; then 1 or 2 a level (`rows[].repertoire`) |
| `table:spellcasting-magus` | magus, prepared + spellbook (`start` 8 cantrips/5 spells, `perLevel` 2) | **20 of 20** | L1 the starting spellbook; 2 a level after |
| `table:spellcasting-necromancer` | necromancer, prepared + spellbook (8/4, `perLevel` 2) | **20 of 20** | L1 starting book; 2 a level |
| `table:spellcasting-witch` | witch, prepared + spellbook (10/5, `perLevel` 2) | **20 of 20** | L1 starting book; 2 a level |
| `table:spellcasting-wizard` | wizard, prepared + spellbook (10/5, `perLevel` 2) | **20 of 20** + 2 pick steps | L1 starting book; 2 a level; `picks` (Staff Nexus, Spell Mastery) at their features' levels |
| `table:spellcasting-oracle` | oracle, spontaneous, cha/divine, `gifts.extra` | **19 of 20** (**L20 nothing**) | L1 5 cantrips + 3 repertoire; 1 or 3 a level |
| `table:spellcasting-psychic` | psychic, spontaneous, `abilityFrom: key`, `gifts.extra` | **19 of 20** (**L20 nothing**) | L1 3 cantrips + 1; 1 or 2 a level; psi cantrips are *not* steps |
| `table:spellcasting-sorcerer` | sorcerer, spontaneous, `gifts.maxRank 9` | **19 of 20** (**L20 nothing**) | L1 4 cantrips + 2 repertoire; 1 or 2 a level |
| `table:spellcasting-summoner` | summoner, spontaneous, `traditionFrom: eidolon` | **18 of 20** (**L19 and L20 nothing**) | L1 5 cantrips + 1; 1 a level |
| `table:spellcasting-cleric` | cleric, prepared **without** a book (`fromList`) | **0 of 20** | nothing to learn: the whole list is prepared in the Spells tab |
| `table:spellcasting-druid` | druid, prepared `fromList` | **0 of 20** | same |
| `table:spellcasting-animist` | animist, prepared `fromList` | **0 of 20** | same |
| `table:spellcasting-animist-apparition` | animist's second source, `apparitions: table:apparitions` | **0 of 20** | the repertoire *is* the attuned apparitions' spells |
| `table:spellcasting-archetype` | 12 archetype casters | **per dedication and per feat** | see below |

**The archetype table's 3 rows** (`benefit` basic/expert/master) each give a proficiency `rank`, the level each slot rank arrives at (`slots`) and a `signatureAt` level; `archetypeCasters()` builds one caster per dedication from the 12 `archetypes` rows, so a Wizard Dedication (level 2) opens a cantrip step, Basic Spellcasting its rank-1 slot, Expert the slots of ranks 4–6 (at levels 12/14/16) and Master those of ranks 7–8 (18/20), with signature spells from `signatureAt`. Every non-`rows` key of the 14 tables is a trigger of its own; the ones the sweep must hit:

| Table · key | Trigger entry | Code path | Surface |
| --- | --- | --- | --- |
| bard · `muses` (6) | the muse class feature the character picked | `castersOf` → `gifts` | SpellsTab granted spell; repertoire count |
| bard · `granted`, `more`, `repertoireFeat`, `signature` | `feat:faceless-trickster`, `feat:cantrip-expansion`, `feat:perfect-encore`, `feat:deep-lore`, `classFeature:signature-spells` + `feat:ultimate-polymath` | `extrasOf`, `repertoireAt` | SpellsTab (granted spells, +cantrips, +1 rank-10 slot, +1 repertoire per rank); signature picker |
| cleric · `deity` | the character's deity (`table:deities`) | `deitySpells()` | the deity's 3 spells open in SpellsTab (`also`) |
| cleric · `font` | `classFeature:divine-font` (+ `feat:versatile-font`) | `fontOf()` | font slots at the top rank in SpellsTab/SlotTableDialog (4/5/6 by level 1/5/15) |
| cleric · `extra`; animist · `extra` | `feat:maker-of-miracles`, `feat:true-channel-spell` | `perDay` `extra` | +1 rank-10 slot |
| sorcerer · `bloodline` | the bloodline feature picked | `bloodlineOf()` | tradition + granted spells, SpellsTab |
| sorcerer · `extras` (7 entries) | `feat:divine-evolution`, `primal-evolution`, `greater-physical-evolution`, `greater-vital-evolution`, `arcane-evolution`, `occult-evolution`, `bloodline-perfection` | `extrasOf`/`perDay` | restricted slot, daily cast, unknown-spell picker, +1 slot of a rank |
| oracle · `access` | `classFeature:divine-access` | `grantedOnTop` | 3 deity spells open off-list |
| psychic · `psiCantrips.minds` (6) + `feats` | each conscious mind, `feat:psi-development` | `psiCantripsOf` | SpellsTab psi cantrips (unique at 1/6/10) |
| magus/necromancer/witch · `taught` (+`taughtNote`) | studious spells, the 4 magus studies, `feat:expanded-necromancy`, `feat:conjurer-of-corpses`, `feat:unholy-resurrection`, each witch patron, the witch archetype's lessons | `taughtSpells()` | taught spells in the spellbook, note beside an already-known one |
| wizard · `school` | the arcane school tagged `wizard-arcane-school` (19 schools) | `schoolCurriculum()` | curriculum spells in the Spells tab, +1 restricted slot a rank |
| wizard · `picks` | `classFeature:staff-nexus`, `feat:spell-mastery` | `extrasOf()` `picks` | `Spells:` spell steps ("Makeshift staff", "Spell Mastery") + slots |
| animist-apparition · `added` | `feat:embodiment-of-the-balance`, `walk-the-wilds`, `wind-seeker`, `monstrous-inclinations`, `classFeature:supreme-incarnation` | `apparitionRepertoire()` | SpellsTab apparition repertoire |
| summoner · `traditionFrom: eidolon`; witch · `patron`; stat key `class:animist-apparition` | eidolon choice / patron / second source | `eidolonTradition`, `patronTradition` | tradition on the Spells tab and the sheet |
| all · `refocusAll` (6 tables) | 6 focus feats | `engine/actions/focus.js` | Focus pool "refocus refills all" |

### 1.4 Apparitions (`table:apparitions`)

`engine/build/sources/attunement.js` reads `rows` (how many apparitions are attuned), `apparitions` (the 14 options) and `bondRanks` (the bonded apparition's skill ranks: trained, expert at 8, master at 16 — `engine/rules/elements/apparition.js`).

| Table row / trigger | Code path opened | UI surface reached | Source |
| --- | --- | --- | --- |
| row 1 · `class:animist` → `attuned: 2` | `daily:apparition-1..2` (kind `pick`, category classFeature) + `daily:apparition-primary` when 2 are attuned | `FeatPicker` "Apparition 1/2", then `FeatPicker` "Primary apparition" | attunement.js |
| row 2 · `classFeature:third-apparition` (animist L7) → `attuned: 3` | a third `daily:apparition-3` | `FeatPicker` | attunement.js |
| row 3 · `classFeature:fourth-apparition` (animist L15) → `attuned: 4` | a fourth slot | `FeatPicker` | attunement.js |
| 14 `apparitions[]` entries (`from` = the apparition class feature) | `apparition.js` raises the two apparition skills; the day's **primary** one adds its vessel spell as a focus fact | `SpellsTab` (vessel spell under animist focus), sheet skills | apparition.js; `casters.js apparitionRepertoire` |
| `bondRanks` (1/8/16 → trained/expert/master) | the Animist Dedication's bonded apparition ranks | sheet skills; no vessel spell | apparition.js |
| the same table read by `spellcasting-animist-apparition.apparitions` | each attuned apparition gives one spell a rank + one cantrip | `SpellsTab` animist apparition repertoire | `casters.js apparitionRepertoire` |

### 1.5 Tactics (`table:tactics-commander`)

`engine/build/sources/tactics.js` sums `prepared` over the entries the character has and adds that many `daily:tactic-N` slots (kind `pick`, category `action`, options = the tactic actions in the folio), at the character's own level only.

| Table row / trigger | Code path opened | UI surface reached | Source |
| --- | --- | --- | --- |
| `class:commander` · prepared 3 (folio 5) | 3 daily pick slots | `FeatPicker` "Prepared tactic" ×3 | tactics.js row 1 |
| `classFeature:expert-tactician` · +1 | 4th slot | `FeatPicker` | row 2 |
| `classFeature:master-tactician` · +1 | 5th | `FeatPicker` | row 3 |
| `classFeature:legendary-tactician` · +1 | 6th | `FeatPicker` | row 4 |
| `feat:efficient-preparation` · +1 | one more | `FeatPicker` | row 5 |
| `feat:commander-dedication` · prepared 1 (folio 2) | 1 slot for a multiclass commander | `FeatPicker` | row 7 |
| `feat:tactical-excellence` · prepared 1 | one more (repeatable per `take-levels-commander`) | `FeatPicker` | row 8 |
| `feat:tactical-expansion` · folio 2 only | the table row adds **no slot** (`folio` is never read); the feat's own Foundry rules add two `ChoiceSet`+`GrantItem` grants | `FeatPicker` ×2 (the two granted tactics) — from the feat, not the table | row 6 (table field dead) |

### 1.6 Light mortar (`table:light-mortar`)

`engine/build/sources/lightMortar.js` adds a `choice` slot per step (`initialModification` at the innovation's level for an inventor, `breakthroughModification` with `classFeature:breakthrough-innovation` L7, `revolutionaryModification` L15, `manifoldModification` with `feat:manifold-modifications` L8); the options are the rows of `grade ≤ step`, an already-taken one marked "Already chosen". `engine/gear/lightMortar.js` turns the answers into the weapon's traits, damage die steps and the siege object's statistics from the `weapon` block.

| Table row / trigger | Code path opened | UI surface reached | Source |
| --- | --- | --- | --- |
| contained-shrapnel (grade 1) | offered at Initial + Manifold | `SubChoice` "Light mortar: initial modification"; trait on the strike | lightMortar.js |
| enhanced-shrapnel (1) | same | `SubChoice`; versatile P/S on the strike | same |
| spring-loaded (1) | same | `SubChoice`; text only | same |
| blanching-chamber (2) | Breakthrough (7) and Revolutionary (15) | `SubChoice`; text only | same |
| earthbreaker (2) | same | `SubChoice`; text only | same |
| narrow-blast (2) | same | `SubChoice`; text only | same |
| enhanced-damage (3, `faces: 1`) | Revolutionary only | `SubChoice`; damage die +1 step | same; `stepDie` |
| impossible-alloy (3) | Revolutionary | `SubChoice`; text only | same |
| precise-blast (3) | Revolutionary | `SubChoice`; text only | same |
| `weapon` block (level, bulk, traits, range 120, burst 10, 2d6, `damageLevels`, `hardness`/`saves`/`hp` by level) | `lightMortarOf()` | WeaponsTab strike (`strike:light-mortar`) + siege object stats | gear/lightMortar.js |

### 1.7 Runic repertoire (`table:runic-repertoire`) — a step table #812 filed as data

`engine/build/sources/runes.js` adds a `runes` slot (kind `runes` → `ChoicePanel → RuneLearn`) for every row, filtered by `maxLevel`, with "already learned" and "above level" bars from `engine/build/kinds/runes.js`.

| Table row / trigger | Code path opened | UI surface reached | Source |
| --- | --- | --- | --- |
| `class:runesmith` · `learns` 4/2/2/2/2 at levels 1/5/9/13/17, `etched` 2/3/4/5/6 | 5 class slots `runes:class:<level>` | `RuneLearn`; `ActionsTab` "up to N etched"; breakdown "Maximum etched runes" | runes.js; `runesmith.js repertoireAt` |
| `feat:runesmith-dedication` · 2, maxLevel 1, `etched` 1/2/3 at 1/9/17 | 1 slot under the feat | `RuneLearn` | runes.js |
| `feat:expanded-repertoire` · 2, maxLevel 5 | 1 slot | `RuneLearn` | runes.js |
| `feat:greater-expanded-repertoire` · 2, maxLevel 9 | 1 slot | `RuneLearn` | runes.js |
| `feat:expanded-glossary` · 2, maxLevel 9 | 1 slot | `RuneLearn` | runes.js |
| `feat:living-lexicon` · 1 | 1 slot | `RuneLearn` | runes.js |
| `feat:runic-tattoo` · 1, `known: true` | 1 slot picking among the runes already learned | `RuneLearn` "Choose one of the runes in your repertoire" | runes.js, kinds/runes.js |

## 2. The data/pick tables (39 tables that open no slot of their own — the 4 casting tables with no level step are in §1.3 — plus one deity row that does)

None of these adds a plan slot except `table:deities` row 17 (Shelyn, two divine skills). They matter to the sweep because they decide whether a picker row is *selectable* and whether a number appears on the sheet. **All 54 prerequisite rows and all 17 critical-specialization rows fire**: no dead row in either family.

### 2.1 `prerequisites-*` (22 tables, 54 rows + 1 stand-in)

`engine/prerequisites/parse.js` `read()` looks a published prerequisite's **whole text** up in `book.prerequisites` (lower-cased, `’`→`'`, spaces collapsed — `plain()` in `names.js`) before parsing it; so a row only fires when some entry carries exactly that text. The table below is the exhaustive mapping (text → the entries that carry it; all non-empty). Surface for every row: `FeatPicker` row status `unmet`/`unchecked` with the "why" in the detail pane and one-click repairs (`engine/prerequisites/repairs.js`), plus the `AttentionList` flag and the sheet's prerequisite lines.

| Row (published text) | Fires on | Predicate reads |
| --- | --- | --- |
| animist · "liturgist practice, at least one animist stance" | `feat:cycle-of-souls` | `feature:liturgist` + one of 4 stances |
| animist · "Embodiment of Balance or Cleric" | `feat:echoing-channel` | feat or class |
| bard · "courageous anthem" | `feat:discordant-voice` | composition or feat |
| champion · "champion's reaction" | `feat:shield-of-reckoning`, `feat:swift-retribution` | class or feat |
| champion · "champion's reaction that grants an ally resistance…" | `feat:blessed-counterstrike` | cause-tagged features |
| champion · "champion's reaction that grants extra damage…" | `feat:gruesome-strike`, `feat:instrument-of-slaughter` | cause-tagged features |
| champion · "blessed counterstrike feat or retributive strike reaction, …" | `feat:instrument-of-zeal` | feat + cause |
| champion · "lay on hands" | `feat:heal-mount`, `mercy`, `oath-of-the-avenger`, `rejuvenating-touch` | `focus-spell:lay-on-hands` |
| champion · "shields of the spirit" | `feat:security` | `focus-spell:shields-of-the-spirit` |
| champion · "touch of the void" | `feat:cruelty` | `focus-spell:touch-of-the-void` |
| commander · "can prepare at least three tactics" | `feat:deceptive-tactics`, `feat:officers-medical-training` | `gte prepared-tactics 3` (from §1.5) |
| commander · stand-in (not a text row) | `feat:deceptive-tactics` held | Warfare Lore counts as Deception for feats mentioning "Create a Diversion"/"Feint" (`check.js withStandIns`) |
| deity · "deity with a simple or unarmed attack favored weapon" | `feat:deadly-simplicity` | `deity:favored-category:*` |
| deity · "trained with your deity's favored weapon" | `feat:deadly-simplicity` | `deity-favored-weapon:rank ≥ 1` |
| deity · "expert in your deity's favoured weapon" | `feat:replenishment-of-war` | rank ≥ 2 |
| deity · "deity that allows clerics to have both fonts" | `feat:versatile-font` | both font options |
| deity · "one or more domain spells" | `feat:domain-focus` | 4 domain feats |
| deity · "divine font" | `feat:martyr` | `divine-font:heal` / `divine-font:harm` |
| deity · "must worship a deity that lists "holy" or "unholy"…" | `feat:sanctify-water` | sanctification options |
| deity · "worshipper of torag or angradd" | `feat:forge-blessed-shot` | `deity:torag`, `deity:angradd` |
| deity · "follower of a specific religion" | `feat:exhort-the-faithful`, `feat:pilgrims-token` | `deity:any` |
| deity · "follower of a specific religion or philosophy" | `feat:evangelize` | `deity:any` |
| druid · "tempest surge order spell" | `feat:storm-retribution` | `focus-spell:tempest-surge` |
| exemplar · "no Vow of Mortal Defiance" | `feat:sanctified-soul` | `not feat:vow-of-mortal-defiance` |
| exemplar · "Mirrored Aegis" | `feat:shield-of-stone` | `feature:mirrored-aegis` |
| gunslinger · "initial deed that allows you to Interact to draw a weapon" | `feat:hair-trigger` | class or feat |
| impossible-magic · "master in the skill associated with your eidolon's tradition" | `feat:expert-summoner-spellcasting` | `eidolon:tradition:*` × skill rank 3 |
| impossible-magic · "legendary …" | `feat:master-summoner-spellcasting` | rank 4 |
| impossible-magic · "your eidolon is a phantom" | `feat:phase-out` | 2 phantom eidolons |
| inventor · "construct companion" | `feat:advanced-construct-companion`, `feat:no-no-i-created-you` | innovation or feat |
| inventor · "initial modification" | `feat:manifold-modifications` | class or feat |
| magus · "dimensional assault focus spell" | `feat:dimensional-disappearance` | `focus-spell:dimensional-assault` |
| monk · "inner upheaval" | `feat:elemental-fist` | `chosen:feat:qi-spells:inner upheaval` |
| player-core-2 · "initial revelation spell" | `feat:advanced-revelation`, `feat:greater-revelation` | feature or feat |
| player-core-2 · "bloodline spell" | `feat:advanced-bloodline`, `bloodline-focus`, `greater-bloodline` | feature or feat |
| player-core-2 · "master in Arcana, Nature, Occultism, or Religion…" | `feat:expert-sorcerer-spellcasting` | bloodline tradition × rank |
| player-core-2 · "legendary …" | `feat:master-sorcerer-spellcasting` | rank 4 |
| player-core · "master in the skill associated with your patron's tradition" | `feat:expert-witch-spellcasting` | 16 patrons × 4 skills |
| player-core · "legendary …" | `feat:master-witch-spellcasting` | rank 4 |
| player-core · "divine or occult patron" | `feat:spirit-familiar-witch` | 9 patrons |
| player-core · "arcane or primal patron" | `feat:stitched-familiar` | 7 patrons |
| rage-of-elements · "exactly one kinetic element" | `feat:counter-element`, `elemental-apotheosis`, `elemental-overlap`, `elemental-transformation` | `kinetic-elements = 1` |
| rage-of-elements · "two or more kinetic elements" | `feat:two-element-infusion` | `kinetic-elements ≥ 2` |
| ranger · "warden spells" | `feat:natural-conduit`, `feat:wardens-focus` | 3 features |
| ranger · "animal feature warden spell" | `feat:animal-strength` | `chosen:feat:advanced-warden:animal feature` |
| rogue-high-seas · "trained in sawtooth sabers" | `feat:sawtooth-grapple` | `weapon:base:sawtooth-saber:rank` |
| rogue · "sneak attack 2d6" | `feat:analyze-weakness` | `sneak-attack-dice ≥ 2` |
| runesmith · "one or more Diacritic runes" | `feat:diacritic-fluency` | `rune:diacritic` (from §1.7) |
| swashbuckler · "precise strike 6d6" | `feat:lethal-finisher` | class + level 17 |
| thaumaturge · "mortal weakness" | `feat:share-weakness` | class |
| thaumaturge · "mortal weakness or personal antithesis" | `feat:sympathetic-vulnerabilities`, `feat:twin-weakness` | class |
| thaumaturge · "an implement that grants a reaction" | `feat:esoteric-reflexes` | 3 actions + a feature |
| wizard · "arcane school" | `feat:advanced-school-spell` | 19 schools |
| wizard · "curriculum spells" | `feat:linked-focus` | school, not Unified Magical Theory |
| wizard · "focus pool" | `feat:conjurers-countermeasure`, `dissolutions-clarity`, `energized-font`, `force-fang`, `hasted-assault`, `runic-impression` (+1) | `focus-pool ≥ 1` |

### 2.2 `focus-spells-*` (2 tables, 147 `focusLines`)

`engine/casting/focus.js` `tables(book)` = every `table` entry with `focusLines` — **both** tables, ORC and OGL — and `rowsOf()` filters them by `from` (the line) and `key` (the character's own bloodline/mystery/school/study/order/fascination entry, or the domain). The `sources` array (15: animist, bard, blessed-one, champion, cleric, druid, magus, monk, necromancer, oracle, ranger, sorcerer, summoner, witch, wizard) lives **only in the ORC table** and `focusSource()` reads it across both tables. A row is read for its `initial`/`advanced`/`greater` spell by a `FocusSpell` rule element with the same `from` + `step` (`rules/elements/focusSpell.js`), and for its `tradition` by `traditionOf()` when the source uses `traditionFrom`.

| `from` (line) | Rows ORC + OGL | Triggered by (`FocusSpell` rule on …) | Steps used |
| --- | --- | --- | --- |
| `sorcerer-bloodline` | 11 + 7 = 18 | `classFeature:bloodline-spells`, `feat:basic-bloodline-spell` (initial); `feat:advanced-bloodline`; `feat:greater-bloodline` | initial + advanced + greater, and the sorcerer source's `tradition` |
| `oracle-mystery` | 11 + 0 | `classFeature:revelation-spells`, `feat:first-revelation`; `feat:advanced-revelation`; `feat:greater-revelation` | initial + advanced + greater |
| `wizard-arcane-school` | 19 + 0 | `classFeature:arcane-school`, `feat:arcane-school-spell`; `feat:advanced-school-spell` | initial + advanced |
| `magus-hybrid-study` | 10 + 0 | `classFeature:conflux-spells` | initial |
| `druid-order` | 6 + 3 = 9 | `classFeature:druidic-order`, `feat:order-spell` | initial |
| `necromancer-grim-fascination` | 4 + 0 | `classFeature:grave-spells` | initial |
| `summoner-eidolon` | 11 + 3 = 14 | **no `FocusSpell` rule**: read only for the summoner source's `tradition` (`traditionFrom: summoner-eidolon`) | — |
| `domain` | 61 + 1 = 62 | `feat:domain-initiate`, `feat:expanded-domain-initiate`, `feat:deitys-domain`, `feat:domain-acumen` (initial); `feat:advanced-domain`, `feat:advanced-deitys-domain`, `feat:domain-fluency` (advanced) | initial + advanced |

- **Reachability.** Every non-domain `key` is an entry in the bundle (0 missing). Domain rows are reachable only if the 20 `table:deities` rows offer the domain: 55 distinct domains are offered and all have a row, but **6 ORC rows are unreachable** — `cold`, `dust`, `lightning`, `naga`, `dragon`, `wood` (no hand-authored deity lists them). OGL `domain|sun` is not a duplicate: it carries `sun`'s *advanced* spell (`spell:vital-luminance`) while ORC has only the initial (`spell:dazzling-flash`).
- **No row opens a step**; each reaches `SpellsTab` (focus source group, spell and rank), the focus pool, and the source's tradition/attribute/proficiency on the sheet.

### 2.3 `formulas-*` (4 tables, 15 rows)

`engine/numbers/formulas.js` `formulasOf()` sums `count` + `perLevel × levels since` + the `attribute` modifier + `at.filter(level ≤)`. Surface: `SheetVitals` supplies line "Formulas from class and feats"; **no step**.

| Row | Effect |
| --- | --- |
| alchemist · `feat:alchemical-crafting` count 4 | +4 |
| alchemist · `classFeature:formula-book` count 2, perLevel 2 | 2 + 2 a level |
| alchemist · `bomber`/`chirurgeon`/`mutagenist`/`toxicologist` count 2 | +2 each (research field, a `ChoiceSet` grant) |
| alchemist · `feat:alchemist-dedication` 4; `feat:craft-philosophers-stone` 1 | +4 / +1 |
| alchemist · `feat:improbable-elixirs` attribute int | +Int |
| alchemist · `classFeature:alchemical-sciences-methodology` 2, perLevel 1; `feat:alchemical-discoveries` perLevel 1 | investigator |
| gunslinger · `feat:munitions-crafter` 5 | +5 |
| runesmith · `classFeature:runic-crafter` `at` 18 levels and `at` 9 levels | +1 per listed level (two rows) |
| witch · `feat:cauldron` 4, `at` [4…20] | +4 +1 a level |

### 2.4 `take-levels-*` (5 rows)

`book.takeLevels` → `engine/build/kinds/pick.js` `judge()`: the nth copy of the feat is barred with `{code: take-level, text: "Level N"}` until that level. Surface: the `FeatPicker` row bar; the feats are `feat:voluminous-vials` [6,12,18], `feat:tactical-excellence` [4,8], `feat:improved-elemental-blast` [8,14,18] (OGL), `feat:elaborate-talisman-esoterica` [8,14], `feat:major-lesson` [10,14,18]. **No step.**

### 2.5 `critical-specializations*` (2 tables, 17 rows)

`book.criticalSpecializations` → `engine/numbers/stats/strikes.js` `critical()`: a Strike gets the line when an `etched.armament.critical` or a `critical` fact applies, and a "when … applies" line when the fact is undecided. The bundle has exactly 17 weapon groups and the tables have one row per group, covering them all — `axe, bomb, bow, brawling, club, crossbow, dart, firearm` (Guns & Gears table), `flail, hammer, knife, pick, polearm, shield, sling, spear, sword`. Surface: the Strike's damage line on the sheet/`WeaponsTab`. **No step**, no dead row, no missing group.

### 2.6 `deities` (20 rows)

Each row becomes an entry of category `deity` (`engine/deities.js` `deityEntries`), which the cleric's and champion's `classFeature:deity-cleric`/`deity-champion` grant slot picks (`FeatPicker`, filter `item:category:deity`), and which `rules/elements/deity.js` turns into: `system.details.deities.domains`/`alternateDomains` (the pool of every domain `ChoiceSet`), favored weapons (`deity-favored-weapon` proficiency), the divine skill (cleric/champion only), the `deity:` roll options (a dozen prerequisites), and the deity's 3 spells open to a cleric (`casters.js deitySpells`).

| Row | Distinguishing data that reaches a surface |
| --- | --- |
| `deity:abadar` con/int · society · harm+heal · can holy/unholy · 4 primary + 4 alternate domains · 3 spells · crossbow | domain options, font choice, sanctification predicate |
| `deity:arazni` con/int · intimidation · harm+heal · can both · 4 + 1 · spells | alternate-domain pool 1 |
| `deity:asmodeus` **no attribute** · deception · harm only · must unholy · 4 + 3 | `attribute` is read by nothing (spread onto the sheet only) |
| `deity:calistria`, `deity:norgorber` 4 + 0 | no alternate domains: `feat:expanded-domain-initiate` has nothing beyond the primary four |
| `deity:cayden-cailean` heal only · can holy | font "heal" fixed |
| `deity:desna` 4 + 3; `deity:erastil` 4 + 1; `deity:iomedae` must holy; `deity:lamashtu` can unholy | sanctification predicates |
| `deity:gozreh`, `deity:pharasma` **no sanctification** | the "none" line; the sanctification `ChoiceSet` offers none |
| `deity:irori` favored weapon `fist` | mapped to the unarmed category (`deities.js`) |
| `deity:nethys`, `deity:rovagug`, `deity:sarenrae`, `deity:torag`, `deity:urgathoa`, `deity:zon-kuthon` | domain/font/sanctification options |
| `deity:shelyn` **two divine skills** (crafting, performance) | the one row that opens a step: a generated `ChoiceSet` flag `skill`, predicate `feature:deity-cleric` / `feature:deity-champion` → `SubChoice` |
| all 20 | seen in `DetailsForm`'s deity field (names from `editor/store/plan.js`), the sheet's deity block (`view.js`), cleric deity spells |

### 2.7 `runesmith-runes` (44 rows)

Each row becomes a `runesmithRune` entry (`engine/runesmith.js` `runeEntries`) — the pool of every `RuneLearn` step, and the list `ActionsTab` shows. 44 rows at levels 1 (16), 5 (8, all *diacritic*), 9 (12), 13 (4), 17 (4); 12 diacritic runes in all, so `feat:diacritic-fluency`'s `rune:diacritic` prerequisite (§2.1) and `feat:forge-new-word`'s forged rune both have data. **No step of its own**, every row reachable (the steps' `maxLevel` only hides a row until the step allows it).

### 2.8 `key-attributes-eldritch-trickster` (11 rows)

`engine/build/boostGroups.js` looks up `grantedKeys` for a granted entry whose parent is `classFeature:eldritch-trickster` and adds those keys to the class's key-attribute boost group. Surface: `PickerModal → BoostGroups` ("Class: <class> key attribute"). The 11 rows cover every spellcasting dedication the rogue's racket can grant (animist wis, bard cha, cleric wis, druid wis, magus int, oracle cha, psychic int+cha, sorcerer cha, summoner cha, witch int, wizard int); **all 11 dedication feats exist**. It exists so that `corrections/rogue-eldritch-trickster.json` can delete Foundry's `/system/subfeatures/keyOptions` — the two must ship together.

### 2.9 `thralls-necromancer` (2 sources, 4 enhancements, 1 note, 1 stat block)

`engine/thralls.js` `thrallsOf()`: a source is active when the character has its `from` (`class:necromancer` or `feat:necromancer-dedication`); the enhancement is the Grim Fascination's choice (`classFeature:blood|bone|flesh|spirit`); `notes` is `feat:mobile-thralls`. Surface: `SpellsTab` "Thralls · not pets" card (stat block, dice by level via `diceAt`, the create limit, notes) and the strike key. **No step, no editor control** — the plural stat block is read-only. #812 reported this table as 0 rows / nothing.

## 3. Corrections (39 files, 651 corrections)

`mergeHandAuthored()` applies each correction to a clone of its entry, in file order; `changes` are JSON-Pointer ops limited to `/name`, `/description`, `/system`, and `from` must deep-equal the pinned Foundry value or the build fails. 634 entries carry a `corrections` trailer; **0 corrections point at an entry that is not in the bundle**.

| File | Corrections | Rule keys injected (or written by a replace) | Opens a step? | Surface |
| --- | --- | --- | --- | --- |
| `ancestries-howl-tian-xia.json` | 62 | 69 InnateSpell, 15 ChoiceSet, 7 ActiveEffectLike, 6 FlatModifier, 3 Resistance, 3 InnateTradition, 2 Sense, 2 NaturalArmor, 1 GrantItem, 1 RollOption, 1 BaseSpeed, 1 AncestryBoostSwap | **yes** (15 choices, 1 grant) | `SubChoice`, granted rows, `SpellsTab` innate, sheet |
| `ancestry-new-orc.json` | 58 | 78 InnateSpell, 11 ChoiceSet, 3 Sense, 1 each Weakness/ActiveEffectLike/InnateTradition/ActorTraits | **yes** (11 choices) | `SubChoice`, innate spells |
| `ancestry-spells-and-choices-ogl.json` | 7 | 10 InnateSpell, 2 ChoiceSet | **yes** | `SubChoice` (`feat:natural-magnetism`'s swap), innate |
| `ancestry-spells-and-choices-orc.json` | 96 | 108 InnateSpell, 32 ChoiceSet, 6 GrantItem, 3 ActiveEffectLike, 3 InnateTradition, 2 MartialProficiency, 1 Sense, 1 ItemAlteration | **yes** (32 choices, 6 grants) | `SubChoice` (ancestry feat choices), granted rows, `SpellsTab` innate |
| `class-alchemist.json` | 3 | replaces rules on `feat:alchemist-dedication`, `classFeature:chirurgeon`, `feat:voluminous-vials` (ActiveEffectLike 5, GrantItem 2, CraftingAbility, SpecialResource, ItemAlteration) | **yes** (grants) | granted rows, sheet numbers |
| `class-animist.json` | 16 | 14 **Apparition** rules (one per apparition), 1 ChoiceSet, 1 GrantItem, 1 ActiveEffectLike | **yes** (the apparition choice + the grant) | apparition skills/vessel (`SpellsTab`), `SubChoice` |
| `class-barbarian.json` | 4 | replaces rules on `action:rage`, 2 instincts, `feat:barbarian-dedication` (ChoiceSet 3, GrantItem 2, AdjustModifier 11, FlatModifier 3, Resistance 2, RollOption, ActiveEffectLike 2, TempHP) | **yes** (3 choices, 2 grants) | `SubChoice`, granted rows, sheet |
| `class-bard.json` | 2 | `feat:inspirational-focus` `refocusAll`; `feat:discordant-voice` DamageDice | no | focus pool refocus; strike damage line |
| `class-champion.json` | 8 | ChoiceSet 5, GrantItem 7, InnateSpell 5, Resistance 2, FlatModifier 2, SplinterFaith 1 (sanctification, causes, `feat:splinter-faith`) | **yes** (5 choices, 7 grants) | `SubChoice` (sanctification, cause), granted reactions, innate |
| `class-cleric.json` | 3 | predicate on the warpriest's Deadly Simplicity grant; **ChoiceSet + FocusSpell** on `feat:expanded-domain-initiate`; InnateSpell on `feat:avatars-audience` | **yes** (1 choice) | `SubChoice` "Deity's Domain" → focus spell |
| `class-commander.json` | 8 | RollOption 7, ActiveEffectLike 8, FlatModifier 5, Aura 3, ChoiceSet 2, GrantItem 1, ItemAlteration 1 (banner, `feat:officers-medical-training`, `feat:deceptive-tactics`) | **yes** (2 choices, 1 grant) | roll options (prerequisites!), `SubChoice` |
| `class-druid.json` | 7 | InnateSpell 6, RollOption 2 (`feat:order-explorer`, spore/cultivation orders, `feat:grown-of-oak`) | no | innate spells, roll options |
| `class-exemplar.json` | 41 | replaces rules on 41 ikon features: RollOption 48, ItemAlteration 112, ChoiceSet 29, GrantItem 27, ActiveEffectLike 25, FlatModifier 19, CriticalSpecialization 15, Resistance 9, AdjustModifier, CraftingAbility, DamageDice | **yes** (29 choices, 27 grants) | `SubChoice` per ikon, granted rows, strike crit-spec lines |
| `class-guardian.json` | 2 | ActiveEffectLike 5, RollOption 2, GrantItem 1, AdjustModifier 1 | **yes** (1 grant) | granted row |
| `class-gunslinger.json` | 8 | ChoiceSet 7, GrantItem 11, ActiveEffectLike 22, MartialProficiency 1, one rule **removed** (`classFeature:way-of-the-drifter`) | **yes** | `SubChoice` per way, granted rows |
| `class-inventor.json` | 10 | ChoiceSet 3, FlatModifier 2, GrantItem 1, ItemAlteration 1 (`action:overdrive`, `feat:basic-modification`, `feat:manifold-modifications`, the innovation features) | **yes** | `SubChoice` (light-mortar steps depend on these), grants |
| `class-investigator.json` | 10 | FlatModifier 6, ActiveEffectLike 4, RollOption 1, DamageDice 1, ItemAlteration 1, AdjustModifier 1, GrantItem 1 | **yes** (1 grant) | granted row, sheet |
| `class-kineticist.json` | 10 | ChoiceSet 23, GrantItem 22, ActiveEffectLike 64, RollOption 14, FlatModifier 11, Resistance 6, Immunity 6, Note 9, ItemAlteration 5, Aura 5, DamageDice 2, DamageAlteration 2 (gates, impulses) | **yes** | `SubChoice` (gate junctions, 2 impulses a gate), granted rows |
| `class-magus.json` | 1 | `GrantItem action:reloading-cascade` on `classFeature:volatile-spark` | **yes** (1 grant) | granted action row |
| `class-monk.json` | 19 | Strike 16, FlatModifier 11, ActiveEffectLike 4, Resistance 3, ChoiceSet 3, GrantItem 1, DamageAlteration 1, DamageDice 1, DexterityModifierCap 1 (stances) | **yes** (3 choices, 1 grant) | stance `SubChoice`, `WeaponsTab` stance strikes |
| `class-necromancer.json` | 2 | `classFeature:reaper` two rank upgrades; `GrantItem action:command-a-thrall` on the dedication | **yes** (1 grant) | trained ranks; granted action row |
| `class-oracle.json` | 17 | ActiveEffectLike 45, **FocusSpell 4**, ChoiceSet 4 (mysteries) | **yes** (4 choices) | mystery `SubChoice`; revelation focus spells in `SpellsTab` |
| `class-psychic.json` | 2 | removes `toggleable` from two psi-cantrip rules, adds priority 19 — no new rule | no | psi cantrip amps always shown |
| `class-ranger.json` | 6 | ChoiceSet 2, FlatModifier 4, BaseSpeed 2, AdjustModifier 2, DamageAlteration 2, ActiveEffectLike 1 (`feat:favored-terrain`, `favored-prey`, hunter's edge) | **yes** (2 choices) | `SubChoice` (terrain, prey), sheet |
| `class-runesmith.json` | 5 | ChoiceSet 5, InnateSpell 4 (runic optimization, `feat:backup-runic-enhancement`, `writing-on-the-wall`, `maze-of-runes`) | **yes** (5 choices) | `SubChoice`, innate |
| `class-summoner.json` | 4 | **FocusSpell 1**, ChoiceSet 2, ActiveEffectLike 3 (`feat:reinforce-eidolon`, `link-focus`, `dual-studies`, ooze eidolon) | **yes** (2 choices) | `SubChoice` (eidolon), focus spell |
| `class-swashbuckler.json` | 10 | replaces rules on 10 features: FlatModifier 14, ActiveEffectLike 6, ItemAlteration 5, GrantItem 5, ChoiceSet 3, RollOption 3, AdjustModifier 2, Note 2, DamageDice 1, DamageAlteration 1 | **yes** (3 choices, 5 grants) | styles `SubChoice`, grants, sheet |
| `class-thaumaturge.json` | 20 | ChoiceSet 8, GrantItem 8, ActiveEffectLike 15, FlatModifier 10, Aura 3, AdjustModifier 3, RollOption 3, ItemAlteration 1, TokenLight 1 | **yes** | implement `SubChoice`, adept/paragon lists |
| `class-witch.json` | 7 | ChoiceSet 4, ActiveEffectLike 1 (patrons, lessons) | **yes** | `SubChoice` |
| `class-wizard.json` | 4 | ChoiceSet 4, GrantItem 3, ActiveEffectLike 2 (dedication's extra skill, three schools) + adds the `wizard-arcane-school` tag to `school-of-breathtaking-influence` | **yes** | dedication extra-skill `SubChoice`, school curriculum |
| `focus-spells-ogl.json` | 2 | **FocusSpell 2** (`classFeature:lesson-of-calamity`, `lesson-of-the-frozen-queen`, both `as: witch`, uuid-based) | no | `SpellsTab` witch focus |
| `focus-spells-orc.json` | 140 | **FocusSpell 146**, ChoiceSet 20, InnateSpell 4 — the rule elements that make the `focusLines` rows fire | **yes** (20 choices, e.g. domains) | `SpellsTab` focus, domain `SubChoice` |
| `foundry-skill-grants.json` | 2 | fixes a misspelt Lore ("Gladatorial"→"Gladiatorial") and a choice value (`imtimidation-trained`→`intimidation-trained`) | no | makes Foundry's own training/grant work |
| `items.json` | 2 | ChoiceSet 4 + FlatModifier 4 on `equipment:sanguine-pendant` and `-greater` (two `skills` choices each) | **not a plan step** | `GearTab → ItemDialog` selects (via `gear/itemRules.js itemChoices`); the +2/+3 item bonuses |
| `multiclass-fighter.json` | 1 | replaces `feat:fighter-dedication`'s rules: adds an `otherSkill` ChoiceSet (all untrained skills) and the class-DC attribute rule | **yes** | `SubChoice` in the dedication |
| `multiclass-rogue-skill-mastery.json` | 1 | tightens two `SkillIncrease` choice predicates to exactly the rank the increase needs | no | `FeatPicker`/`SkillList` options no longer offered when useless |
| `multiclass-rogue.json` | 1 | replaces `feat:rogue-dedication`'s rules: `replacementSkill` + `skill` choices, grants | **yes** | `SubChoice` ×2 |
| `rogue-eldritch-trickster.json` | 1 | **removes** `/system/subfeatures/keyOptions` from `classFeature:eldritch-trickster` | no (deletes an option list) | hands key attribute to `table:key-attributes-eldritch-trickster` (§2.8) |
| `skill-grants.json` | 49 | ChoiceSet 37, ActiveEffectLike 38, GrantItem 9, **SkillIncrease 3**, MartialProficiency 1, FlatModifier 1, 5 replaces and 9 removals | **yes** (21 backgrounds incl. **19 ChoiceSet** — #690; 17 feats; 3 heritages; 7 class features; `class:animist`) | `SubChoice` (Lore/skill/background picks), `SkillList`, granted rows |

Notes worth the sweep's attention:
- **`skill-grants.json` is the one file that teaches the editor a rule element**: `{ "key": "SkillIncrease", skills: [...], alsoTrainedBy, levels }` (`skillIncrease.js`, not Foundry's), on `classFeature:thaumaturgic-expertise`, `thaumaturgic-mastery`, `stylish-tricks` → kind `skill` slot → `PickerModal → SkillList`.
- **Corrections that remove**: `skill-grants.json` removes Foundry's six daily Tome rules on `classFeature:initiate-benefit-tome` (so the editor asks no skill choice there, matching #812), one data item on `background:raised-by-belief` and one on `background:returned` (replaced by rule grants), `rogue-eldritch-trickster.json` removes `keyOptions`, `class-gunslinger.json` removes `/system/rules/0` from `feat:munitions-crafter`, `class-psychic.json` removes two `toggleable` flags.
- **No correction is a no-op**: every one changes data or predicates (the two "predicate-tightening" files and the two spelling fixes change behaviour without adding a rule). **No correction is unreachable**: all 651 point at entries in the bundle.
- **Would #812's rule-element scan have missed any of these choices/grants/slots?** No: corrections are merged into the bundle before it is written, and the shipped bundle's `ChoiceSet` 597 / `GrantItem` 762 / `SkillIncrease` 3 / `Apparition` 14 / `FocusSpell` 154 / `InnateSpell` 285 totals include every injected rule. What the scan missed is only what is *not* a rule element — the tables of §1 and the item-dialog `ChoiceSet`s of `items.json`.

## 4. Discrepancies against #812's bundle scan

#812's table classifier (`docs/research/ui-sweep-code-paths/bundle-scan.json`, key `tables`) lists 86 records with `rows`/`opensStep`/`use`. What it gets wrong, and what it under-counts:

| Table | #812 said | Actually |
| --- | --- | --- |
| `table:focus-spells-orc` | `rows: 0`, `opensStep: false`, **"not read by the engine build"** | **133 `focusLines`**, read by `engine/casting/focus.js` (`tables()`, `rowsOf()`, `traditionOf()`); no step, but it decides every focus spell, every focus source's tradition and the domain `ChoiceSet`s' spells. 61 domain rows, of which **6 unreachable** |
| `table:focus-spells-ogl` | `rows: 0`, "not read by the engine build" | **14 `focusLines`** (7 bloodlines, 3 orders, 3 eidolons, `domain/sun`'s advanced spell), read by the same code; the table has no `sources`, the ORC one supplies all 15 |
| `table:runic-repertoire` | `opensStep: false`, "rune repertoire: which runes an entry adds" | **opens steps**: 6 learn steps + 1 `known` step (`runes` kind → `ChoicePanel → RuneLearn`) |
| `table:apparitions` | `rows: 3` | 3 `rows` **plus** 14 apparition entries (each read for skills + vessel spell) and 3 `bondRanks` |
| `table:thralls-necromancer` | `rows: 0`, "thrall statistics in play, no editor step" | 2 sources, 4 enhancements, 1 note, a full stat block — read by `engine/thralls.js` and shown in `SpellsTab`; no step, but a real surface |
| `table:spellcasting-archetype` | `rows: 3` | 3 benefit rows **and 12 archetypes** (dedications, books, breadth, deity/apparition/psi bolt-ons) — the rows are meaningless without them |
| `table:light-mortar` | `rows: 9` | 9 modifications **and a `weapon` block** (range, burst, damage levels, hardness/saves/HP) that drives the strike and the siege object |
| `table:deities` | `opensStep: false` | one row (`deity:shelyn`, two divine skills) opens a generated `ChoiceSet` → `SubChoice` |
| FocusSpell rule count | 152 | **154**, all injected by corrections (`focus-spells-orc` 146, `focus-spells-ogl` 2, `class-oracle` 4, `class-cleric` 1, `class-summoner` 1) |
| Spellcasting table count | 13 in the synthesis, 14 in the table list | **14** files (13 class tables + the archetype table) |

What #812 got right and this audit confirms: the 46-table headline (29 `feat-slots-*` + 14 `spellcasting-*` + `apparitions` + `tactics-commander` + `light-mortar`), the `feat-slots` "28 classes + Summoner OGL" split (Oracle has no table), the 19 background `ChoiceSet`s in `skill-grants.json` (#690), the `prerequisites-*` / `formulas-*` / `take-levels-*` / `critical-specializations*` "no step of its own" calls, and every id the tables reference being present (107 `from`/`granted`/`only`/source ids checked, 0 missing).

**The 46/43 arithmetic.** #812's 46 counts *all* 14 casting tables as step tables; four of them (cleric, druid, animist, animist-apparition) open **no** level step, while `runic-repertoire` — filed as data — does. So the step-opening set is **43**: 29 `feat-slots` + 10 `spellcasting` (9 class tables + the archetype table) + `apparitions` + `tactics-commander` + `light-mortar` + `runic-repertoire`, with `table:deities` a data-driven 44th.

## 5. Unused, unreachable and none rows — and the gaps

1. **Six unreachable focus domain rows** (`table:focus-spells-orc`): `cold`, `dust`, `lightning`, `naga`, `dragon`, `wood`. The domain pool is exactly the 20 `table:deities` rows (55 distinct domains); none offers these six, so no cleric, champion or oracle can ever reach those spells. Their `initial`/`advanced` spells are in the bundle and never appear. (`table:focus-spells-ogl` has no dead row.)
2. **`table:tactics-commander` `folio` is dead on all 8 rows.** `engine/build/sources/tactics.js` reads only `prepared` (`preparedTactics`); the engine builds the folio from the tactic actions the character owns, never from the table, so the column is documentation. `feat:tactical-expansion` (folio 2, no `prepared`) therefore contributes no table slot — its two extra tactics come from Foundry's own `ChoiceSet`+`GrantItem` on the feat.
3. **`table:deities` `attribute` is dead**: `engine/deities.js` copies the row into `system.deity`, no reader uses `attribute` (the sheet spreads it by `view.js` only). `deity:asmodeus` has `[]` — harmless, but a row-level asymmetry.
4. **Oracle has no `feat-slots` table**, and its multiclass feat `feat:advanced-mysteries` (L6, *archetype*, "You gain one oracle feat … you can select this feat more than once") has **no rule element and no row**, so the editor never opens that picker. The peer rows exist for the other 28 classes; this is the one real hole in the `feat-slots` set. (`feat:advanced-alchemy`, `-herbalism`, `-poisoncraft`, `-firearm-familiarity` are correctly absent: they grant formulas/familiarity, not feats.)
5. **Daily rows, tactics and apparitions only exist at the character's own level.** `granted.js`, `tactics.js` and `attunement.js` all guard on `build.level === build.character.level`, so a sweep that plans a level-20 character sees these slots at 20 only; it must re-plan at each level to reach the fighter's/commander's/animist's daily steps at lower levels. Daily slots are also ordered by a **global** index over every class's daily rows (`rows.filter(daily).forEach`), so the "a later daily cannot meet an earlier daily's prerequisite" rule (`check.js tooLate`) crosses classes.
6. **`items.json`'s equipment `ChoiceSet`s reach no plan step.** The sanguine pendant's `skill1`/`skill2` are answered only in `GearTab → ItemDialog` (`gear/itemRules.js itemChoices`); until answered the `FlatModifier` selector resolves to nothing, so the sweep must open the item dialog to exercise them.
7. **Only 20 deities exist.** `DetailsForm` lets a player type any name, but `engine/deities.js` `namedDeity()`/the deity lookups only find the 20 rows, so a cleric of any other deity gets no domains (the domain `ChoiceSet`s read `system.details.deities.domains`) and no deity spells. The sweep's cleric/champion builds must use one of the 20.
8. **`background:blessed` is still pending** (`scripts/critcrafter-hand-authored/coverage/pending/backgrounds.txt`, the only background left) although `corrections/skill-grants.json` gives it a `ChoiceSet` + training; #812 already lists it. `feat:arcane-sense` and six ancestry feats are likewise still pending (per #812) — they are not tables/corrections, but the sweep should still visit them.
9. **Rows that open nothing but are correctly inert** (not bugs, listed so nobody hunts them): `take-levels-*` (5 rows; a picker bar only), `formulas-*` (15), `critical-specializations*` (17), `key-attributes-*` (11), `runesmith-runes` (44, a pool), `thralls-necromancer` (read-only), the two `focus-spells-*` (no step) and all 54 `prerequisites-*` rows. No row of any table is unreachable *except* the six domain rows above; no `from`/`target` id anywhere in the 86 tables is missing (107 referenced ids checked).

### What a sweep planner should take from this

- Drive **each of the 37 feat-slot rows** (one per row, not per table) and remember the four daily families (fighter ×3, wizard spellshape, exemplar ikon, summoner evolution) only appear at the character's own level.
- Drive **each casting table's step levels** from §1.3 and, separately, its non-`rows` keys (font, deity, school, picks, taught, psi cantrips, apparitions, extras) — those open pickers or numbers nothing else reaches.
- Drive **`runic-repertoire`** (7 steps) and the **44-rune** `RuneLearn` pool; a runesmith that never opens a `RuneLearn` step has not exercised the class.
- Drive the **data tables by their pickers**: one feat per `prerequisites-*` row's text (§2.1) exercises the status/why/repair path; the effect of `focus-spells-*` is exercised by the class features and feats named in §2.2; the deity rows by a cleric of each of the 20 (§2.6) — Shelyn for the multi-skill `SubChoice`.
- Drive the **corrections by their entry**: §3 names, per file, what each injection reaches; the 19 background `ChoiceSet`s, the 3 `SkillIncrease`s, the 146 focus rules and the two item `ChoiceSet`s are the parts a rule-only plan would skip.

## Files

- `docs/research/ui-sweep-tables/tables-corrections.md` — this catalog.
- `docs/research/ui-sweep-tables/tables-corrections.json` — machine-readable: every table with per-row trigger/opened path/surface/reachability, every correction with its paths and injected keys, the per-file correction roll-up, and the discrepancy/gap lists.
- Sibling: `research/ui-sweep-code-paths` (#812) — `ui-sweep-code-paths.md`, `bundle-scan.*`, `classes-archetypes.*`, `ancestries-feats-gear.*`, `spells-pets-mechanics.*`.
