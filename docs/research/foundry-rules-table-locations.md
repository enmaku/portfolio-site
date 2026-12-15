# Where Foundry pf2e keeps the rules tables, and whether they can be cited

Research for wayfinder ticket #658 (map #639, the desktop editor; engine approach #656; coverage findings #655 on `research/foundry-rule-element-coverage`). Date: 2026-12-15. Not legal advice.

Facts are marked **(read)** when I read them in the upstream source in this session, **(measured)** when I computed them from pack JSON, **(search)** when the claim is "I searched and found nothing" (a negative result, weaker than reading every file), and **(unverified)** when I could not confirm them. I did not compare any Foundry table with the printed Player Core books or any other rules text (the project rules forbid Pathbuilder and Archives of Nethys data as a source), so "coverage" below means "which book table this data corresponds to, from my knowledge of the rules", and every row still needs a check against the book text when the engine bundle is authored.

## Method

- Source: `https://github.com/foundryvtt/pf2e` at commit `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (2026-11-22, "Add some missing localizations. (#23763)"). This is the same commit the pack ingest and the #655 research are pinned to, so pack data and code line up. I fetched it as a shallow, sparse checkout (everything except `packs/`) into a scratchpad directory, read files only, and ran nothing from it. The local clone `/Users/enmaku/code/foundry-pf2e` was not touched. Upstream may have moved since; line numbers apply to the pinned commit only.
- Permalink form for the pinned commit: `https://github.com/foundryvtt/pf2e/blob/a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc/<path>#L<a>-L<b>`. All paths below are relative to the repo root.
- Pack data was read from the existing local `packs/` checkout at the same commit.

## Summary

- The logic lives in two places. **Data** in the packs (class, ancestry, background and class-feature items carry native fields and a `subfeatures` block). **Code** in `src/module/` (TypeScript) for everything else. There is no separate "tables" file for Player Core; the numbers sit inline in the code that applies them.
- **Found in code, usable as a citation:** ability boost levels and the partial-boost rule, the proficiency bonus formula, the HP formula, the focus pool rule and its cap, class DC and spell DC construction, fundamental rune values (levels, prices, bonuses, dice, hardness and HP for reinforcing), skill list with key attributes, save list, rank names, Automatic Bonus Progression numbers, Free Archetype slot levels, Gradual Boosts, Stamina and Proficiency Without Level switches.
- **Found as pack data (already in the ingest):** per-class HP, key ability, initial ranks, feat and skill-increase levels, ancestry HP and boosts, background boosts, class-feature proficiency increases (per feature, at the feature's level), weapon, armor and shield base statistics.
- **Not found anywhere upstream (code, data, lang or templates):** spell slots per day by level, spontaneous repertoire sizes, number of cantrips known, signature-spell counts, and the multiclass archetype spellcasting slot progression. Foundry treats slot counts as free numbers the player or the iconic sample sets on a spellcasting entry. These must come from the books.
- **Licence in one line:** Foundry's code is Apache-2.0; its game content and mechanics are published under Paizo's permission, the OGL 1.0a (README) and, for remaster books including Player Core, the ORC licence (per-entry `publication.license`, `static/licenses/ORCLicense.md`). Details and the open questions are in "Licence and attribution" below.

## Licence and attribution (read)

| Item | What it says | Where |
| --- | --- | --- |
| Code licence | Apache License 2.0. "All HTML, CSS and Javascript in this project is licensed under the Apache License v2." `package.json` has `"license": "Apache-2.0"`. | `LICENSE`, `README.md` L13-L17, `package.json` L28 |
| Content licence (README) | "Any Pathfinder Second Edition information used with permission granted by the license agreement between Paizo. Inc and Foundry Gaming LLC"; "Game system information and mechanics are licensed under the Open Game License (OPEN GAME LICENSE Version 1.0a)." Art licences are in `static/licenses/`. | `README.md` L19-L23 |
| Paizo trademark notice | Paizo trademarks and copyrights are used with permission under a partnership with Foundry Gaming LLC; the README points to Paizo's Community Use Policy for anyone doing something similar. That permission is Foundry's, not transferable to us. | `README.md` L3-L5 |
| ORC notice | `static/licenses/ORCLicense.md` carries the ORC notice and an attribution list that names Pathfinder Player Core (c) 2023, Player Core 2 (c) 2024 and GM Core (c) 2023, Paizo Inc., with designers and authors. | `static/licenses/ORCLicense.md` |
| OGL text | `static/licenses/OpenGameLicense.md` carries OGL 1.0a with the Section 15 copyright notice (it also names Pathfinder titles). | `static/licenses/OpenGameLicense.md` |
| Per-entry tag | Every item and actor has `system.publication = { title, license: "ORC" or "OGL", remaster }`; the data model allows exactly those two values. Boundary entries in the packs are all `ORC` (measured in #655). | `src/module/item/base/data/model.ts` L76, `src/module/model.ts` L50 |
| Per-file headers | **None.** The `.ts` files start with imports. The few that mention "license" or "copyright" are unrelated (sheets, a publication migration, the legal-notice dialog). So code tables carry no per-table attribution; only the repo-level files above apply. | (search) over `src/**/*.ts` |
| Contributor policy | `CONTRIBUTING.md` L43 says OGL and ORC content is incorporated "as soon as we are permitted". | `CONTRIBUTING.md` L43 |

What this means for us (my reading, not legal advice):

1. **Citing is safe, copying code is not required.** The table values (+1 at level 5, 2 per rank, 8 + Con and so on) are game mechanics. We should author our own data file from the rule and cite Foundry as the place where we cross-checked the numbers. If anything is copied verbatim from a `.ts` file (a table literal, a comment), Apache-2.0 attribution applies to that code: keep the licence notice and say it was changed.
2. **The README says OGL; the per-entry tags say ORC.** The README text predates or ignores the ORC move. For Player Core and Player Core 2 content the tag and `ORCLicense.md` are the better evidence; the ORC licence's own terms (attribution to Paizo for the books used) are what bind a bundle built from those books. Whether Foundry intends the code-embedded tables to be "ORC content" or just code is **unverified**; there is no statement either way.
3. **Several rune and material tables carry AoN URLs in comments** (`runes.ts` L190 and L272, `materials.ts` L14-L15). That shows Foundry's contributors transcribed those numbers from Archives of Nethys pages. The numbers are still Paizo rules, but if we want a clean provenance chain per the project rule (AoN is an oracle for checks, never a source), cite the book, and mention Foundry only as a cross-check. This affects the rune tables, material tables and any value Foundry hand-typed.
4. **Do not rely on Foundry's permission from Paizo.** The Paizo-Foundry agreement is theirs. Our own permission is the ORC licence on the books (the project's existing standing constraint) with the Section-style attribution `ORCLicense.md` models.

## Per-table map

"Location" paths are in `foundryvtt/pf2e` at `a70593f`. "Shape": data = JSON the ingest can read; code = TypeScript literal or logic; mixed = both. "Coverage" is against the Player Core / Player Core 2 table of the same name.

### 1. Ability boost levels and how they apply

- **Location:** `src/module/actor/character/document.ts` L257-L270 (boost levels `[1, 5, 10, 15, 20]`, four boosts per tier, Gradual Boosts variant spreads them over levels), L287-L310 (build structure: `ancestry`, `background`, `class`, then 1, 5, 10, 15, 20), L645-L678 (`prepareBuildData`: each boost adds 1 to the modifier, or 0.5 when the modifier is already 4 or more, which is the "partial boost at 18+" rule; flaws subtract 1; Attribute Apex sets the modifier to `max(mod + 1, 4)`; final clamp -5 to 10). Boost constant `PARTIAL_BOOST_THRESHOLD = 5` also in `src/module/actor/character/apps/attribute-builder/app.ts` L32-L33 (a UI helper). Ancestry, background and class boost sources are pack data (ancestry `boosts`, `flaws`; background `boosts`; class `keyAbility`).
- **Shape:** code (the schedule and the rule), plus data for the three level-1 sources.
- **Licence:** Apache-2.0 code; mechanics per README.
- **Coverage:** **Full** for the level 1/5/10/15/20 table and the partial-boost rule (a five-row table plus one rule). Note Foundry stores **modifiers, not scores**: it starts every attribute at modifier 0 and adds boosts. That is equivalent for this rule but different from a score-based export; the engine author must map. Fixes #655's "gap (a 5-row table)".
- **Citation:** `Foundry pf2e a70593f, src/module/actor/character/document.ts L257-L270, L647-L678`.

### 2. Proficiency bonus and rank names

- **Location:** `src/module/actor/modifiers.ts` L392-L418 (`createProficiencyModifier`: bonus is `[0, 2, 4, 6, 8][rank]` plus character level when rank > 0; untrained gets no level; the Proficiency Without Level variant replaces the array and drops the level). Rank names: `src/module/data.ts` L102 (`untrained, trained, expert, master, legendary`). DC base: `src/module/system/statistic/statistic.ts` L742-L750 (DC is `10 +` total modifier).
- **Shape:** code.
- **Coverage:** **Full** (the formula in Player Core ch. 1 "Proficiency").
- **Citation:** `Foundry pf2e a70593f, src/module/actor/modifiers.ts L392-L418`.

### 3. Proficiency rank by level, per class

- **Location:** **Data, not code.** Initial ranks are class item fields (`perception`, `savingThrows`, `attacks`, `defenses`, `spellcasting`, trained skills, `hp`, `keyAbility`): `packs/pf2e/classes/<class>.json`, applied by `src/module/item/class/document.ts` L77-L150 (max of current and class rank; class DC starts at rank 1; `proficiencies.spellcasting.rank` set from `system.spellcasting`). Increases come from `system.subfeatures.proficiencies` on class features and feats, applied at the feature's level by `src/module/item/feat/document.ts` L169-L190 (keys: save, `perception`, weapon category, armor category, `spellcasting`, or a class slug for class DC). Feat levels and skill-increase levels are class fields (#655).
- **Example (measured):** Fighter: Bravery L3 Will 2; Battlefield Surveyor L7 Perception 3; Battle Hardened L9 Fortitude 3; Fighter Expertise L11 class DC 2; Armor Expertise L11; Weapon Legend L13; Tempered Reflexes L15; Armor Mastery L17; Versatile Legend L19.
- **Shape:** data (JSON, ORC-tagged per entry) plus applying code.
- **Coverage:** **Mostly, with known holes.** The per-class timeline can be rebuilt (#655 did it for 16 classes). Holes: increases that depend on a choice (Cleric doctrine, Monk Path to Perfection, Fighter Weapon Mastery, class-specific weapon-group expertise) sit in rule elements or in selected sub-features, not in the plain `subfeatures` list; the Fighter list above has nothing at level 5 for example. Whether each level matches the printed class table is **unverified** (I did not diff them; the Fighter levels above should be checked, as I could not confirm them from memory). Treat as "data to ingest, then check per class against the book".
- **Citation:** the pack entry plus code: `Foundry pf2e a70593f, packs/pf2e/class-features/<slug>.json (system.subfeatures.proficiencies); src/module/item/feat/document.ts L169-L190`.

### 4. HP: ancestry plus class plus Constitution

- **Location:** values are pack data: ancestry `hp` (`src/module/item/ancestry/data.ts` L94, allowed 4 to 12 step 2) and class `hp` (`src/module/item/class/data.ts` L52). The formula is `src/module/actor/character/document.ts` L513-L536: `ancestry HP + class HP x level + Con modifier x max(level, 1)`, then HP modifiers (Toughness and similar, which are `FlatModifier` rule elements on the `hp` and `hp-per-level` domains, applied at L538-L549). The Stamina variant halves class HP and moves it to Stamina points (L519-L532).
- **Shape:** mixed (values data, formula code).
- **Coverage:** **Full** for the base formula (Player Core ch. 1 "Hit Points"; PC2 classes and ancestries via data). Feat-driven bonus HP follow #655's rule-element coverage.
- **Citation:** `Foundry pf2e a70593f, src/module/actor/character/document.ts L513-L536`.

### 5. Spell slots, repertoire, cantrips per caster class, and multiclass spellcasting archetypes

- **Location: no table exists upstream.** Slot counts are stored as a free number per rank on each spellcasting entry (`system.slots.slotN.max`); `src/module/item/spellcasting-entry/document.ts` L99-L106 merely sizes the prepared list to `max`, and the update guard at L431-L442 clamps values. The only level-derived number is the **highest castable rank** `ceil(level / 2)` (capped at 10) in `src/module/item/spellcasting-entry/collection.ts` L29-L33 and L168, used for UI. The word "repertoire" occurs nowhere in `src/` (search). Class `spellcasting` is a proficiency rank only (class item field). Archetype spellcasting feats carry only `subfeatures.proficiencies.spellcasting.rank` (measured in #655: 25 feats). Spellcasting rank floor: `src/module/actor/creature/document.ts` L425-L430.
- **Sample data only:** the `iconics` pack's characters at levels 1, 3, 5 and 7 (86 spellcasting entries, measured) store `slots.slotN.max`, for example the prepared caster at level 1 with `slot0: 5, slot1: 2`, level 3 `slot1: 3, slot2: 2`, and a spontaneous caster at level 1 `slot1: 3`, level 3 `slot1: 4, slot2: 3`. These are 10-odd pregenerated characters at four levels, include class-specific extras, and are not tagged as Player Core tables. Usable as a spot check at most.
- **Shape:** none (no table).
- **Coverage:** **None** for slots per day, spells known (repertoire), cantrips known, signature spells, and archetype slot progression. **Partial** for max rank (`ceil(level/2)` matches the "highest rank" rule for full casters only; it is wrong for archetype casters at their own pace, and Foundry does not distinguish).
- **Citation:** none possible. Fall back to the books (Player Core class chapters; Player Core 2 for Oracle and Sorcerer rows; archetype chapter of Player Core 2 for Basic, Expert and Master Spellcasting).

### 6. Focus pool rules

- **Location:** `src/module/actor/character/document.ts` L378-L382 (focus pool starts at max 0, `cap: 3`); `src/module/item/spell/document.ts` L650-L657 (each owned non-cantrip spell with the `focus` trait adds 1 to the max); `src/module/actor/creature/document.ts` L548-L550 (max clamped to 0 through the cap and floored); `src/module/item/spell/document.ts` L659-L661 (a spell's focus-point cost clamped to 0-3); refocus restores to max (`src/module/actor/spellcasting.ts` L93-L97). A 2023 migration deleted explicit "max increase" rule elements (`src/module/migration/migrations/889-remove-focus-max-increases.ts`), so the rule is derived, not stored.
- **Shape:** code.
- **Coverage:** **Full** for the pool rule (1 per focus spell, cap 3; Player Core ch. 3 "Focus Points"). Which class feature grants which focus spells is a separate mapping, still partial in the packs (#655: 144 of 203 focus spells linked from descriptions). Per-class "starting pool is 1" follows from owning one focus spell, not from a number.
- **Citation:** `Foundry pf2e a70593f, src/module/item/spell/document.ts L650-L657; src/module/actor/character/document.ts L378-L382`.

### 7. Class DC and spell DC

- **Location:** class DC: `src/module/item/class/document.ts` L98-L110 (rank 1, attribute = key ability, `primary: true`), built as a `Statistic` in `src/module/actor/character/document.ts` L960-L981, DC = `10 +` attribute modifier + proficiency modifier (`statistic.ts` L742-L750). Spell DC and attack: base statistic `base-spellcasting` in `src/module/actor/creature/document.ts` L434-L440, extended per entry (attribute, tradition) in `src/module/item/spellcasting-entry/document.ts` L186-L212. Entry rank is the max of the entry rank and the base spellcasting rank.
- **Shape:** code.
- **Coverage:** **Full** for both formulas (10 + attribute + proficiency; spell attack = attribute + proficiency).
- **Citation:** `Foundry pf2e a70593f, src/module/system/statistic/statistic.ts L742-L750; src/module/actor/creature/document.ts L434-L440`.

### 8. Rune effects and potency/striking/resilient progression

- **Location:** `src/module/item/physical/runes.ts` (2,511 lines, code). Fundamental armor runes L191-L262 (potency +1/+2/+3 at levels 5/11/18, prices 160/1,060/20,560; resilient, greater, major at levels 8/14/20, prices 340/3,440/49,440), fundamental weapon runes L273-L346 (potency +1/+2/+3 at levels 2/10/16, prices 35/935/8,935; striking, greater, major at levels 4/12/19, prices 65/1,065/31,065), shield reinforcing runes L352 onward (levels, prices, hardness and HP increase with maxima, for example Minor: level 4, price 75, hardness +3 up to 8, Max HP +44 up to 64). Armor property runes `ARMOR_PROPERTY_RUNES` L445 onward and weapon property runes `WEAPON_PROPERTY_RUNES` L1033 onward store **level, price, traits, and for weapon runes the extra damage dice/notes** (for example flaming: 1d6 fire plus 1d10 persistent fire on a critical, level 8, price 500, L1424-L1443). Mythic rank 4 rows are included (not Player Core). The application: weapon potency as an item bonus to attack (`src/module/actor/character/document.ts` L1312-L1327), striking dice `src/module/item/weapon/document.ts` L443-L456 (1, 2, 3 extra dice), armor potency into AC, resilient as an item bonus to saves (`character/document.ts` L778-L795). The mythic row and the "property rune cap" are in the same file. ABP replaces all this with level-based numbers: `src/module/actor/character/automatic-bonus-progression.ts` L20-L22 (striking dice by level: 0 below 4, 1 to 11, 2 to 18, 3 from 19), L137-L170 (attack potency +1/+2/+3 at 2/10/16; defense potency at 5/11/18; perception +1/+2/+3 at 7/13/19; saves +1/+2/+3 at 8/14/20).
- **Shape:** code, hand-typed, with AoN URL comments (L190, L272). The `packs/pf2e/equipment/` rune items have **empty `rules`** and prose only (#655, 73 runes).
- **Coverage:** **Full** for the twelve fundamental weapon, armor and shield-reinforcing numbers (levels, prices, bonuses, dice) and for ABP attack, defense, perception, save and striking numbers. **Partial** for property runes: weapon runes with damage dice are structured; armor property runes (the resistant and other armor runes) have no effect numbers in code, only level, price and traits, so their resistance and similar numbers are prose in the pack (**search**: I found no resistance-amount table). **None** for ABP skill potency and the attribute-apex table beyond the single apex rule: the ABP file has no skill potency (search). Item **grade** tables in `src/scripts/config/index.ts` L790-L812 are Starfinder (sf2e) improvements, not Player Core.
- **Citation:** `Foundry pf2e a70593f, src/module/item/physical/runes.ts L273-L346` (weapon fundamentals), `L191-L262` (armor), `src/module/actor/character/automatic-bonus-progression.ts L20-L22, L137-L170`.

### 9. Item, weapon and armor base statistics

- **Location:** **Data**, in `packs/pf2e/equipment/` (weapons, armor, shields, ammo, gear), per-entry `system.publication.license`. #655 measured: weapons 220 (damage die and type 211, group 218, category 220, traits 217, price 212, range on 62); armor 35 (AC bonus, Dex cap, check penalty, speed penalty on all 35, Strength 34, group 31); shields 26 (hardness, HP, speed penalty on all). The code only enumerates categories and groups (`src/scripts/config/index.ts` around L217-L226 for weapon groups) and has precious-material grade tables in `src/module/item/physical/materials.ts` (level, price, hardness, max HP by grade; AoN URLs in comments at L14-L15).
- **Shape:** data (and code for materials and group lists).
- **Coverage:** **Full or near full** in data for Player Core weapons, armor and shields (already ingested); gaps are a handful of rows without a field, as measured in #655. Materials table: partial and AoN-derived, treat as a cross-check.
- **Citation:** `Foundry pf2e a70593f, packs/pf2e/equipment/<slug>.json` (entry-level `ORC` tag, publication title).

### 10. Skill list, save list, attribute list

- **Location:** skills with key attributes: `src/scripts/config/index.ts` L550-L568 (16 skills: Acrobatics Dex, Arcana Int, Athletics Str, Crafting Int, Deception Cha, Diplomacy Cha, Intimidation Cha, Medicine Wis, Nature Wis, Occultism Int, Performance Cha, Religion Wis, Society Int, Stealth Dex, Survival Wis, Thievery Dex; Computers and Piloting only for Starfinder). Lore skills are free-form items. Saves: `src/module/actor/values.ts` L11 (`fortitude, reflex, will`); save key attributes `SAVING_THROW_ATTRIBUTES` (Con, Dex, Wis; found by name, not read in full, so the exact location is **unverified**). Attributes: `values.ts` L5 (`str, dex, con, int, wis, cha`). Perception: Wis (not read).
- **Shape:** code.
- **Coverage:** **Full** for the skill, save and attribute lists. Languages and sizes live in other config files (not read for this ticket; languages are covered as data lists in #655).
- **Citation:** `Foundry pf2e a70593f, src/scripts/config/index.ts L550-L568`.

### 11. Variant rules (GM Core)

Included because the engine needs them for the map's boundary. Settings live in `src/module/system/settings/variant-rules.ts` L29-L165.
- **Gradual Ability Boosts:** implemented (document.ts L258-L267). **Free Archetype:** implemented as an extra class-feat group at every even level, `src/module/actor/character/feats/collection.ts` L71-L86. **Automatic Bonus Progression:** implemented (item 8). **Proficiency Without Level:** implemented with configurable rank values (`modifiers.ts` L401-L412). **Stamina:** implemented (HP block above). **Mythic:** implemented (not in the boundary).
- **Ancestry Paragon and Dual-Class:** no implementation (search for `paragon` and `dual class` finds only the Starfinder grade names).
- **Coverage:** Free Archetype, Gradual Boosts, ABP (except skill potency), PwL, Stamina are covered as code; Ancestry Paragon and Dual-Class are not.

## Tables that must fall back to the books

1. **Spell slots per day by level**, per caster class (Bard, Cleric, Druid, Oracle, Sorcerer, Witch, Wizard), including class-specific extra slots (Cleric divine font, Sorcerer bloodline slot, Wizard school slot).
2. **Spontaneous repertoire sizes** (spells known by rank) and **signature spells**.
3. **Cantrips known** per class by level (Foundry shows only the iconic sample's `slot0: 5` for prepared casters).
4. **Multiclass archetype spellcasting** progression (Basic, Expert, Master Spellcasting slots and repertoire; Foundry has only the rank grants).
5. **Class-specific caster tables** outside the pool rule: Alchemist formula and batch counts (partly rule-element `maxSlots`, #655), Witch familiar and hex count, Oracle curse ladder numbers.
6. **Per-class proficiency choices** (weapon mastery groups, doctrines, Path to Perfection): data exists only inside rule elements; verify against the class tables, do not trust the plain timeline.
7. **Armor property rune effects** (resistance amounts and similar numbers) and the rest of the 55 property runes that are prose-only; **ABP skill potency** and any ABP attribute schedule beyond the single apex rule.
8. **GM Core variants not implemented:** Ancestry Paragon, Dual-Class (and the printed Gradual and ABP tables should still be checked against the book).
9. **Focus-spell grants** that Foundry does not link (59 of 203 focus spells are unlinked, #655) and the domain and deity mapping (deities are outside the boundary).
10. Everything in #655's earlier gap list that was never in code either: free-text prerequisites (995 of 1,817 feats), GM Core variants as prose, unstructured feat effects.

Tables that can be cited from Foundry but must still be **checked against the book text** before being committed to the bundle: rows 1 to 4 and 6 to 8 above, since none was compared with the printed table in this research.

## Suggested citation form

In the committed rules-bundle source (per-table header comment, and in the table's data entry as a `source` field):

```
Source: Pathfinder Player Core (c) 2023 Paizo Inc., ORC licence; numbers cross-checked against
foundryvtt/pf2e @ a70593f (src/module/actor/character/document.ts L257-L270; Apache-2.0 code).
```

- Cite the **book** as the authority and Foundry as the cross-check, because the code carries no licence statement of its own for the tables and some tables came from AoN pages.
- Pin the commit hash (never a branch) and the line range; re-check line numbers when the ingest pin moves.
- If a value or comment is copied verbatim from a `.ts` file, add the Apache-2.0 notice for foundryvtt/pf2e and mark the change.
- Add the ORC attribution block for Player Core, Player Core 2 and GM Core to the bundle's notices, modelled on `static/licenses/ORCLicense.md` (the existing `licence-review.json` handles the pack data).

## Unverified and weak points

- No Foundry table was diffed against the printed book. The Fighter proficiency levels above are as stored in the pack and I could not confirm them from memory, so they may or may not match Player Core.
- "Nothing found" results (slots, repertoire, armor-rune resistance numbers, ABP skill potency, Ancestry Paragon, Dual-Class) are searches over `src/` with `rg`, not a read of every file. A table could hide under a name I did not search for, for example inside `static/template.json` (I looked only at the spellcasting entry shape) or in a migration.
- `SAVING_THROW_ATTRIBUTES` and the languages and sizes lists were located only by name, not read.
- I did not read the `lang/` files for rule text (`static/lang/en.json` is the localisation file, not a rules source).
- Whether Foundry's upstream HEAD has moved these tables since `a70593f` was not checked.
- The licence reading is mine, not a lawyer's. In particular the OGL versus ORC statement in Foundry's README, and what licence applies to tables embedded in Apache-licensed code, are not settled by any file I read.
