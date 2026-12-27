# CritCrafter Desktop editor — hand-authored tables, corrections and engine slot sources (UI sweep table/source catalog)

**Ticket:** [#814](https://github.com/enmaku/portfolio-site/issues/814) (wayfinder research; follow-up to #812; map [#811](https://github.com/enmaku/portfolio-site/issues/811), spec [#714](https://github.com/enmaku/portfolio-site/issues/714), decisions [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Branch:** `research/ui-sweep-tables`, measured at `0cf7735d` (includes merged #765 and #799, #792 Animist, #793 Necromancer). **Bundle:** v43 (`public/critcrafter/rules/manifest.json`, 8,062 records, 86 table records).

## Question

Which hand-authored tables (`scripts/critcrafter-hand-authored/tables/`, 86 files), corrections (`scripts/critcrafter-hand-authored/corrections/`, 39 files) and engine-keyed slot sources (`engine/build/sources/*`, `engine/gear/*`, `engine/casting/*`) open code paths and UI surfaces the UI sweep must cover — row by row, per entry and per surface — and which table rows or correction entries are currently unused, misread, or unreachable?

## Answer

The 86 table files and 39 correction files are exact, and the engine slot machinery has no missing panel: every authored table ships byte-identical to its `public/critcrafter/rules/{orc,ogl}/table.*.json` record (86/86), all 651 corrections land on entries in the bundle (0 orphans; 634 entries carry a `corrections` trailer), 107 referenced ids exist, and all **12** engine slot kinds route to a `StepDialog.vue` panel (5 editor remaps). What the sweep must know is the **step-opening set**:

- **43 tables open a plan slot at some row** — 29 `feat-slots-*` (37 rows), 10 casting tables (9 class tables + `spellcasting-archetype`), `apparitions`, `tactics-commander`, `light-mortar`, `runic-repertoire` — plus `table:deities` row 17 (`deity:shelyn`, two divine skills → a generated skill `ChoiceSet`), a data-driven 44th.
- The other **39 tables put nothing in the plan**: `prerequisites-*` (22), `focus-spells-*` (2), `formulas-*` (4), `take-levels-*` (5), `critical-specializations*` (2), `deities`, `runesmith-runes`, `key-attributes-eldritch-trickster`, `thralls-necromancer`, plus the 4 casting tables that learn nothing by level (`spellcasting-cleric`, `-druid`, `-animist`, `-animist-apparition`).
- **Engine slot sources:** 18 slot-emitting modules (`engine/build/sources/*` 17 + `build/overlap.js`), producing all 12 slot kinds (`details`, `pick`, `feat`, `choice`, `boosts`, `skills`, `skill`, `languages`, `spells`, `apex`, `potency`, `runes`); 23 non-slot engine modules feed options/stats to those slots (gear, pets, casting, runesmith, thralls, deities, actions).
- **Corrections** (39 files, 651 corrections): merged before the bundle is written, so #812's rule-element scan already saw every injected `ChoiceSet`/`GrantItem`/`SkillIncrease` (bundle totals: `SkillIncrease` 3, `Apparition` 14, `FocusSpell` **154**, `InnateSpell` 285). What it could **not** see is table data and engine code (this pass), and the item-dialog `ChoiceSet`s of `items.json` (sanguine pendant, reached via `GearTab → ItemDialog`, not a plan step).

### Discrepancies in #812's bundle scan (corrected here)

| Table | #812 said | Actually |
| --- | --- | --- |
| `table:focus-spells-orc` / `-ogl` | rows 0, "not read by the engine build" | **read** by `engine/casting/focus.js` (`tables()`, `rowsOf()`, `traditionOf()`): 133 + 14 `focusLines`; ORC supplies 15 `sources` |
| `table:runic-repertoire` | no step | **opens steps**: 6 learn + 1 `known` → `ChoicePanel → RuneLearn` |
| `table:thralls-necromancer` | rows 0, "no editor step" | 2 sources, 4 enhancements, 1 note, stat block → `SpellsTab` Thralls card (`engine/thralls.js`) |
| `table:apparitions` | rows 3 | 3 rows **+ 14 apparition entries + 3 bond ranks** |
| `table:spellcasting-archetype` | rows 3 | 3 benefit rows **+ 12 archetypes** (dedications, books, breadth, bolt-ons) |
| `table:light-mortar` | rows 9 | 9 modifications **+ a `weapon` block** driving strike/siege stats |
| `table:deities` | `opensStep: false` | Shelyn row opens a generated `ChoiceSet` → `SubChoice` |
| FocusSpell rule count | 152 | **154** (all from corrections: `focus-spells-orc` 146, `-ogl` 2, `class-oracle` 4, `class-cleric` 1, `class-summoner` 1) |
| Spellcasting table count | 13 / 14 | **14 files** = 13 class tables (12 classes: animist has two) + `spellcasting-archetype` |

The 46-table headline in #812 counted all 14 casting tables as step tables (4 open no level step), while `runic-repertoire` was filed as data. The step-opening set is **43** (+ `table:deities` row as 44th).

## Detailed catalog — sibling files

| File | What it covers | Size |
| --- | --- | --- |
| [ui-sweep-tables/tables-corrections.md](./ui-sweep-tables/tables-corrections.md) (+ `tables-corrections.json`) | §1 inventory of all 86 tables with per-row step maps: 29 `feat-slots` rows → slot ids/surfaces, 14 casting tables' step levels via `wantedAt()` (bard/oracle/psychic/sorcerer 19, summoner 18, magus/necromancer/witch/wizard 20, cleric/druid/animist/apparition 0), `apparitions`, `tactics-commander`, `light-mortar`, `runic-repertoire`; §2 the 40 data/pick tables (54 prerequisite rows all fire, 17/17 weapon groups covered, 20 deity rows); §3 all 39 corrections per file (what rules it injects, opens a step?, surface); §4 discrepancies vs #812; §5 dead/unreachable rows and gaps. | 511 lines; 640 authored rows; 651 corrections; 0.88 MB JSON |
| [ui-sweep-tables/engine-slot-sources.md](./ui-sweep-tables/engine-slot-sources.md) (+ `engine-slot-sources.json`) | §1 every `engine/build/sources/*` file and `build/overlap.js` (`details`, `origin`, `boosts`, `skills`, `languages`, `feats`, `granted`, `later`, `spells`, `tactics`, `attunement`, `armament`, `lightMortar`, `dualForm`, `variants`, `abp`, `runes`, `overlap`), slot ids, triggers, data read, surface; §2 engine-keyed sources outside `build/sources` (gear 5, pets 7 kinds + 4 shared, runesmith, thralls, deities, casting 7, actions sources); §3 12 slot kinds → panel coverage; §4 editor surfaces cross-check; §5 gaps/unreachable; §6 counts. | 297 lines, 19 catalog tables; 19 build sources, 23 non-slot modules, 7 pet kinds, 12 slot kinds |

### Key details for the sweep plan

- **Feat slots (29 tables, 37 rows):** 29 grant a `FeatPicker` slot (`granted:<home>:feat`); 2 rows only limit a class's own slot (investigator, swashbuckler); **6 daily rows** with a global order (`daily:<slug>`): exemplar `cutting-without-blade` 1, fighter `combat-flexibility` 2, `improved-flexibility` 3, `ultimate-flexibility` 4, summoner `flexible-transmogrification` 5, wizard `experimental-spellshaping` 6. Oracle is the one class with **no** `feat-slots` table, and its multiclass feat `feat:advanced-mysteries` (L6) has no rule/row — the editor never opens that picker.
- **Casting steps:** 10 casting tables open steps (9 class + archetype); `spellcasting-archetype` covers 12 archetype casters. Per-class level step counts: wizard/witch/magus/necromancer 20, bard/oracle/psychic/sorcerer 19, summoner 18; cleric/druid/animist/animist-apparition 0 (`fromList`). Non-`rows` keys (font, deity, school, picks, taught, psi cantrips, apparitions, extras) drive pickers or numbers nothing else reaches.
- **Runesmith:** `runic-repertoire` opens 7 steps (6 learn + `known`) and `runesmith-runes` is a 44-rune `RuneLearn` pool; a runesmith that never opens a `RuneLearn` step has not exercised the class.
- **Slot-kind → panel:** all 12 kinds covered (`feat`/`pick` → `FeatPicker`; `spells`/`runes`/`sub`/`details` → `ChoicePanel` → `SpellLearn`/`RuneLearn`/`SubChoice`/`DetailsForm`; `boost`/`langs`/`skills`/`skill` → `PickerModal` → `BoostGroups`/`LangPicker`/`SkillList`). `UnsupportedPanel` is import-only; `ReviewPanel` (Details tab) is import review; the 7 pet choice kinds route to `PetChoiceDialog`.
- **Conditional sources:** daily slots (6 feat-slot rows, tactics, apparitions, armament) exist only at the character's **current level** (`build.level === character.level`); `dualForm.js` needs `feat:dual-form-weapon` + weapon innovation + answered `secondConfiguration`; `armament.js` needs a carried weapon/handwraps (and `radiant-armament`/`armament-paragon` for the rune list); `overlap.js` needs level > 1 + matching text + skill already trained; `later.js` is data-driven (predicate-deferred `GrantItem`, e.g. Animist shaman granting Enhanced Familiar at 2 and Incredible Familiar at 9).
- **Corrections worth naming:** `skill-grants.json` — 49 corrections, 21 backgrounds (19 `ChoiceSet`s, #690), 17 feats, 3 heritages, 7 class features, `class:animist`; teaches a hand-authored `SkillIncrease` rule (`thaumaturgic-expertise`, `thaumaturgic-mastery`, `stylish-tricks` → `SkillList`); `ancestry-spells-and-choices-{orc,ogl}.json` — 32 + 2 choices, 108 + 10 `InnateSpell`; `class-exemplar.json` — 41 ikon replacements (29 `ChoiceSet`, 27 `GrantItem`); `focus-spells-orc.json` — 146 `FocusSpell`, 20 `ChoiceSet` (domains); `class-kineticist.json` — 23 `ChoiceSet`, 22 `GrantItem`; `items.json` — 2 item `ChoiceSet`s via `ItemDialog` only.

## Gaps, dead rows and unreachable items

1. **6 unreachable focus domain rows** (`table:focus-spells-orc`): `cold`, `dust`, `lightning`, `naga`, `dragon`, `wood` — none of the 20 authored deities offers them, so their spells never appear. `focus-spells-ogl` has no dead row.
2. **`table:tactics-commander` `folio` column is dead on all 8 rows** (`tactics.js` reads only `prepared`; folio comes from owned tactic actions). `feat:tactical-expansion` contributes no table slot (its two extra tactics come from a Foundry `ChoiceSet`+`GrantItem`).
3. **`table:deities` `attribute` is dead** (`engine/deities.js` copies it, no reader uses it; `deity:asmodeus` has `[]`).
4. **Oracle's missing feat-slot row** (`feat:advanced-mysteries`) — the one hole in the 29-table feat-slot set.
5. **Daily slots / tactics / apparitions only at the character's own level** — a sweep that only plans at level 20 sees them at 20 only; re-plan at each level to reach lower-level daily steps. Daily indices are global across classes ("later daily cannot meet an earlier daily's prerequisite").
6. **`items.json` item loss** — the sanguine pendant's `skill1`/`skill2` `ChoiceSet`s are answered only in `GearTab → ItemDialog` (`gear/itemRules.js itemChoices`); until answered the item's `FlatModifier` resolves nothing.
7. **Only 20 deities** — `DetailsForm` accepts any name but `engine/deities.js` only finds the 20 rows; a cleric of any other deity gets no domains/deity spells. Sweep cleric/champion with one of the 20 (Shelyn for the multi-skill `SubChoice`).
8. **`engine/gear/materials.js` has no setter and no Pathbuilder reader** — material/orichalcum/grade rules are reachable only from stored data (unchanged by #799); a blank-character sweep can't exercise it without editing a saved document.
9. **Custom spellcasting sources open no plan slots** (`spells.js` skips `caster.kind === 'custom'`); they are Spells-tab only.
10. **Followers/swarms/hordes need imported Unsupported feats** (fixtures `captain-followers.json`, `swarmkeeper-swarm.json`, `necrologist-horde.json`).
11. **Focus and innate spells open no plan step** — Spells tab only (`focusSpell.js`/`innateSpell.js` + `focusLines`).
12. **Still pending** from #812: `background:blessed`, `feat:arcane-sense`, six ancestry feats, plus 8 conditions / 4 familiar abilities / 4 archetype feats / 2 actions in `coverage/pending/`.
13. **Open tickets touching these sources (not resolved here):** #800 (no `spellCasters` importer — imported casters travel as unsupported rows), #806, #807, #808, #809 (owner signoff). #765 and #799 are closed and present at this branch's HEAD.

## Reproducing / source pointers

- Data lives in `docs/research/ui-sweep-tables/tables-corrections.json` and `engine-slot-sources.json`; method and citations are in the two sibling `.md` files.
- Primary code: `scripts/critcrafter-hand-authored-lib.mjs` (`mergeHandAuthored`), `scripts/critcrafter-hand-authored/{tables,corrections}/`, `engine/rulebook.js`, `engine/build/sources/*`, `engine/build/overlap.js`, `engine/build/kinds/*`, `engine/build/entries.js`, `engine/build/build.js`, `engine/build/levels.js`, `engine/casting/*`, `engine/gear/*`, `engine/pets/*`, `engine/runesmith.js`, `engine/thralls.js`, `engine/deities.js`, `engine/actions/sources.js`, `editor/store/slots.js` (`KIND`, `VARIANT_CAT`), `editor/plan/StepDialog.vue` and panel components, `editor/shell/{SettingsPanel,RefTabs}.vue`.
- Related: #812 catalog on `research/ui-sweep-code-paths` (`docs/research/ui-sweep-code-paths.md`).

## Files

- `docs/research/ui-sweep-tables.md` — this synthesis.
- `docs/research/ui-sweep-tables/tables-corrections.md` / `.json`
- `docs/research/ui-sweep-tables/engine-slot-sources.md` / `.json`
