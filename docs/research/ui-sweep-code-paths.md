# CritCrafter Desktop editor — which entries open real code paths (UI sweep code-path catalog)

**Ticket:** [#812](https://github.com/enmaku/portfolio-site/issues/812) (wayfinder research; map [#811](https://github.com/enmaku/portfolio-site/issues/811), spec [#714](https://github.com/enmaku/portfolio-site/issues/714), decision map [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Branch:** `research/ui-sweep-code-paths` (measured at `8cbc1ee9`). **Rules bundle:** v43 (`43-7d22c25a502f`, Foundry `909e0d084efa09a58c66da24c85d2fcc7ced1`).

## Question

Which feats, ancestries, classes, heritages, archetypes and other entries in the CritCrafter Desktop editor's content boundary have real code paths behind them — choice-gated rule elements, nested choices, granted slots, follow-up feats, or anything that leads to further UI choices — such that a UI sweep must exercise each one to claim "a user can build basically any legal character"?

Sources: the closed decisions under #639 and the closed implementation tickets under #714, verified against the engine, the hand-authored tables and the committed rules bundle.

## Answer

The bundle holds **7,899 entries** (7,600 ORC, 299 OGL) once alias and roll-table records are set aside. **992 of them open something a user must click**: 463 with `ChoiceSet` (597 rules), 610 with `GrantItem` (762 rules), 3 with `SkillIncrease`, 8 with a language step, 107 with a conditional "trained instead" skill step. Of those, **880 open a step of their own**, **130 land on a granted entry with a choice of its own** (one pick leads to the next step under it), and **409 read their own answer** to gate further rules. By category the listed entries are: feat 477, classFeature 276, heritage 85, background 62, ancestry 24, class 29, equipment 15, condition 8, ancestryFeature 7, familiarAbility 4, action 4, spell 1. Every boundary entry a character can be built from is statically reachable; the 528 unreachable entries are 492 creatures and 36 conditions, which are not chosen while building.

Two things a sweep planner must not miss:

1. **Rule elements are not the whole story.** Feat slots (29 tables), spellcasting (13 tables), focus (2 tables), apparitions, tactics, blessed armament, ABP and class rune repertoires come from **hand-authored tables and engine code**, not rule elements. A sweep that only walks rule-element `ChoiceSet`/`GrantItem` data misses most class ladder steps and all casting steps.
2. **Some choices only exist after an earlier choice.** 73 choices need the character's own data (54 `data-path`, 19 `owned-items`) and 59 entries have only those. Flag-driven grants (alchemist research fields, cleric doctrines, thaumaturge adept choices, automaton/surki enhancements, kineticist gates, exemplar ikons, psychic psi cantrips, deity domains) appear only once the parent choice is answered, so the sweep must open the pickers rather than rely on static counts.

## The catalog at a glance

### Per category (from the exhaustive bundle scan)

| Category | In bundle | Listed (opens a choice or grant) | ChoiceSet | grant slot | GrantItem | data grant |
| --- | --- | --- | --- | --- | --- | --- |
| feat | 3467 | 477 | 262 | 84 | 303 | 0 |
| classFeature | 782 | 276 | 133 | 65 | 226 | 0 |
| heritage | 248 | 85 | 25 | 3 | 56 | 0 |
| background | 63 | 62 | 22 | 0 | 9 | 52 |
| ancestry | 38 | 24 | 2 | 0 | 2 | 22 |
| class | 29 | 29 | 3 | 0 | 0 | 29 |
| equipment | 1291 | 15 | 7 | 0 | 3 | 1 |
| condition | 43 | 8 | 0 | 0 | 8 | 0 |
| ancestryFeature | 33 | 7 | 4 | 0 | 3 | 0 |
| familiarAbility | 55 | 4 | 4 | 0 | 0 | 0 |
| action | 355 | 4 | 1 | 0 | 0 | 0 |
| spell | 1003 | 1 | 0 | 0 | 0 | 0 |
| creature | 492 | 0 | 0 | 0 | 0 | 0 |

Most frequent rule kinds on listed entries: `FlatModifier` 677, `ItemAlteration` 647, `GrantItem` 610, `ActiveEffectLike` 601, `RollOption` 552, `ChoiceSet` 463, `InnateSpell` 208, `FocusSpell` 146. Only **5 of the engine's 36 modelled kinds have a `walk` handler** that opens a step (`ChoiceSet`, `GrantItem`, `RollOption`, `SkillIncrease`, `Deity`); the other 31 only put numbers on the sheet. The 8 unmodelled keys present in the bundle are all read-at-the-table (`Note`, `AdjustDegreeOfSuccess`, `Aura`, `TokenLight`, `EphemeralEffect`, `RollTwice`, `SubstituteRoll`, `LoseHitPoints`).

### Patterns (entries can carry several)

| Pattern | Entries | What happens | UI surface |
| --- | --- | --- | --- |
| `choice` | 329 | a step inside the entry | `SubChoice` |
| `grant-slot` | 152 | the entry's choice holds the entry it grants | `FeatPicker` |
| `grant` | 466 | a fixed entry is added (no pick) | granted row; deeper steps if it has choices |
| `grant-dynamic` | 164 | the answer to a choice is granted | `FeatPicker` + granted entry |
| `nested-choice` | 130 | a granted entry (rule or `system.items`) has a choice of its own | second step under it |
| `grant-chain` | 25 | a grant leads to another grant | several granted rows |
| `data-grant` | 104 | `system.items` hands out features with no rule element | rows appear without a pick |
| `trained-instead` | 107 | "already trained" text + fixed training | `SkillList`, only when already trained |
| `choice-gated-follow-ups` | 409 | other rules of the entry read its answer | none of its own |
| `language-step` | 8 | `system.subfeatures.languages.slots` | `LangPicker` |
| `unwritten-choice-flag` | 30 | reads a `rulesSelections` flag no `ChoiceSet` sets | none |
| `gated-by-another-entrys-choice` | 1 | reacts to another entry's choice | none |
| `skill-increase` | 3 | `SkillIncrease` rule | `SkillList` |

### UI surfaces reached

- **Planner:** `PlanList.vue` → `StepDialog.vue` → `FeatPicker.vue` (`feat`/`pick`), `ChoicePanel.vue` (`SubChoice`, `SpellLearn`, `RuneLearn`, `DetailsForm`), `PickerModal.vue` (`BoostGroups`, `SkillList`, `LangPicker`), `UnsupportedPanel.vue`, `PetChoiceDialog`.
- **Reference tabs:** `RefTabs.vue` — Weapons, Defense, Gear, Pets, Spells, Feats, Actions, Details (`SpellsTab`, `SpellSections`, `SpellPicker`, `SlotTableDialog`, `PetsTab`, `FeatsTab`, `ActionsTab`, `DetailsTab`).
- **Sheet & play:** `SheetVitals` (HP/AC/saves/rest row), `InspectorPanel` (Breakdown), `AttentionList`, `SettingsPanel` (variant toggles), `CondPicker`/`CondStrip`, `OfferDialog`, `HpDialog`, `DefenseTab`, `GearTab`.
- **Level-up:** one plan of slots at each of 20 levels (`PHASE` in `build/levels.js`), walked in `StepDialog` with Back/Forward, a "Needs attention" list and one-click repairs. A level-1 human wizard has **13 steps**, the same character at level 20 has **74**, and with Free Archetype + Ancestry Paragon **90**.

## Detailed catalog — four sibling files

| File | What it covers | Size |
| --- | --- | --- |
| [ui-sweep-code-paths/classes-archetypes.md](./ui-sweep-code-paths/classes-archetypes.md) (+ `classes-archetypes.json`) | 29 classes, 64 dedications, deity, cross-cutting class mechanics. 85 class-feature `ChoiceSet`s (27 of 29 classes; only Guardian and Runesmith have none), 78 nested choices (182 plan slots), 87 class feats with a choice, 25 of 64 dedications that ask something, 12 archetypes that open a casting source, 20-row deity table. | 372 rows |
| [ui-sweep-code-paths/ancestries-feats-gear.md](./ui-sweep-code-paths/ancestries-feats-gear.md) (+ `ancestries-feats-gear.json`) | 38 ancestries (22 hand out 33 ancestry features), 248 heritages (25 `ChoiceSet`, 56 `GrantItem`, 23 skill training, 24 innate), 63 backgrounds (22 `ChoiceSet`, 19 from the #690 hand-authored corrections), 1,274 ancestry/general/skill feats (105 `ChoiceSet`, 126 `GrantItem`, 87 skill-training, 173 `InnateSpell`), 1,291 equipment (7 `ChoiceSet`, 3 `GrantItem`, 265 numeric-effect), 73 runes (12 fundamental, 6 reinforcing, 55 property), variant rules (ABP, Free Archetype, Ancestry Paragon, PWL, two Bulk house rules). | 62 rule rows; 1,930 JSON entries |
| [ui-sweep-code-paths/spells-pets-mechanics.md](./ui-sweep-code-paths/spells-pets-mechanics.md) (+ `spells-pets-mechanics.json`) | Spellcasting (12 class casters, 12 archetype casters, prepared vs spontaneous surfaces, 152 `FocusSpell` elements over 15 sources, 275 `InnateSpell` elements, 14 apparitions, 55 staves, 53 wands), pets (7 kinds: 106 companion animals, 7 incredible types, 15 specializations, 7 specific familiars, 19 construct modifications, 15 eidolon types, 6 follower types, 3 horde forms), 42 conditions and table state, level-up/creation flow. Includes §10 "What a sweep must exercise" — the shortest 15-item set touching every mechanic. | 126 rows |
| [ui-sweep-code-paths/bundle-scan.md](./ui-sweep-code-paths/bundle-scan.md) (+ `bundle-scan.json`, `scan-bundle.mjs`) | Exhaustive machine scan of all 7,899 boundary entries for `ChoiceSet`, `GrantItem`, `system.items` grants, language/skill steps and `RollOption` subchoices, cross-referenced with the engine's modelled/walked rule kinds and the coverage classification. 992 listed entries; per-category, per-rule-kind, per-pattern and per-surface tallies; reachability; unreachable lists. | 303 lines; 80k-line JSON |

### Representative entries to watch (not exhaustive — full lists are in the JSON files)

- **Classes:** Alchemist (`researchField` → `granted:class:research-field`, then field-driven `GrantItem`s and a granted feat slot), Animist (practice + apparitions + second casting source), Barbarian (instinct → 6 nested choices), Cleric/Champion (deity → sanctification, font, skill; domain feats), Commander (tactics slots), Exemplar (3 ikon item choices × 19), Kineticist (4 element gates, 2 impulse choices each; OGL file set), Psychic (subconscious mind, amps, psi cantrips), Thaumaturge (implement + growing adept/paragon lists), Summoner (eidolon + flexible transmogrification/signature synergy), Runesmith (rune repertoire steps instead of `ChoiceSet`), Wizard (school curriculum, Staff Nexus pick, Spell Mastery pick).
- **Ancestries/heritages:** 22 ancestries with `system.items` ancestry features; `ancestryFeature:animal-attack` (11 attacks), `clan-dagger`, `draconic-benefactor`, `magiphage`; 12 versatile heritages; choice-driven `ancient-elf`, `steadfast-tanuki`, `versatile-human`; 25 `ChoiceSet` heritages; `trained-instead` overlap (107 entries).
- **Feats/backgrounds:** 105 choice feats (e.g. `feat:additional-lore` auto-scaling 3/7/15, `feat:multilingual` 2 language slots, `feat:spellcasting-*` dedications), `background:martial-disciple`/`scholar`/`teacher`, the 19 hand-authored Lore/skill backgrounds (Guard/Noble/Squire, Raised by Belief, Haunted).
- **Spells/pets:** `castersOf` + 13 `spellcasting-*` tables; prepared (wizard/witch/magus/necromancer 20 steps; cleric/druid/animist 0 — `fromList`), spontaneous (sorcerer/bard/oracle/psychic 19; summoner 18); signature spells (incl. locked from feats); Crossblooded Evolution; daily picks; focus pools (`POOL_MAX 3`); innate pools; 7 pet kinds with `PetChoiceDialog` rows; conditions picker/strip; 4 rests.
- **Gear/runes/variants:** 7 `ChoiceSet` items, 3 `GrantItem` items, 17 `ItemAlteration`, 265 numeric-effect items, 7 apex items, 46 built-in-rune items, 17 containers; ABP 12 skill-potency slots + apex, Free Archetype even-level slots, Ancestry Paragon levels 1/3/7/11/15/19, PWL + untrained −2/0.

## Gaps and uncertainties that matter to the sweep

- **Hand-authored tables and engine code open steps a rule scan cannot see:** 29 `feat-slots-*` tables (28 classes + Summoner OGL), 13 `spellcasting-*` tables, `focus-spells-*`, `apparitions.json`, `tactics`, `blessed-armament`, ABP, class rune repertoires (`engine/{tactics,attunement,armament,abp}.js`, `build/sources/*`).
- **`RollOption` with `suboptions` is skipped by the engine** (196 entries, 226 rules; 119 entries have no other choice rule). Three entries offer a skill choice in Foundry that the editor does not ask for (`feat:ancestral-longevity`, `feat:expert-longevity`, `classFeature:initiate-benefit-tome`); it also explains 29 of 30 `unwritten-choice-flag` entries.
- **Pending coverage entries** still in `scripts/critcrafter-hand-authored/coverage/pending/`: `background:blessed`, `feat:arcane-sense`, six ancestry feats (`feat:grow-tool`, `irresistible-bloom`, `one-with-the-wild`, `pollinate`, `quick-root`, `unfettered-growth`), plus 8 conditions, 4 familiar abilities, 4 archetype feats and 2 actions (19 listed pending entries in all). Re-run the coverage check before sign-off; the sweep should still visit them.
- **Open editor tickets** that affect the sweep: #765 (Player Core non-multiclass archetypes), #799 (import gear/runes/money/variants), #800 (import spells), #806–#809 (release sign-off). The second research pass (#813) waits on these.
- **No material picker UI** for orichalcum/grade materials: engine logic exists (`materials.js`, `runes.js`) but no editor control sets material (import-only).
- **Shield HP is display-only:** `shieldHp` is wired and tested but no screen dispatches it; a sweep can raise/lower and read HP, not damage/repair.
- **Followers, swarms and hordes need imported Unsupported feats** (`engine/pets/archetype.js`); reach them by importing `captain-followers.json`, `swarmkeeper-swarm.json`, `necrologist-horde.json` from `docs/critcrafter/fixtures/pathbuilder-exports/`.
- **Kineticist is OGL, not ORC** (`public/critcrafter/rules/ogl/class.ae73ab3c309abfff.json`); a sweep that only loads `rules/orc/` misses the class.
- **Choices that need character data or a parent choice** — 73 choices need data (54 `data-path`, 19 `owned-items`); 59 entries only have such choices; 7 flag-driven grant families (alchemist fields, cleric doctrines, thaumaturge adept choices, automaton/surki enhancements, kineticist gates, exemplar ikons, psychic psi cantrips) appear only after the parent answer; predicate-heavy option lists (e.g. Fury Instinct, kineticist impulses) are not statically counted — open the pickers.
- **Spellcasting import is unbuilt** (#800): no `spellCasters` reader; the unsupported caster row is legacy toy data.
- **Minor/expected:** legacy eidolons (12) are not offered in the picker; one staff of 55 has no spell links; 21 property runes are no-numeric-effect; 465 consumables/treasures and 184 activation-only items are text-only (no sheet numbers); 12 entries have `remaster:false` for boundary reasons.

## How this feeds the sweep

- The build matrix (mechanic coverage, settled on map #811) can be constructed directly from this catalog: the engineer-side list of every choice, grant and slot is the four sibling files; the shortest mechanic-touching spine is §10 of `spells-pets-mechanics.md`; the "trap" entries above must be in the plan or the sweep will silently claim coverage it lacks.
- The sweep's task slicing (by UI area) maps to these sections: classes/archetypes/deity → planner & Feats/Actions; ancestries/feats/gear/variants → creation, Gear, Runes, Settings; spells/pets/conditions/level-up → Spells, Pets, sheet play, StepDialog.
- When #813 (open tickets) unblocks (#765, #799, #800, #806–#809 closed), re-run `scan-bundle.mjs` and extend this catalog for what they land.

## Reproducing the scan

```bash
node docs/research/ui-sweep-code-paths/scan-bundle.mjs
```

Reads `public/critcrafter/rules/manifest.json` and `{orc,ogl}/*.json`, derives modelled/walked keys from `src/features/critcrafter/engine/rules/elements/{index,numeric,choiceSet,grantItem}.js`, skips alias and table records, and writes the tallies to stdout / `bundle-scan.json` (see `bundle-scan.md` for methodology and limitations). No dependencies; ~0.4 s.

## Files

- `docs/research/ui-sweep-code-paths.md` — this synthesis.
- `docs/research/ui-sweep-code-paths/classes-archetypes.md` / `.json`
- `docs/research/ui-sweep-code-paths/ancestries-feats-gear.md` / `.json`
- `docs/research/ui-sweep-code-paths/spells-pets-mechanics.md` / `.json`
- `docs/research/ui-sweep-code-paths/bundle-scan.md` / `.json` / `scan-bundle.mjs`
