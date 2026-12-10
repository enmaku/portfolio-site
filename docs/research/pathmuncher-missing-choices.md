# How Pathmuncher handles choices its source data lacks

Research for ticket #641 (Pets map #621). Question: what is "the Pathmuncher approach" to detecting missing choices, asking the user, and storing the answers?

**Sources.** All claims come from the Pathmuncher repo `MrPrimate/pathmuncher`, read at `main` commit `0a049efcd20c4eb875d3ef57e27d24cc21a795bb` (2026-12-09, version 2.1.0 "Next up"). Links below point at `main` and may drift. Behaviour was read from source only. **Nothing was run**, and there is no Foundry instance here. Pathbuilder's side of the export format is not documented by Pathmuncher; claims about it are inferred from what the code reads.

- Repo: https://github.com/MrPrimate/pathmuncher
- README: https://github.com/MrPrimate/pathmuncher/blob/main/README.md
- CHANGELOG: https://github.com/MrPrimate/pathmuncher/blob/main/CHANGELOG.md
- Licence: https://github.com/MrPrimate/pathmuncher/blob/main/LICENSE.md (MIT, copyright 2023 Jack Holloway)

## Short answer

Pathmuncher does not ask about "choices the export lacks" in general. It asks about choices **the target system (PF2e on Foundry) makes an item ask for**, which the build cannot settle by its own rules. The trigger is Foundry item data (`ChoiceSet` rule elements), not a list of known-missing Pathbuilder fields. For pets, the model that matches the ticket is the **eidolon / animal-companion path** (defaults, "check these" list, editor window, answers kept on the actor), not the familiar path.

## 1. Detection

Source: [`src/app/Pathmuncher.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/Pathmuncher.js): `#evaluateChoices`, `#deferChoice`, `#answerFromBuildState`.

For each item it creates, Pathmuncher reads the item's PF2e `ChoiceSet` rules and tries answers in a fixed order:

1. Match the build's own feats/specials against the offered options (`#featureChoiceMatch`, `#featureChoiceMatchNoUUID`).
2. `#answerFromBuildState`: derive an answer from the build's proficiencies, cause/sanctification, carried inventory, then **the last import's stored answer** for the same choice.
3. `#deferChoice`: if still unanswered, there are at least two options and all values are strings, the choice is queued in `unansweredChoices` to ask the user. Choices read by other rules later (`UNDEFERRED_CHOICE_FLAGS`) are not asked.
4. If the build recorded an option the system does not offer (for example "Lore: Piloting" on Assurance), it is not asked. It is listed in the import notes and left to the system's own prompt (`#unofferedBuildChoice`).

Items that match nothing go to a `bad` list, which becomes the post-import report ([`ImportReport.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/ImportReport.js)). Missing class/ancestry/heritage/background items trigger a separate "drop in your own" question (`resolveMissingCore`, Pathmuncher.js ~L2219).

`askChoice(...)` (Pathmuncher.js ~L1127) handles questions of Pathmuncher's own that no item rule asks, with a caller-supplied stable `key`, options and `apply` callback. Example from CHANGELOG 2.0.1: which tradition a "your main casting tradition" focus spell is of, asked when the character has no spellcasting class.

## 2. What it asks and in what UI

Source: [`UnansweredChoicesDialog.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/UnansweredChoicesDialog.js).

- **One batched dialog, shown before the actor is changed** (Foundry `DialogV2`, 640px). Each unanswered choice is a group of radio "tiles", with the item's name/icon, what granted it, level/category/traits, the Pathbuilder slot, an enriched description, and a hover tooltip per option. Groups with more than 12 options get a filter box. A choice can be left blank (the system then asks during import). Cancel aborts the import.
- It tells the user which options other copies of the same feat already took (a second Assurance cannot repeat a skill).
- Other dialogs: deity conflict ([`DeityConflictDialog.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/DeityConflictDialog.js)), ammunition sharing (asked every time), companion-to-actor picker, and the **eidolon builder** (section 5).
- Afterwards a report dialog lists what did not match, grouped by kind, including "choices to check" that were guessed.

## 3. What is stored, where, and whether it survives a re-import

Source: [`ImportMemory.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/ImportMemory.js).

- **Storage is a Foundry actor flag**, `flags.pathmuncher.lastImport`, on the imported actor. It holds `pathbuilderId`, `importedAt`, `moduleVersion`, the full `source` build JSON, the `report`, and `answers` (`choices`, `deity`, `core`, `keep`).
- It is **not** localStorage and not module settings. It lives in the world database with the actor, so it is shared by anyone with that actor and survives browser changes. The flag is replaced whole on each successful import (delete, then set), so stale answers do not linger. It is written only after a successful import.
- **Answer keys are structural, not random:** `#openChoiceKey` builds `"<granter type:slug>>:<item slug>#<choice flag>"`, with `@N` appended for a second copy (example in the source: `background:raised-by-belief>assurance#assurance`). An answer is reused only if that key reappears **and the stored value is still one of the offered options** (`#lastImportAnswer`). Otherwise it is ignored and the question is asked again.
- Re-imports: CHANGELOG 2.0.0 says "Re-imports remember your answers and only ask new questions." Reuse is a `reuse` option passed to `ImportMemory.options(...)`; I did not trace the UI that sets it.
- Answers given by the system's own prompt are also captured, by reading `rulesSelections` back off the created items (`#choiceAnswers`).
- Companions: the master actor holds `flags.pathmuncher.companions.<key>` (companion actor UUID) and the companion holds `flags.pathmuncher.master`. Keys look like `animal-companion-0` (type slug plus index among pets of that type) ([`BFFBuilder.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/BFFBuilder.js) ~L101-110, L484).

## 4. Name matching and drift

Sources: [`CompendiumMatcher.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/CompendiumMatcher.js), [`src/data/features.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/data/features.js) (about 680 lines), [`src/data/equipment.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/data/equipment.js).

- Matching is **slug-based exact match**, not fuzzy. The Foundry name and the Pathbuilder name are both sluggified (PF2e system `sluggify`) and looked up in a per-pack slug map; the first hit in pack order wins. Optional filters (type, level and so on) narrow it.
- Drift is handled by a **hand-maintained lookup table plus regex rules**: prefix/suffix strippers (`POSTFIX_PB_REMOVALS`, e.g. "Bloodline: Draconic (Divine)" to "Bloodline: Draconic"), and explicit rename maps in `features.js`, `equipment.js`, `spells.js` and `BFFBuilder` (e.g. `"Eidolon's Retort": "Eidolon's Opportunity (CC)"`). CHANGELOG 2.0.0 claims "around 400 more Pathbuilder names match". Misses are reported to the user, and the README asks users to file issues with a shared Pathbuilder character.
- Familiar abilities: `PetShop.abilityMatch` slug-matches, then tries splitting "Name (Option)" into base ability plus option and applies the option to the item's `ChoiceSet`. If the option is not offered it is "left for the system to ask" ([`PetShop.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/PetShop.js) ~L60-100).

## 5. Pets, familiars, eidolons, companions

- **Familiars** (`PetShop.js`): a Foundry familiar actor is created or found by name and master; HP set to level x 5; abilities matched against the `familiar-abilities` pack. **No choice questions** beyond the ability-option trick above; unmatched abilities go to the report. Re-import deletes and recreates the familiar's items.
- **Animal companions and construct companions** ([`BFFBuilder.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/BFFBuilder.js)): imported as full `character` actors using the **optional** module PF2e Companion Compendia (`pf2e-animal-companions`). Without that module they are only listed in the import notes (README). The build supplies the animal, Mature/Nimble/Savage, Specialized plus specializations, and barding. The first import asks which actor each companion goes to; later imports reuse the stored link.
- **Eidolons**: the README states "Pathbuilder's export leaves out most of an eidolon's choices (its key attribute, size, attacks and attribute boosts)". This is the closest analogue to the Pets problem. Flow ([`CompanionChoices.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/CompanionChoices.js), [`EidolonBuilderApp.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/EidolonBuilderApp.js), [`EidolonEditor.js`](https://github.com/MrPrimate/pathmuncher/blob/main/src/app/EidolonEditor.js)):
  1. Each missing answer comes from the build, else the previous answer, else a **default guess** (size Medium, key attribute Strength, boosts in a fixed order). Guesses are recorded and shown in the import notes as "choices to check".
  2. After import, a purpose-built **Eidolon builder** window opens (a section per choice type beside a live stat block). It can be reopened from an "Eidolon choices" button on the sheet.
  3. Answers are stored **on the eidolon actor itself**, as `rulesSelections` flags on its items and `ChoiceSet` selections in `system.rules`. They survive later imports (README: "later imports keep the choices made").
- Pathmuncher reads Pathbuilder export fields such as `pets[].type/animal/mature/specializations/armor` and `familiars[].abilities`. That shows which pet fields the export carries; it does not say which are missing for the classes the Pets map covers. Compare with your own export captures.

## 6. User complaints (issues)

Source: https://github.com/MrPrimate/pathmuncher/issues (59 numbered issues, listed with `gh issue list`; about 20 open).

- Name mismatches are the dominant bug class (#1, #10, #11, #24 "Bullets (5 Rounds)" vs "Rounds (Firearm Type)", #44, #35, #34). Mostly closed by adding table entries.
- Hangs during item processing (#19, #20, #33, #36, #52).
- #7 (open): "Importing character with animal companion", asking for a way to pick which actor gets the companion. The 2.0 BFFBuilder now does this (README), though the issue is still open.
- #47 (open): pre-existing items on the actor are deleted on re-import (related to the new "keep hand-added items" answer).
- #40 (open): "Default all options off". #4 (dual class) and #51 (mythic) are open gaps.
- No issue was found about the choices dialog or answer memory. Both shipped in 2.0.0 (December 2026), so the issues list does not yet reflect them. User reception is **unverified**.

## 7. Licence and reusability

MIT. Tables in `src/data/*.js` and `BFFBuilder` constants may be copied with the copyright notice kept. They map **Pathbuilder names to Foundry/PF2e compendium names and slugs**, so they help a viewer with no Foundry compendium only partly. The pet-relevant data is small (`EVOLUTION_FEATS`, `CONSTRUCT_FEATS`, `CONSTRUCT_MODIFICATIONS`, `CompanionChoices` defaults and boost order, the familiar-ability option splitter). There is no pet table of ability text or class rules here; that content lives in the Foundry PF2e system and the Companion Compendia module. Their licences were **not checked**.

## 8. What to copy, and what does not transfer

**Worth copying**
- **Detect by "the rules need a choice the data doesn't settle"**, not by a fixed missing-field list. Walk the pet's rule items and ask only about unresolved options.
- **Ask in one batch, with context**: what granted it, the description, options already taken by sibling choices, and a way to skip.
- **Stable structural answer keys** (granter, item slug, choice flag, plus a duplicate index) rather than array positions or names that drift.
- **Validate stored answers against the currently offered options** before reuse; otherwise ignore and re-ask.
- **Guess with a visible "to check" list** where a default is safe (as eidolons do), and let the user edit later through the same UI.
- **Never fail silently on name drift**: report unmatched items.

**Does not transfer to a read-only mobile viewer**
- Storage on the actor (Foundry world DB) has no equivalent. You have only localStorage (per browser, per device, lost on clear). Answers cannot follow a device change, and "re-import keeps answers" must be rebuilt by keying answers to something stable in the export (character id plus pet key) and deciding what happens when the export changes.
- Pathmuncher writes `rulesSelections` into items; a viewer only displays. Answers must feed a derived-stats layer you own.
- Detection depends on the live PF2e `ChoiceSet` data and the Companion Compendia module. You have only the export plus whatever pet rules tables you ship, so "what is missing" needs your own per-class list.
- Matching depends on a compendium index; the slug approach would apply only to your own tables.
- Backup-before-write and abort-on-cancel are import-transaction concerns that a viewer does not have.
- The builder window (stat block beside choices) is a desktop pattern; a mobile viewer wants a short sheet or stepper.

## Unverified / not checked

- Whether the Pathbuilder export itself marks missing pet choices (check your own captures).
- How the "reuse last answers" option is surfaced in the importer UI.
- User reception of the 2.0 choice dialog (too new for issues).
- Licences of the PF2e system data and PF2e Companion Compendia.
- All Pathmuncher behaviour was read from source, not observed running.
