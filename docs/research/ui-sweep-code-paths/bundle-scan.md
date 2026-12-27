# Bundle scan — every boundary entry that opens a choice or grant

The committed CritCrafter rules bundle (v43, Foundry sha `909e0d08`) holds 7899 entries once alias and roll-table records are set aside (7600 ORC, 299 OGL); 992 of them carry a rule that opens a further UI choice or a grant — 463 entries with 597 `ChoiceSet` rules, 610 entries with 762 `GrantItem` rules, 3 `SkillIncrease` features, 8 entries with a language step and 107 whose text promises a "trained instead" skill step. 880 of the 992 open a step of their own; the rest hand out features with no rule element (104 entries read `system.items`, 82 of them with no other step) or only react to a choice made elsewhere (30: 29 read a choice flag nothing in the bundle sets, 1 another entry's choice). 130 entries land on a granted entry that has a choice of its own, so one pick leads to another step under it. Only five of the engine's 36 modelled rule kinds have a `walk` handler (`ChoiceSet`, `GrantItem`, `RollOption`, `SkillIncrease`, `Deity`); the only keys present in the bundle that the engine ignores are the read-at-the-table ones (`Note`, `AdjustDegreeOfSuccess`, `Aura`, `TokenLight`, `EphemeralEffect`, `RollTwice`, `SubstituteRoll`, `LoseHitPoints`), and one choice shape is skipped by design — a `RollOption` carrying `suboptions` (196 entries) never opens a step, which leaves 3 entries offering a skill choice in Foundry that the editor does not ask for. Nothing in the boundary is unreachable statically: the 528 entries no path reaches are 492 creatures and 36 conditions, neither of which a character is built from.

Sources: `public/critcrafter/rules/manifest.json`; `src/features/critcrafter/engine/rules/elements/index.js`; the scan below (`scan-bundle.mjs`, data in `bundle-scan.json`). Ticket #812, spec #714, decision map #639.

## What the engine handles

`src/features/critcrafter/engine/rules/elements/index.js` registers 36 modelled keys (`HANDLERS`, with `NUMERIC` from `numeric.js`); `WALK` keeps only those whose module defines `walk({ build, inst, rule })`. A key with no handler is recorded in `unmodelled` (`index.js` header comment; `numbers/actor.js` line `for (const { inst, rule } of work) if (!isModelled(rule.key)) actor.skip(inst, rule.key)`).

| Key group | Count of keys | Opens UI? | Where |
| --- | --- | --- | --- |
| modelled, with `walk` | 5 (`ChoiceSet`, `GrantItem`, `RollOption`, `SkillIncrease`, `Deity`) | yes — slots, granted entries, roll options | `rules/elements/{choiceSet,grantItem,rollOption,skillIncrease,deity}.js` |
| modelled, `apply` only | 31 (`FlatModifier`, `ItemAlteration`, `ActiveEffectLike`, `InnateSpell`, `FocusSpell`, `Resistance`, …) | no step; numbers only | `rules/elements/*.js` via `APPLY` |
| present in the bundle, unmodelled | 8 (`Note` 330 rules, `AdjustDegreeOfSuccess` 173, `Aura` 29, `TokenLight` 25, `EphemeralEffect` 7, `RollTwice` 4, `SubstituteRoll` 2, `LoseHitPoints` 1) | no — read at the table | same set as `PLAY` in `scripts/critcrafter-coverage-lib.mjs` |
| `RollOption` with `suboptions` | 196 entries, 226 rules (222 fixed lists, 4 `config`) | no — skipped before it can open anything | `rules/elements/rollOption.js` first line of `walk`; the 119 entries with nothing else are in `engineSkippedChoices` in `bundle-scan.json` |

Named choice lists `choiceSet.js` can render without the character: `skills`, `specificLore`, `weaponGroups`, `creatureTraits`, `baseWeaponTypes`, `damageTypes`, `magicTraditions`, `saves` (`CONFIG` in `choiceSet.js`).

## Counts

### Per category

`listed` = entries the scan lists; `ChoiceSet` = entries with at least one choice rule; `choice`/`grant slot` = entries with a plain choice / a choice that holds a granted entry; `GrantItem` = entries with a grant; `data` = entries handing out features through `system.items`.

| Category | In bundle | Listed | ChoiceSet | choice | grant slot | GrantItem | data grant |
| --- | --- | --- | --- | --- | --- | --- | --- |
| feat | 3467 | 477 | 262 | 189 | 84 | 303 | 0 |
| classFeature | 782 | 276 | 133 | 75 | 65 | 226 | 0 |
| heritage | 248 | 85 | 25 | 22 | 3 | 56 | 0 |
| background | 63 | 62 | 22 | 22 | 0 | 9 | 52 |
| ancestry | 38 | 24 | 2 | 2 | 0 | 2 | 22 |
| class | 29 | 29 | 3 | 3 | 0 | 0 | 29 |
| equipment | 1291 | 15 | 7 | 7 | 0 | 3 | 1 |
| condition | 43 | 8 | 0 | 0 | 0 | 8 | 0 |
| ancestryFeature | 33 | 7 | 4 | 4 | 0 | 3 | 0 |
| familiarAbility | 55 | 4 | 4 | 4 | 0 | 0 | 0 |
| action | 355 | 4 | 1 | 1 | 0 | 0 | 0 |
| spell | 1003 | 1 | 0 | 0 | 0 | 0 | 0 |
| creature | 492 | 0 | 0 | 0 | 0 | 0 | 0 |

By licence the listed entries are 945 ORC and 47 OGL; 980 are `remaster: true`, 12 not.

### Per rule kind (entries with at least one rule of the kind)

`W` = modelled and walked, `M` = modelled, numbers only, `–` = present but unmodelled.

| Rule kind | Entries | Engine |
| --- | --- | --- |
| FlatModifier | 677 | M |
| ItemAlteration | 647 | M |
| GrantItem | 610 | W |
| ActiveEffectLike | 601 | M |
| RollOption | 552 | W |
| ChoiceSet | 463 | W |
| Note | 240 | – |
| InnateSpell | 208 | M |
| AdjustDegreeOfSuccess | 157 | – |
| FocusSpell | 146 | M |
| Resistance | 109 | M |
| AdjustModifier | 106 | M |
| DamageDice | 94 | M |
| BaseSpeed | 89 | M |
| Strike | 76 | M |
| CriticalSpecialization | 59 | M |
| Sense | 50 | M |
| MartialProficiency | 49 | M |
| DamageAlteration | 46 | M |
| AdjustStrike | 41 | M |
| ActorTraits | 30 | M |
| Aura | 29 | – |
| TokenLight | 22 | – |
| CraftingAbility | 18 | M |
| CreatureSize | 18 | M |
| Apparition | 14 | M |
| Weakness | 12 | M |
| Immunity | 11 | M |
| DexterityModifierCap | 9 | M |
| EphemeralEffect | 7 | – |
| InnateTradition | 7 | M |
| MultipleAttackPenalty | 5 | M |
| SpecialResource | 4 | M |
| RollTwice | 4 | – |
| SpecialStatistic | 3 | M |
| SkillIncrease | 3 | W |
| TempHP | 2 | M |
| SubstituteRoll | 2 | – |
| NaturalArmor | 2 | M |
| LoseHitPoints | 1 | – |
| FastHealing | 1 | M |
| SplinterFaith | 1 | M |
| AncestryBoostSwap | 1 | M |

### Choice shapes (597 `ChoiceSet` rules)

`listed` (array of options) 229; `filter` (a catalogue pool, `itemType`) 213; `config:*` 79 (`skills` 42, `specificLore` 30, `weaponGroups` 3, `creatureTraits` 2, `baseWeaponTypes` 2, `damageTypes` 1, `magicTraditions` 1, `saves` 1); `data-path` 54; `owned-items` 19.

- 524 choices are listable from the bundle alone; 73 need the character's own data — 54 `data-path` (13 distinct pools, e.g. `flags.system.exemplar.ikons` 27, `flags.system.psychic.dedication.psiCantrips` 7, `flags.system.kineticist.elements` 5, `system.details.deities.domains` 3) and 19 `owned-items` (the gear the character carries).
- 59 entries have *only* such choices (36 feats, 23 class features); each is filled by features the same character has (`ActiveEffectLike` writes those flag paths) or, for the domain choices, by the `Deity` element (`deities.js` sets `system.details.deities`).
- 108 choices carry their own predicate, 107 set a roll option, 30 allow a typed value (`allowCustom`), 6 have option predicates that read an earlier answer (`optionsGatedByChoice`).

### Grants (762 `GrantItem` rules on 610 entries)

573 name a fixed entry; 189 are templated (`{item|flags.system.rulesSelections.<flag>}`) and grant whatever a choice of the same entry answered. All 573 fixed targets resolve inside the bundle (0 missing). 163 carry a predicate (137 of the fixed ones; 4 mention `self:level`), 68 preset a choice of the granted entry (`preselectChoices`), and 103 fixed grants land on an entry that has a choice of its own.

## Patterns

An entry can carry several. Counts are entries, not rules.

| Pattern | Entries | What happens | Surface |
| --- | --- | --- | --- |
| `choice` | 329 | a step inside the entry | SubChoice |
| `grant-slot` | 152 | the entry's choice holds the entry it grants | FeatPicker |
| `grant` | 466 | a fixed entry is added (no pick) | granted row; deeper steps if it has choices |
| `grant-dynamic` | 164 | the answer to a choice is what gets granted | FeatPicker + granted entry |
| `nested-choice` | 130 | a granted entry (rule or `system.items`) has a choice of its own | a second step under it |
| `grant-chain` | 25 | a grant leads to another grant | several granted rows |
| `data-grant` | 104 | `system.items` hands out features with no rule element | rows appear without a pick |
| `trained-instead` | 107 | "already trained" text + a fixed training | SkillList, only when the skill is already trained |
| `choice-gated-follow-ups` | 409 | other rules of the entry read its answer (`rulesSelections`) | none of its own |
| `language-step` | 8 | `system.subfeatures.languages.slots` | LangPicker |
| `unwritten-choice-flag` | 30 | reads a `rulesSelections` flag no `ChoiceSet` in the bundle sets | none |
| `gated-by-another-entrys-choice` | 1 | reacts to a choice another entry makes | none |
| `skill-increase` | 3 | `SkillIncrease` rule | SkillList |

### 1. Choice inside the entry (329 entries, 420 plain `ChoiceSet` rules)

The entry opens its own step; the answer is kept in the entry (`choiceSet.js` `flagOf`, slot id `<home>#<flag>`, kind `choice`, shown as `sub` by `editor/store/slots.js`, rendered by `ChoicePanel` → `SubChoice`).

| Entry | Category | Choice(s) |
| --- | --- | --- |
| `classFeature:bloodline-genie` | classFeature | `genie`, listed |
| `classFeature:elemental-instinct` | classFeature | `elementalInstinctElement`, `elementalInstinctDamage`, both listed |
| `ancestryFeature:animal-attack` | ancestryFeature | `animalAttack`, listed |
| `feat:elemental-evolution` | feat | `damage`, listed |
| `feat:natural-magnetism` | feat | `swap`, listed, predicate `feat:gildedsoul` |
| `familiarAbility:skilled` | familiarAbility | `skill`, listed |
| `classFeature:gate-junction` | classFeature | 8 choices: `junction` listed, 6 `config:skills`, and `element` read from `flags.system.kineticist.elements` |

### 2. A choice that holds the granted entry (152 entries)

When a `GrantItem` of the same entry names the choice's flag in its template, `choiceSet.js` makes the slot the answer's home: id `granted:<home>`, kind `feat` when the entry granted is a feat, else `pick` (its `granted()` reads the filter: `item:category:*`, `item:trait:general|skill|archetype`, or `itemType`). `StepDialog` sends both kinds to `FeatPicker`.

| Entry | Choice kind | Granted |
| --- | --- | --- |
| `classFeature:tactics` | `pick` (feature, 5 slots, 3 gated on `class:commander`) | the chosen tactic |
| `classFeature:air-gate` | `feat` (`impulseOne` predicate `class:kineticist`; `impulseTwo` `kinetic-gate:initial:single-gate`) | the chosen impulse |
| `classFeature:eldritch-trickster` | `pick` (feature) | the dedication feat |
| `classFeature:deity-cleric` | `pick` (deity, filter `item:category:deity`) | the chosen deity entry |
| `feat:pirate-combat-training` | `feat` | the chosen feat |
| `feat:social-purview` | `feat` | the chosen feat |

### 3. Fixed grant, no pick (466 entries, 573 rules)

The granted entry appears as a row under the granter (`grantItem.js` → `build.add`, home `granted:<home>:<slug>`); if the target has a choice, a second step follows (see 4). A predicate that doesn't hold yet defers the grant: `grantItem.js` pushes it to `build.later` and `build/sources/later.js` retries it at each later level, handing it out at the level the predicate first holds.

| Entry | Grants |
| --- | --- |
| `classFeature:alchemy` | 5: `feat:alchemical-crafting`, `classFeature:formula-book`, `advanced-alchemy`, `versatile-vials`, `quick-alchemy` |
| `feat:champions-reaction` | 7 actions, each predicate-gated on the cause chosen |
| `heritage:ambitious-human` | 5 feats, four of them predicate-gated |
| `condition:dying` | `condition:unconscious` (a chain; set in play, not built) |
| `classFeature:extract-element` (OGL) | `action:extract-element` |

### 4. Templated grant — the answer decides (164 entries, 189 rules)

| Entry | Template target |
| --- | --- |
| `classFeature:deity-cleric` | deity chosen, then granted (`{item|flags.system.rulesSelections.deity}`) |
| `classFeature:air-gate` | each impulse chosen is granted |
| `feat:kobold-breath` | `{…draconicBenefactor}` → `ancestryFeature:draconic-benefactor` |
| `classFeature:second-adept` | thaumaturge implement read from `flags.system.thaumaturge.adeptChoices` and granted |

### 5. Nested choice and grant chains (130 and 25 entries)

| Entry | Why nested |
| --- | --- |
| `class:alchemist` | `system.items` gives 19 features: `classFeature:research-field` (1st) has a grant-slot choice, and `field-discovery`, `advanced-vials`, `greater-field-discovery` grant their answer too |
| `class:kineticist` | `system.items` gives 23 features, 8 of them choice/grant-bearing (`classFeature:kinetic-gate`, the four threshold features, …) |
| `ancestry:dwarf` | `system.items` → `ancestryFeature:clan-dagger`, which chooses a clan weapon and grants it |
| `feat:woodworker` | grants `feat:specialty-crafting` with `preselectChoices.specialtyCrafting` |
| `feat:kobold-breath` | grants an ancestryFeature with a choice |
| `classFeature:gates-threshold` | grants `classFeature:gate-junction` (itself choice-bearing) |

68 grants preset the granted entry's choice, so that choice never reaches the UI (e.g. `background:farmhand` grants Assurance with `assurance: athletics`).

### 6. Features handed out with no rule element (104 entries)

`build/handOut.js` for ancestries and backgrounds at 1st level, `build/sources/origin.js` `features()` for a class's features level by level, both reading `system.items`. All 29 classes do this, 22 of 38 ancestries, 52 of 63 backgrounds, and one equipment entry (`equipment:adventurers-pack`).

| Entry | Items | Levels |
| --- | --- | --- |
| `class:alchemist` | 19 | 1–19 |
| `ancestry:dwarf` | 1 (`ancestryFeature:clan-dagger`) | 1 |
| `background:acolyte` | 1 (`feat:student-of-the-canon`) | 1 |

### 7. "Trained instead" skill step (107 entries, conditional)

`build/overlap.js` gives a slot `granted:<home>:trained` when the entry's text matches `/already (be )?trained|would (automatically )?become trained/i`, it trains a skill by its own data, and the character already has that skill. The entry-level slot never appears at 1st level (`overlapSlot` returns when `build.level === 1`); a dedication's granted feature can add one at any level (`grantedOverlapSlot`).

| Entry | Skill it trains |
| --- | --- |
| `classFeature:the-brave` | athletics |
| `feat:magus-dedication` | arcana |
| `feat:kineticist-dedication` | nature, plus a second choice (`otherSkill`) when nature is already trained |

### 8. Language step (8 entries)

`system.subfeatures.languages.slots` > 0 → `languageSlot()` in `build/sources/languages.js` → LangPicker.

| Entry | Slots |
| --- | --- |
| `feat:multilingual` | 2 |
| `feat:tangle-tongues-wit` | 2 |
| `feat:officers-education`, `feat:settlement-scholastics` | 1 each |
| `classFeature:construct-eidolon`, `elemental-eidolon`, `anger-phantom-eidolon`, `devotion-phantom-eidolon` | 1 each |

### 9. Skill increase (3 entries)

`SkillIncrease` is hand-authored (`rules/elements/skillIncrease.js`); `build/sources/skills.js` adds a `skill` slot at each level the rule names.

`classFeature:stylish-tricks`, `classFeature:thaumaturgic-expertise`, `classFeature:thaumaturgic-mastery`.

### 10. Reads a choice nothing in the bundle sets (30 entries)

No step of their own; a rule interpolates `rulesSelections.<flag>` that no `ChoiceSet` of the entry (or of any entry) defines. Examples: `feat:oath-of-the-defender` (`oathOfTheDefender`), `spell:qi-blast` (`heavensThunder`), `heritage:firefly-sprite` (`fireflySpriteLit`), `feat:impossible-riposte` (`impossibleRiposte`). These are choices Foundry makes outside a `ChoiceSet` — mostly a `RollOption` with `suboptions` (see Limitations) — so the engine leaves the rule's answer unknown and the effect situational. A sweep should treat them as "no step expected", not as a missing screen.

One entry, `feat:planar-resilience`, reads a flag another entry's `ChoiceSet` does define.

## Tables that open steps

Roll tables are not entries; 46 of the 86 do add steps:

| Tables | Count | What they add |
| --- | --- | --- |
| `table:feat-slots-*` | 29 (27 ORC, 2 OGL) | a FeatPicker slot per row, keyed `from` (a class or one of its features) with `trait`, `maxLevel`, `only`/`not`/`also`, or a daily slot (`daily: true`) — `build/sources/granted.js`, `featSlot()` |
| `table:spellcasting-*` | 14 | SpellLearn slots per level for each class caster and the archetype table — `build/sources/spells.js`, `casting/casters.js` |
| `table:apparitions` | 1 | attunement picks and the primary apparition — `build/sources/attunement.js` |
| `table:tactics-commander` | 1 | prepared tactic picks — `build/sources/tactics.js` |
| `table:light-mortar` | 1 | inventor modification picks — `build/sources/lightMortar.js` |

The other 40 tables are data for a pick, not steps: `table:prerequisites-*` (22), `table:focus-spells-*` (2), `table:formulas-*` (4), `table:take-levels-*` (5), `table:critical-specializations*` (2), `table:deities` (20 rows turned into `deity` entries, the pool of the cleric/champion choice, `engine/deities.js`), `table:runesmith-runes`, `table:runic-repertoire`, `table:key-attributes-eldritch-trickster`, `table:thralls-necromancer`.

Slot sources keyed to fixed entry ids in engine code (not visible in the bundle data): `classFeature:blessed-armament` (two daily choices, `build/sources/armament.js`); `classFeature:light-mortar-innovation` with `classFeature:weapon-innovation`, `breakthrough-innovation`, `revolutionary-innovation` and `feat:manifold-modifications` (`build/sources/lightMortar.js`, `dualForm.js`); the animist's attunement picks, which start from the apparition features named by `table:apparitions` (`build/sources/attunement.js`); the GM Core variants (`build/sources/variants.js`, `abp.js`, `runes.js`).

## Reachability and gaps

Starting from what the player picks directly (ancestry, heritage, background, class, any feat slot, spells, gear, familiar abilities) and following `system.items` edges plus fixed grants plus templated grants (conservatively: any entry of the choice's item type), every entry the boundary uses to build a character is reachable. The 528 left over are 492 creatures and 36 conditions.

- Creatures are read only for their traits, as options of a `creatureTraits` choice (`rulebook.js` `creatureTraits`); they are never put on a character.
- Conditions are set in play (`editor/conditions/`, `CondPicker.vue`), not chosen while building; the 8 that grant another condition (`condition:dying` → `unconscious`) do so there.
- 368 entries are grant targets; 322 of them open no step of their own, so a sweep reaches them only through the granter.

## Coverage classification of the listed entries

`scripts/critcrafter-hand-authored/coverage/` classifies every entry as engine-modelled, no-numeric-effect or prose (spec #714); `checkCoverage` in `scripts/critcrafter-coverage-lib.mjs` requires each entry to be auto-modelled, classified by hand or pending; those three sets are exhaustive, so an id in neither written list is one the engine models automatically — 1596 entries.

| Class | Listed entries | In bundle |
| --- | --- | --- |
| modelled (automatic) | 627 | 1596 |
| modelled (by hand) | 322 | 1497 |
| no-numeric-effect | 17 | 1726 |
| prose | 7 | 2252 |
| pending | 19 | 828 |

The 19 pending ones include 8 conditions, 4 familiar abilities, 4 archetype feats, `background:blessed`, 2 actions. A `prose` or `no-numeric-effect` class means the entry's *numbers* are not modelled — not that its choice is missing: `feat:extract-vow-of-nonviolence` is prose and still opens a choice, because `ChoiceSet` alone is "idle" to `automaticallyModelled`.

## Methodology

1. `node docs/research/ui-sweep-code-paths/scan-bundle.mjs` (from the worktree root) reads `public/critcrafter/rules/manifest.json`, skips `alias` (77 records: 74 ORC, 3 OGL — id/name redirects for Pathbuilder import, `{from, to, kind}`, no rules) and `table` (86 records — scanned separately), and records every entry of the other 13 categories.
2. Modelled keys are parsed out of `rules/elements/index.js` (`HANDLERS`) and `numeric.js` (`NUMERIC`); which have a `walk` is read from each module's own file; the named choice lists from `CONFIG` in `choiceSet.js`.
3. `ChoiceSet` rules are read as `choiceSet.js` reads them: the flag (`flagOf`), whether a `GrantItem` of the entry names that flag in its template (`isGrant`), what the slot holds (`granted()`), and whether the options are listable without the character (`listable()`).
4. `GrantItem` rules are resolved, templated ones marked dynamic, and each fixed target followed up to `DEPTH` (8, `grantItem.js`).
5. `system.items`, `system.subfeatures.languages.slots`, `SkillIncrease` and the `overlap.js` text test are read as their consumers read them (`build/handOut.js`, `build/sources/origin.js`, `build/sources/languages.js`, `build/sources/skills.js`, `build/overlap.js`).
6. Coverage classes come from `scripts/critcrafter-hand-authored/coverage/classified/*.json` and `pending/*.txt`.

One-off cross-check, not shipped: each of the 992 entries was put on an empty 20th-level build the way `scripts/critcrafter-coverage-lib.mjs` `automaticallyModelled` does (`new View(character, book)`, `build.add(entry, { home, phase })`). Result: every slot the engine opened was one the scan predicted (the 7 that looked extra were the language steps, which the scan does predict); every fixed grant without a predicate was added (0 unexplained); the 83 not added all carry a predicate, matching the `build.later` deferral; 75 entries had a choice but no slot in isolation — 40 because the options need data another entry fills (`build.unmodelled` records `ChoiceSet <flag>`), 35 because the choice's own predicate names its class or feature context.

## Limitations

- The scan lists rule data, not realized steps. A step appears only when the entry is in play and its predicate holds; 108 choices and 163 grants carry predicates.
- `trained-instead` (107) and `owned-items` (19) depend on the character: whether the skill is already trained, or what is in the pack.
- 73 choices need character data to list (54 `data-path`, 19 `owned-items`); 59 entries have no bundle-listable choice at all. Their steps appear after the feature that fills the path is in play — for domain choices, after a deity is picked.
- Reachability resolves templated grants conservatively (any entry of the item type), so it cannot prove that a specific feat is offered by a specific choice; predicates narrow every real list.
- Pattern labels `data-grant`, `grant-chain`, `unwritten-choice-flag` and `gated-by-another-entrys-choice` are the scan's reading of engine code and data, not rules wording.
- `RollOption` with `suboptions` is counted but never listed as a step: the engine skips it (`rollOption.js`), so it opens nothing. 119 entries have no other choice rule; the 4 `config`-based rules (3 entries: `feat:ancestral-longevity`, `feat:expert-longevity`, `classFeature:initiate-benefit-tome`) would offer a skill choice if it were modelled.
- `trust the pinned Foundry data as shipped`: hand-authored corrections are merged into the bundle at build time (`scripts/critcrafter-hand-authored-lib.mjs`), so some choice rules exist only because of them (e.g. `feat:adapted-cantrip`'s tradition and cantrip choices come from `corrections/ancestry-spells-and-choices-orc.json`).
- The 12 entries with `remaster: false` are carried for a boundary reason (`scripts/critcrafter-hand-authored/boundary.json`), not because Foundry calls them remastered; they are scanned like the rest.

## Files

- `docs/research/ui-sweep-code-paths/scan-bundle.mjs` — the scan (reproducible; `node` from the worktree root, no dependencies).
- `docs/research/ui-sweep-code-paths/bundle-scan.json` — every listed entry with `id`, `name`, `category`, `license`, `level`, `ruleKinds`, `unmodelledKinds`, `coverage`, `patterns`, `surfaces`, `choices[]` (flag, prompt, shape, predicate, listable, slot kind, surface), `grants[]` (uuid, dynamic, target, target category, predicate, preselect, target choices), `dataGrants[]`, `rollOptionSubchoices[]`, `choiceFlagsUsed`/`choiceFlagsFromElsewhere`/`choiceFlagsNeverSet`, `languageSlots`, `trainedInstead`, plus `grantTargets`, `engineSkippedChoices`, `tables`, `perCategory`, `perPattern`, `perSurface`, `ruleKindCounts`, `coverageCrossTab`, `unreachableByCategory`.

## Citations

- Rules data: `public/critcrafter/rules/manifest.json` (bundle `43-7d22c25a502f`, version 43, Foundry `909e0d084efa09a58c66da24c75f85d2fcc7ced1`), `public/critcrafter/rules/orc/*.json`, `public/critcrafter/rules/ogl/*.json`.
- Rule elements: `src/features/critcrafter/engine/rules/elements/index.js`, `numeric.js`, `choiceSet.js`, `grantItem.js`, `rollOption.js`, `skillIncrease.js`, `deity.js`, `activeEffectLike.js`.
- Build: `src/features/critcrafter/engine/build/build.js`, `entries.js`, `handOut.js`, `overlap.js`, `sources/index.js`, `sources/{origin,granted,later,skills,languages,spells,tactics,attunement,lightMortar,armament,dualForm,variants,abp,runes}.js`.
- Reading the tables: `src/features/critcrafter/engine/rulebook.js`, `engine/deities.js`, `engine/runesmith.js`, `engine/thralls.js`, `engine/casting/casters.js`.
- UI: `src/features/critcrafter/editor/plan/StepDialog.vue` (panel per slot kind), `editor/store/slots.js` (`KIND`), `editor/plan/{FeatPicker,ChoicePanel,SubChoice,PickerModal,SkillList,LangPicker,SpellLearn,RuneLearn,DetailsForm,BoostGroups,UnsupportedPanel}.vue`.
- Hand-authored layer: `scripts/critcrafter-hand-authored-lib.mjs`, `scripts/critcrafter-hand-authored/boundary.json`, `tables/*.json`, `corrections/*.json`; coverage in `scripts/critcrafter-hand-authored/coverage/` with `scripts/critcrafter-coverage-lib.mjs` (`KINDS`, `PLAY`, `checkCoverage`).
- Issues: #812 (this question), #714 (CritCrafter Desktop spec), #639 (decision map), #649, #671, #665 (content boundary), #728 (rule elements that only put numbers on the sheet, cited in `numeric.js`), #664 and #669 (step dialog and its panels, cited in `StepDialog.vue` / `ChoicePanel.vue`), #797 (`UnsupportedPanel`, cited in `StepDialog.vue`).
