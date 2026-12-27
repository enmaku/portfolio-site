# CritCrafter Desktop editor — code paths landed after the #812/#814 catalogs (#765, #799, #800)

**Ticket:** [#813](https://github.com/enmaku/portfolio-site/issues/813) (wayfinder research; map [#811](https://github.com/enmaku/portfolio-site/issues/811), spec [#714](https://github.com/enmaku/portfolio-site/issues/714), decisions [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Branch:** `research/ui-sweep-open-tickets`, measured at `704c2e8f` (merges of #765 `05444adf`, #799 `0cf7735d`, #800 `704c2e8f`). **Bundle:** v44 `44-59b6f75975ee` (was v43; 8,063 records, 87 table records).

## Question

Which code paths and UI surfaces did the tickets that landed after the #812/#814 research bases add — notably **#800** (import spells), **#765** (Player Core non-multiclass archetypes) and **#799** (import gear, runes, money and variants) — that the UI sweep must cover, extending the earlier catalogs? Plus: a re-check of the remaining open tickets (#806/#807/#808) and the pending coverage list.

## Answer

None of the three added a new plan slot kind and **none added a UI component**: every new path lands on existing screens (`ImportReport`, `DifferRow`, `SpellsTab`/`SpellSections`/`CasterHead`/`SlotTableDialog`, `PlanList`/`StepDialog`/`FeatPicker`/`ChoicePanel`, `PetsTab`/`PetChoiceDialog`, Gear/Defense/Weapons/Runes, `SettingsPanel`). The catalog additions are new **branches/states/data** on those surfaces, plus one new table and one new casting archetype:

| Ticket | What it adds | Key new paths / states | Counts |
| --- | --- | --- | --- |
| **#800** import spells | First `spellCasters` reader (`engine/pathbuilder/spell-import.js` `readSpells`), called after picks are placed | New ImportReport rows: `spellslots:<key>` (differ, each rank switch), `spellguess:<key>` (guessed, opens Spells tab), `kept:…` (Unsupported, opens Spells tab), `left:<name>` (Enter again; illegal rank / duplicate); `DifferRow` `i.slots` branch (per-rank slot-modifier switch + cantrip-only caption); engine-backed **unsupported caster card** in `SpellSections.vue` (banner, read-only list, per-rank slot boxes, `SlotTableDialog`, delete-only) replacing the legacy hard-coded `unk` toy row; `Other Spells` charges item card; focus/innate tradition/attack/DC come from existing stats (`spell-dc:focus:<as>`, `spell-dc:innate:<tradition>`); Cleric font / animist apparitions answered from export evidence | 8 categories, 38 rows, 9 deltas (5 obsolete notes), 16 gaps, 10 suggested fixtures |
| **#765** Player Core archetypes | Bundle v43→v44: 8,062→8,063 records, 86→87 tables; **3 feats changed**; new `table:feat-slots-oracle` (fixes #814's Oracle gap); 13th casting archetype (Eldritch Archer); 153 pending archetype feats classified (135 `archetype-player-core` + 19 `archetype-multiclass-leftovers`) | Eldritch Archer `feat:eldritch-archer-dedication` → `class-6#tradition` `SubChoice` (4 traditions) + spontaneous `archetype:eldritch-archer` caster; Archaeologist innate spells (`feat:magical-scholastics`, `greater-magical-scholastics`); Cavalier mount pet card (`feat:cavalier-dedication` + impressive/incredible/specialized-mount); `feat:advanced-mysteries` → `granted:<home>:feat` oracle-feat `FeatPicker`; social-purview/pirate-combat-training granted feat pickers; gossip-lore / snarecrafter / scouts-speed / wrestler sheet effects | 30 feat-slot tables / 38 rows; **44 step-opening tables**; 13 casting archetypes; 40 correction files / 654 corrections; 15 gaps |
| **#799** import gear/runes/money/variants | Readers in `engine/pathbuilder/gear.js` + `variants.js`; no UI components | Unsupported gear → tickable report rows `kept:item:<name>` (`pb: 'Gear'`, block Finish until accepted; click → Gear tab); unrecognised containers work as containers (GearRow expansion, ItemDialog Contents, Move-to, Bulk) and stay after edits; ABP inferred from `build.mods` (opens ABP potency slots, `AbpBand`); PWL inferred from AC totals → `guess:proficiencyWithoutLevel` Guessed row opening Settings; runes on imported gear (active + dormant shelf); `pathbuilderNumbers` PWL fix | 23 rows (17 import/report/variant + 6 gear-surface), 8 deltas, 6 ticket re-checks, 10 pending-file rows, 10 gaps |

The open tickets **#806, #807 and #808 add no UI surfaces** — they are verification/hardening tickets, and were removed as blockers for this pass. #765, #799 and #800 are closed and in this branch's HEAD.

## Deltas and corrections to the earlier catalogs

- **#812/#814 obsolete statements (5 retired):** “no `spellCasters` reader / spellcasting import is unbuilt”, “the unsupported caster row is legacy toy data”, “#800 still open” (in `ui-sweep-code-paths.md` / `spells-pets-mechanics.md` and `ui-sweep-tables.md` / `engine-slot-sources.md` / `engine-slot-sources.json`).
- **#814's Oracle gap is fixed** by #765 (`table:feat-slots-oracle`, 13th casting archetype). #814 wrongly noted that its base `0cf7735d` includes #765 — `05444adf` is **not** an ancestor of `0cf7735d` or `8cbc1ee9`; #765 landed after both bases.
- **Counts move:** tables 86→87; feat-slot tables 29→30 / rows 37→38; step-opening tables 43→44; casting archetypes 12→13; corrections files 39→40 / corrections 651→654; FocusSpell 154 (unchanged by these tickets).
- **Pending coverage:** the **total** pending list is **675 entries** at `704c2e8f` (828 at both bases; #765 removed the 153-entry `archetype-feats.txt` group). The “19 pending” quoted in #812/#814 was the pending subset *among the 992 listed entries*; both numbers are true at different scopes. Remaining pending files: actions, backgrounds (`background:blessed`), class-features, conditions (8), creatures, familiar-abilities (4), general-and-skill-feats (`feat:arcane-sense`), other-feats (6 ancestry feats), spells.
- **Unchanged still-true notes:** custom spellcasting sources open no plan slots; focus/innate spells open no plan step; 12 slot kinds / 3 slot sources untouched; `materials.js` still has no setter or Pathbuilder reader (`readGear` ignores `mat`/`grade` — #799 did not add a material picker/reader).
- **#814's `focus-spells-*` / `runic-repertoire` corrections stand.**

## Detailed catalog — three sibling files

| File | What it covers | Size |
| --- | --- | --- |
| [ui-sweep-open-tickets/import-spells-800.md](./ui-sweep-open-tickets/import-spells-800.md) (+ `import-spells-800.json`) | #800 `readSpells`/`readCaster`/`sourceOf`/`keepCaster`/`readLists`/`readSpontaneous`/`readPrepared`/`readItems`/`fillSteps`/`compareSlots`; report rows and switches; unsupported caster card; `Other Spells`; focus/innate/cleric font/apparitions; obsolete notes; 16 gaps; suggested fixtures | 151 lines; 38 catalog rows; 42 JSON entries; 10 obsolete notes; 10 fixtures |
| [ui-sweep-open-tickets/archetypes-765.md](./ui-sweep-open-tickets/archetypes-765.md) (+ `archetypes-765.json`) | #765 catalog A (new/changed paths: Eldritch Archer, Archaeologist innate, Cavalier companion, Advanced Mysteries, social-purview, pirate-combat-training, sheet effects), B (newly classified onto existing paths: companion/familiar/breadth/apparition/advanced/devotion feats, medic, wrestler, gossip-lore, snarecrafter, scouts-speed), C (prose / no-numeric-effect); 15 gaps | 91 lines; 3 catalogs; 15 gaps |
| [ui-sweep-open-tickets/gear-import-799-recheck.md](./ui-sweep-open-tickets/gear-import-799-recheck.md) (+ `gear-import-799-recheck.json`) | #799 readers and report rows, container fallback, ABP/PWL inference, runes, PWL numbers fix; surface table; deltas; **#806/#807/#808/#809 re-check**; pending-file rows; 10 gaps | 109 lines; 23 catalog rows; 8 deltas; 6 re-checks |

## Gaps and traps the sweep must encode

- **#800:** `blendedSpells` not read; `focusPoints` not compared; `Eidolon` (6 committed fixtures, emitted by the writer) and 2020 `Focus Spells` fall through as unsupported casters; `Other Spells` not reduced by staff/wand spells; ImportReport id collision `kept:spell:<key>` for several kept spells of one source; `spellLeft` `why` unrendered and optional; spell-slot differ row title click is a no-op; cantrip-only differ branch untested; archetype success and type-mismatch paths untested; unsupported record loses `custom` in UI; legacy saved toy-caster shape may break the new `SpellSections` template; `Reading.choose` bypasses `marks`; **no Vue/browser coverage in #800**.
- **#765 (G1–G15):** Oracle test skips `Basic Mysteries`; Eldritch Archer caster appears at L6 before the tradition choice (no “tradition not chosen” label in `CasterHead`); three modifiers target selectors no sheet stat exposes (`fortitude-dc`/`reflex-dc`, `travel-speed`, `inline-dc`); `feat:improvised-critical` likely unreachable (`item:tag:improvised` never populated); `feat:stunning-appearance` alteration filtered; `feat:surprise-attack` no handler (`EphemeralEffect` unmodelled); `gossip-lore`, `social-purview`, `pirate-combat-training` lack dedicated tests; `improved-familiar-familiar-master` classification mismatch; `specialized-mount`/`additional-companion`/beastmaster trio untested; `blessed-sacrifice`/`beastmasters-trance` focus untested; multiclass leftovers generic coverage only; 9 other pending groups remain; **no browser test in #765**; Advanced Mysteries eligibility nuance.
- **#799:** `gearRows` does not copy `g.unsupported` onto editor rows (Unsupported marks may not show); `variantsFromImport` caption reachable only via a toy preset; unknown runes reported but not stored; imported containers not worn / `backpack` flag ignored; weapons never imported held; ABP has no report row; PWL does not set the Pathbuilder untrained penalty; `readGear` ignores `mat`/`grade`.
- **#806/#807/#808 re-check when they land:** #806 — verify pending list empty and removed, re-import fixture report rows; #807 — export round-trip/losses including #799 write-back, #679/#688 if still open; #808 — WCAG/keyboard coverage of new report rows, Settings toggles, container expansion, dormant rune shelf, `AbpBand`; #809 — owner sign-off.

## What this means for the sweep spec

The catalogs (#812 code paths, #814 tables/sources, #813 deltas) are now complete for the sweep: three passes cover every rule-element entry, table row, correction, engine slot source and the later-landing import/archetype code. Encode the traps above as explicit sweep checks; nothing here needs further research.

## Files

- `docs/research/ui-sweep-open-tickets.md` — this synthesis.
- `docs/research/ui-sweep-open-tickets/import-spells-800.md` / `.json`
- `docs/research/ui-sweep-open-tickets/archetypes-765.md` / `.json`
- `docs/research/ui-sweep-open-tickets/gear-import-799-recheck.md` / `.json`
- Related: #812 `docs/research/ui-sweep-code-paths.md` on `research/ui-sweep-code-paths`; #814 `docs/research/ui-sweep-tables.md` on `research/ui-sweep-tables`.
