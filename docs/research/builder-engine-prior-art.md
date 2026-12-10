# Builder engine prior art: how PF2e character builders model a character and compute numbers

Research for wayfinder ticket #648 (map #639, the desktop editor). Date of survey: 2026-12-10.

**Method.** Shallow clones of the public repos (read as data, nothing executed) plus the GitHub API for metadata. Every figure below was measured from those clones unless marked **(unverified)** or **(estimate)**. Line counts are `wc -l` over the named paths at the commit given. The clones lived outside the worktree and are not kept.

## 1. Summary

- Nobody has published a small PF2e rules engine. The two real builders that compute numbers (Wanderer's Guide and the Foundry pf2e system) are 10k and 100k+ lines, and in both the line count is not the main cost. The main cost is the content encoded as rules (class features, feats, ancestries) and the long tail of feat effects.
- All three surveyed designs record a character as **selections** (chosen items plus choices) and **recompute** every number from content on load. None stores computed numbers as the source of truth.
- **Feat prerequisites are free text in all of them.** Foundry stores them as display strings and does not enforce them. Wanderer's Guide parses the text heuristically at runtime. Legality checking is a separate and costly feature.
- Pathmuncher (Pathbuilder export to Foundry) is the closest prior art to our actual problem. Its test method is the one we would want: import an export, compute with an engine, compare to the numbers the export carries. Its MIT-licensed corpus of 229 Pathbuilder export fixtures is a ready-made oracle (check provenance before reuse, see section 5).
- Licensing splits the field. Wanderer's Guide is GPL-3.0, so learn only. Foundry pf2e code is Apache-2.0 so code could be ported with attribution, but its content is under Paizo/OGL terms that need separate review. Pathmuncher and Pf2eTools code are MIT.
- Effort estimates and the three design options are in sections 6 and 7.

## 2. What the Pathbuilder export actually contains (the target to reproduce)

Read from the fixtures in `MrPrimate/pathmuncher` at `tests/fixtures/pathbuilder/` (real exports from `pathbuilder2e.com/json.php`; two inspected closely: `477013-fighter4-archer.json`, `315329-magus9.json`).

Selections present: `class`, `ancestry`, `heritage`, `background`, `deity`, `level`, `keyability`, `feats` (tuples of name, extra, type, level, slot label, choice kind), `specials`, `lores`, `languages`, `weapons`/`armor`/`equipment` (with runes), `spellCasters` (with prepared/known lists), `abilities.breakdown` (ancestry, background, class and per-level boosts and flaws).

Computed values present (the numbers an engine would have to match):

| Export field | Content |
|---|---|
| `abilities.{str..cha}` | final scores |
| `proficiencies` | rank as 0/2/4/6/8 (untrained..legendary) for perception, saves, class DC, armor and weapon categories, casting, and skills. No level added. |
| `acTotal` | `acProfBonus`, `acAbilityBonus`, `acItemBonus`, `acTotal`, `shieldBonus` |
| `attributes` | `ancestryhp`, `classhp`, `bonushp`, `bonushpPerLevel`, `speed`, `speedBonus` (components, no total HP) |
| `weapons[]` | `attack` (total attack bonus), `damageBonus`, damage die, runes |
| `spellCasters[]` | `proficiency`, `ability`, `perDay` slot counts by rank |

Not present as totals: saves, skills, Perception, spell DC. The viewer derives these (our repo already does that on the read side, see section 5).

## 3. Survey

### 3.1 Wanderer's Guide (`wanderers-guide/wanderers-guide`)

- **State.** Active. HEAD `f0b01b2`, 2026-12-08. Licence **GPL-3.0** (`LICENSE.txt`). Older Node app in `wanderers-guide/wanderers-guide-legacy` (GPL-3.0, last push 2024-04-06, so effectively frozen).
- **Stack and size.** React 19 + Vite + TypeScript + Mantine + Jotai; Supabase Postgres and Deno edge functions as the backend. `frontend/src` is 105,765 lines of TS/TSX, and 9,602 of those are the rules engine (`process/operations/*` and `process/variables/*`; the largest files are `operation-runner.ts` 1,981, `operation-controller.ts` 1,868, `variable-manager.ts` 1,357, `operation-utils.ts` 1,077).
- **Content as data.** Rules live in the database as an *operation* DSL attached to content rows (`schemas/operations.ts`): 20 operation types (`adjValue`, `addBonusToValue`, `setValue`, `createValue`, `bindValue`, `giveAbilityBlock`, `removeAbilityBlock`, `giveLanguage`, `giveSpell`, `giveSpellSlot`, `giveItem`, `giveTrait`, `conditional`, `select`, `injectSelectOption`, `injectText`, `sendNotification`, `defineCastingSource`, and others). `data/data.sql` is a 57.6 MB seed dump. From the line spans of its `COPY` blocks: roughly 14.9k `ability_block` rows (feats, class features and the like), 63 `class` rows, 2.7k `spell` rows, 108 `content_source` rows **(approximate; derived from line counts, not queried)**.
- **Character data model.** `CharacterSchema` extends `LivingEntitySchema`. Choices are stored in `operation_data.selections: Record<string,string>` keyed by a `_select_uuid` generated per `select` operation, so one uniform map records every choice (boosts, feats, skills, spells). Chosen ancestry, background and class are stored as whole embedded objects in `details`. Computed values are *not* authoritative: `process/variables/calculated-stats.ts` writes `meta_data.calculated_stats` (HP max, AC, per-skill totals) as a cache after the engine runs.
- **Computation.** A variable store (`variable-manager.ts`) with typed variables (`num`, `prof`, `attr`, list types) and bonuses; operations mutate it in run order; `getFinalProfValue`, `getFinalAcValue`, `getFinalHealthValue` compute the totals. A web worker entry exists (`operations.worker.ts`).
- **Prerequisites / legality.** `process/variables/prereq-detection.tsx` (316 lines) matches the feat's free-text prerequisite strings against character state with several heuristics (specific text, proficiency, attribute, owned content, "or"/"and" splitting). It reports met / not met / unknown, as a hint in the builder UI.
- **Coverage.** Broad: PF2e plus Starfinder 2e, homebrew, third-party content packs (the test names mention War of Immortals, Treasure Vault, Tech Core), animal companions, eidolons, campaigns and encounters. Not bounded.
- **Tests.** `npm run test:rules` runs about 130 `node --test` files in `frontend/scripts/` (many are content-repair regression tests). The most relevant are `pf2e-matrix.test.mjs` (329 lines; its header says 1,211 comparisons over 469 calculations against Player Core tables, "not a full rules certification"), `modifier-math.test.mjs`, `skill-progression.test.mjs`. Plus Cypress E2E and Deno API tests.
- **Pathbuilder interop.** `process/import/pathbuilder/import-from-pathbuilder.ts` (194 lines) fetches `pathbuilder2e.com/json.php?id=<id>`, converts to an intermediate format and imports; the engine then recomputes. It does not trust the export's computed numbers.
- **Reuse.** GPL-3.0: reading and learning is fine; copying code into this repo would require the combined work to be GPL-compatible. Treat as design reference only.

### 3.2 Foundry VTT pf2e system (`foundryvtt/pf2e`)

- **State.** Very active, HEAD `05419fa`, 2026-12-09, branch `v14-dev`. Licence **Apache-2.0** for code. `README.md` says game mechanics are under the OGL 1.0a and Pathfinder content is used under Paizo's agreement with Foundry Gaming; so **content is not freely portable** and needs its own review.
- **Stack and size.** TypeScript on the Foundry runtime. `src/**/*.ts` is 126,169 lines. Of that: `src/module/rules` 11,486, `src/module/actor` 31,927, `src/module/item` 27,251. Rule elements are about 45 modules under `src/module/rules/rule-element/` (including `ae-like`, `flat-modifier`, `grant-item`, `choice-set`, `damage-dice`, `martial-proficiency`, `base-speed`, `special-statistic`, plus subfolders). The content is a separate, larger asset: `packs/pf2e/` holds 30,460 files (6,487 feats, 883 class features, 548 backgrounds, 2,035 spells, 6,003 equipment, and so on; counted with `git ls-tree`).
- **Character data model.** A Foundry actor (`CharacterPF2e`, `actor/character/document.ts`, 1,968 lines) with embedded *items* (ancestry, heritage, background, class, feats, spells, equipment). Stored selections are the items plus `system.build.attributes.boosts` (per section: ancestry, background, class, levels 1/5/10/15/20), `system.skills.*.rank`, and flags on items recording which item granted which (`itemGrants`). Everything else is derived in `prepareBaseData` / `prepareEmbeddedDocuments` / `prepareDerivedData`. `prepareBuildData` applies boosts with the partial-boost rule (+1, or +0.5 once the modifier is 4 or more).
- **Rules as data.** Each item carries a `system.rules` array of rule-element objects. `AELikeRuleElement` modifies arbitrary actor paths with modes `multiply`(priority 10), `add`/`subtract`/`remove`(20), `downgrade`(30), `upgrade`(40), `override`(50), in phases `applyAEs`, `beforeDerived`, `afterDerived`, `beforeRoll`. `GrantItem` adds items (with delete cascade rules), `ChoiceSet` records a choice and exposes it to later rules, `FlatModifier` adds typed bonuses into the typed-stacking modifier system (`actor/modifiers.ts`, 839 lines). Proficiency is a typed modifier: `[0,2,4,6,8][rank] + level` when rank > 0 (`createProficiencyModifier`), with the Proficiency Without Level variant as an alternative.
- **Level-ups.** The class item holds the progression: `system.items` (level to granted feature), `savingThrows`, `attacks`, `defenses`, `trainedSkills`, and level lists `ancestryFeatLevels`, `classFeatLevels`, `generalFeatLevels`, `skillIncreaseLevels`. `actor/character/feats/collection.ts` builds feat slots from those.
- **Prerequisites / legality.** `system.prerequisites.value` is a list of `{ value: string }` free-text entries (`item/feat/data.ts`, `feat/sheet.ts` still carries a comment about migrating it to a plain string list). Foundry displays them; it does not check them.
- **Tests.** `vitest`, 13 test files under `tests/` (dc, xp, degree of success, predication, migration, identification, drop handling and similar). The character computation pipeline is not covered by unit tests in this tree; it depends on the Foundry runtime, which is mocked only minimally (`tests/mocks`). Correctness is community-maintained in play. This is an inference from the file listing, not a claim that no other tests exist elsewhere.
- **Reuse.** Code could be read and, with Apache-2.0 attribution, ported. But the system is welded to Foundry's `DataModel`, `Document` and `ActiveEffect` classes, so a port means re-deriving the design, not lifting files. Content: do not copy without a separate licence decision.

### 3.3 Pathmuncher (`MrPrimate/pathmuncher`), the inverse direction

- **State.** Active, HEAD `0a049ef`, 2026-12-09. Licence **MIT**.
- **Size.** About 15.3k lines of JS across `src/` and `tests/` (tracked `.js`/`.mjs`); the largest file is `src/app/Pathmuncher.js` at 2,269 lines. Other modules: `BuildParser`, `ActorWriter`, `SpellBuilder`, `EquipmentBuilder`, `CompendiumMatcher`, `EvaluationActor`, `Pf2eRules`, `Seasoning`, `data/features.js`, `data/equipment.js`.
- **Approach.** It does **not** compute numbers. It maps Pathbuilder's *selections* (names) to Foundry compendium items and lets the pf2e system compute. The hard part is name matching (Pathbuilder names versus Foundry names), feat slot placement, answering `ChoiceSet`/`GrantItem` prompts from the build (including reading `abilities.breakdown` boosts and `proficiencies` to pick the same skill choices), and special cases. `EvaluationActor` builds throw-away actors to evaluate rule-element predicates before anything is written.
- **Tests.** Node unit tests (`tests/unit`, 23 files) and live-Foundry tests (`tests/foundry`, driven over Chrome DevTools protocol). `fixtures.test.js` imports each fixture and runs `compareWithBuild`, comparing ability mods, key ability, skill/save/perception ranks, lores, languages, feats and slots against the export. Each fixture has a `knownGaps` list; a new difference fails the test and so does a gap that has disappeared. The fixtures directory has 524 JSON files, including 229 under `tests/fixtures/pathbuilder/generated` (documented as one build per option of every class's subclass choice, remaster, all books, legal with no Pathbuilder warnings).
- **Lessons for us.** (1) Any engine that reproduces export numbers will meet naming mismatches and "choices the export does not record" (the README says the export leaves out most eidolon choices; several things are only in `specials`). (2) Known-gap-list testing is a workable way to grow coverage honestly. (3) The README flags dual-class support as "ropey at best".

### 3.4 Pf2eTools (`Pf2eToolsOrg/Pf2eTools`)

- MIT, active (last push 2026-10-25). A reference and data site (`classes.html`, `feats.html`, `spells.html`, ...). **No character builder**: the root page list and `js/` listing contain only `items-runebuilder.js` and `bestiary-encounterbuilder.js` as "builders". The README says it aims at a 1:1 copy of official data. Its value to us is as a structured data source (JSON for classes, feats and spells); data licensing is separate from the MIT code and was **not verified**.

### 3.5 Smaller OSS projects

GitHub searches ("pathfinder 2e character builder", "pf2e character sheet") returned only small, mostly inactive or unlicensed projects, for example `n1xx1/pathfinder-character-builder` (TypeScript, no licence, last push 2025-08), `TehRiehlDeal/teh-riehl-character-builder` (Svelte, Apache-2.0, created and last pushed January 2026, README is still the Svelte template), `maduin/pf2e-builder` (2020). I did not read their engines; none looked like a credible reference compared with the three above. `takaqiao/pf2e-character-audit` (Foundry module, licence "NOASSERTION", pushed 2026-10-09) advertises prerequisite and build-completeness validation across 24 classes; it is a legality checker rather than a calculator, and I did not read its code (**unverified claims**).

Pathbuilder itself is closed source (not checked against a primary statement), so its engine cannot be read; only its export can be observed.

## 4. Architecture comparison

| | Wanderer's Guide | Foundry pf2e | Pathmuncher |
|---|---|---|---|
| Role | Builder + sheet | Sheet/play engine (builder via item drops) | Importer only |
| Character stored as | selections map (`_select_uuid` to value) plus embedded chosen content | embedded items plus `build.attributes.boosts` and skill ranks, with grant-provenance flags | n/a (writes Foundry actors) |
| Computed numbers | recomputed; cached in `meta_data.calculated_stats` | recomputed every data-prep | delegated to Foundry |
| Rules encoding | operation DSL (20 types) in DB rows | rule elements (about 45 types) in item JSON | none (maps names) |
| Prerequisites | free text, heuristic runtime parse (hint) | free text, not enforced | none |
| Engine size | 9.6k lines of 106k | 11.5k rules + 32k actor + 27k item of 126k | 15k incl. tests |
| Content size | about 15k feat/feature rows, 63 classes | 30k pack files | uses Foundry's |
| Tests | ~130 node scripts, Cypress | 13 vitest files, no pipeline tests seen | unit + live-world comparison to export |
| Licence | GPL-3.0 | Apache-2.0 code, OGL/Paizo content | MIT |

## 5. Our own baseline

Measured in this repo's worktree: the existing CritCrafter read path derives numbers from Pathbuilder exports in `functions/critcrafter/` (3,707 non-test, non-data lines: `assemble.js` 432, `derived/stat.js` 133, `derived/gear.js` 200, `derived/spells.js` 124, plus pets modules up to 599) and `src/features/critcrafter/` models. So "rules-derived numbers over an export" already exists at roughly 3.7k lines for the viewer side. It computes from the export's selections and rules tables rather than trusting every export number (see the memory note "rules over Pathbuilder"). An editor engine is a superset: it must also produce the selections, not just derive from them.

Fixture provenance caveat: the Pathmuncher fixtures are real user and generated builds under the repository's MIT licence. The README notes some come from issue reports. Whether that licence covers third-party builds, and whether Paizo content in them is a concern, was **not verified**.

## 6. Effort estimate for a bounded MVP

Scope assumed (the ticket's example): remaster only, levels 1 to 10, about four classes (say Fighter, Rogue, Wizard, Cleric: one martial, one skill, one prepared caster, one divine caster), Pathbuilder-style numbers (the table in section 2), no companions or eidolons, no homebrew.

**All figures are estimates by the author of this note, not measurements.** Basis: the sizes of the engines above, the shape of the export, and our 3.7k-line viewer derivation layer as a scale reference. Units are person-weeks of one developer already familiar with PF2e and this codebase, covering code and tests but not UI.

| Component | Estimate (person-weeks) | Basis |
|---|---|---|
| Selections schema, level-up model (boost/feat/skill-increase slots by class table), serialisation | 1.5 to 3 | Foundry class item's progression fields are the template; WG's uniform selections map is simpler |
| Core derivation: attributes with partial boosts, proficiency (rank + level), saves, skills, Perception, class DC, HP, speed, AC with armor and runes, weapon attack and damage with runes and striking | 2 to 4 | The export's own numbers (section 2) are the target; our viewer already does much of this in reverse |
| Spellcasting: DC, attack, slot tables, prepared/spontaneous, focus pool, for the chosen casters | 1.5 to 3 | `perDay` in the export is the oracle |
| Content tables for four classes, ancestries, heritages, backgrounds (levels 1 to 10) | 2 to 5 | Largest unknown; depends on whether structured data can be sourced (Pf2eTools JSON, Foundry packs) and on licence review |
| Feat effects: only the feats that change numbers (for example Toughness, Canny Acumen, armor and weapon proficiency feats, spell-DC feats) | 2 to 6 | Long tail; Foundry and WG show this is where rules growth happens, and Pathmuncher's `data/features.js` (740 lines of special cases) shows the mapping tail even on import |
| Prerequisite checking beyond display (structured predicates, not text) | 1.5 to 4 | Neither WG nor Foundry enforces structurally; WG's heuristic parser is 316 lines but advisory only |
| Test oracle against exports (compare to `acTotal`, abilities, proficiencies, weapon `attack`, `perDay`) with known-gap list | 1.5 to 3 | Pathmuncher's `compareWithBuild` pattern; 229 generated fixtures if usable |

Totals (estimates): **about 12 to 28 person-weeks for full-fidelity MVP including legality**; **about 8 to 18** if prerequisite enforcement is advisory only and feat effects are limited to a curated list. Expect the upper end to be reached through content (feat effects, class tables) rather than engine code. Risk multipliers not included: reconciling disagreements with Pathbuilder where it deviates from the rules (the memory note says rules win), and keeping up with errata.

For comparison, nothing here suggests a *full* engine (all classes, all feats, levels 1 to 20) is small: Wanderer's Guide and Foundry are multi-year, multi-contributor efforts and ship 15k and 30k content records respectively.

## 7. Design options

**A. Full rules engine** (derive everything from selections plus content tables, in the style of WG or Foundry).
- Pros: real legality checks; the editor is the source of truth; no dependency on Pathbuilder's output for correctness; matches our "rules over Pathbuilder" stance.
- Cons: the estimate above (8 to 28 person-weeks) before coverage grows; content licensing and maintenance fall on us; every unmodelled feat is a silently wrong number unless unknowns are surfaced.
- Mitigation drawn from prior art: encode effects as data (rule-element or operation style) rather than code, report "unmodelled feat" explicitly, and test against exports with a known-gap list.

**B. Selections-only editor with engine-light computation.** Store selections (class, ancestry, feats by slot, boosts, skill picks, gear) and compute only the export-visible numbers (section 2) from a small set of tables; treat unmodelled effects as manual overrides or flagged.
- Pros: closest to the cost of our existing viewer derivation plus slot logic; about 4 to 10 person-weeks by the same style of estimate; keeps the export as test oracle; narrow, honest scope.
- Cons: wrong for feats with numeric effects unless curated; no real legality (display prerequisites only, as Foundry does); the escape hatch (manual override) can drift from rules.

**C. Import computed values from the Pathbuilder export and edit on top.** Keep the export's numbers and selections, apply edits as deltas.
- Pros: cheapest at start (about 2 to 5 person-weeks estimated); numbers match Pathbuilder by construction for unchanged parts.
- Cons: any edit that changes a number (a level-up, a boost, a new item) needs the engine anyway, so cost returns through the back door; export omits totals for saves, skills and spell DC and omits some choices (Pathmuncher documents this for eidolons); the export is a snapshot, so round-tripping back is not guaranteed; dependence on an undocumented export format.

**Observed pattern.** The prior art points to B as the natural start and A as the long-run direction: Pathmuncher shows importing selections is hard but tractable, and WG and Foundry show that the stored model should be selections-first with recomputation, whichever coverage is chosen. A and B share the same selections schema, so B does not preclude growing into A if the data-driven effect encoding is chosen from the start (an inference, not a measured claim).

## 8. Unverified or not examined

- Pathbuilder's own source and rules (closed; only exports were observed).
- Licence terms of the data (not code) in Pf2eTools and of Wanderer's Guide's hosted content; Paizo Community Use and ORC/OGL applicability to anything we would ship.
- Whether the Pathmuncher fixture corpus can be redistributed.
- Foundry rule-element key counts and per-class rule coverage in `packs/` (counted files, did not parse rules).
- The smaller GitHub projects' engines (listed only from metadata and READMEs).
- All effort numbers are estimates; no prototype was built to calibrate them.

## 9. Sources

- https://github.com/wanderers-guide/wanderers-guide (HEAD `f0b01b2`): `frontend/src/schemas/operations.ts`, `schemas/content.ts` (`LivingEntitySchema`, `CharacterSchema`), `process/operations/`, `process/variables/` (`prereq-detection.tsx`, `calculated-stats.ts`), `process/import/pathbuilder/`, `frontend/package.json` (`test:rules`), `frontend/scripts/pf2e-matrix.test.mjs`, `data/data.sql`, `LICENSE.txt`
- https://github.com/wanderers-guide/wanderers-guide-legacy (metadata only)
- https://github.com/foundryvtt/pf2e (HEAD `05419fa`, branch `v14-dev`): `src/module/actor/character/document.ts`, `actor/modifiers.ts`, `rules/rule-element/ae-like.ts`, `grant-item/rule-element.ts`, `item/class/data.ts`, `item/feat/data.ts`, `actor/character/feats/collection.ts`, `README.md`, `LICENSE`, `tests/`, `package.json`
- https://github.com/MrPrimate/pathmuncher (HEAD `0a049ef`): `README.md`, `src/app/*`, `tests/README.md`, `tests/foundry/lib.js` (`compareWithBuild`), `tests/fixtures/`, `LICENSE.md`
- https://github.com/Pf2eToolsOrg/Pf2eTools: root and `js/` listings, `README.md`, licence via the GitHub API
- GitHub repository search results and API metadata for the smaller projects named in 3.5
- This repo: `functions/critcrafter/`, `src/features/critcrafter/`, `docs/critcrafter/LICENCE.md`
