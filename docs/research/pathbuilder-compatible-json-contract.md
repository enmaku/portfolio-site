# What "Pathbuilder-compatible JSON" must contain, who consumes it, and whether Pathbuilder can import it

Research ticket #646 (map #639, CritCrafter Desktop). Researched 2026-12-10. Throwaway branch `research/pathbuilder-compatible-json-contract`; not for merge.

**Method.** Read-only. Repo docs and fixtures; the committed research branches; the source of three third-party consumers cloned or fetched from GitHub (Pathmuncher at `0a049ef`, Wanderer's Guide at `f0b01b2`, CritCrafter and Strength of Thousands in this owner's checkouts). **No request was made to any pathbuilder2e.com endpoint.** The site returns HTTP 403 to the fetch tool (a changelog URL was tried once and refused), so Pathbuilder's own help, patch notes and Patreon could not be read first-hand; every statement about Pathbuilder's behaviour is therefore from its shipped client bundle as read by earlier tickets, or from consumers' source, and is labelled.

Evidence tags: **[fixture]** one of the 26 exports in `docs/critcrafter/fixtures/pathbuilder-exports/`; **[bundle]** Pathbuilder's own client code as read by earlier tickets (`research/pet-export-shapes`, `research/extension-computed-values`), not re-read here; **[src]** a consumer's source code read for this ticket; **[doc]** a repo doc derived from those; **UNVERIFIED** not confirmed by any primary source.

## 1. Answer

1. **Pathbuilder-compatible JSON means "the `json.php` body as consumers read it": `{ "success": true, "build": { ... } }`.** The `build` is Pathbuilder's *computed* output (final ability scores, proficiency ranks, `acTotal`, feat tuples, weapons with attack bonuses already added), not the saved character. There is no published schema, version field or terms; the contract is whatever the exporter emits and the consumers happen to read.
2. **No consumer needs the whole shape, and none checks a version.** Gates are tiny: Pathmuncher needs four fields (`name`, `class`, `feats`, `abilities`), CritCrafter's function needs only that `build` is an object, Wanderer's Guide needs `success` truthy plus about fifteen keys it indexes without guards. A producer that emits all 40 keys the exporter emits satisfies every consumer found.
3. **Verdict: "compatible" can only mean "consumers accept it". Pathbuilder itself has no import route for export JSON, a file, a URL or an id.** The only ways data enters the Pathbuilder app are its own local saves (IndexedDB), its Drive and Firebase copies, its own Backup and Restore file (format **UNVERIFIED**, not an export), its Custom Pack import (content packs, not characters), and share links, which load the *raw saved character* (a different payload from the export) from a server row that only Pathbuilder's own client creates. Nothing published says an export can go back in. Round-tripping into Pathbuilder is therefore not a requirement the editor can meet via JSON, and should not appear in its scope.
4. **Unknown extra fields are safe in every consumer read, with one exception that matters for pets: do not add entries to `pets[]` or `familiars[]`.** Put pet data in a new, namespaced top-level key of `build` (or beside `build` in the envelope). Details in section 6.
5. **The id scheme is changing.** Pathmuncher 2.1.0 (2026-12-09) says export ids become 6-character alphanumeric codes (example `FSC5MA`), numeric ids still working. This changes how a consumer *fetches* the JSON, not the body. See section 5.

## 2. The envelope

| Item | Observed | Source |
| --- | --- | --- |
| Shape | `{ "success": true, "build": { ... } }` | all 26 fixtures; `SPEC.md`; Wanderer's Guide reads `json.success`, `json.build` [src] |
| Failure | `{ "success": false, "error": "Build not found." }`, HTTP 404 | `SPEC.md` (observed 2026-11 by the owner); Pathmuncher returns null when `success === false` [src] |
| Server-side wrapper at upload | the client POSTs `{ "build": {...}, "id": <prefJsonID or -1> }` to `app/builds/post_json.php`; reply `{ id: <number> }` | [bundle] `research/extension-computed-values` section 2 |
| Size cap | the client refuses to upload a build over 60,000 bytes (`6e4`); all fixtures are under 15 KB | [bundle], same source |
| Post-processing | the serialiser string-replaces `"className":` to `"class":` and `"intelligence":` to `"int":` | [bundle], same source |
| Bare build | Pathmuncher also accepts the build object on its own (no envelope) | `BuildParser.getBuildFromJson` [src] |

Strength of Thousands hero files wrap the build as `{pathbuilderId, displayName, tagline, bio, build, relationships, study}`; that wrapper is SoT-specific, not Pathbuilder's.

## 3. The `build` schema, field by field

All 26 fixtures carry the same top-level keys in the same order, 40 keys; the one exception is `formula`, absent from `summoner-eidolon-format-test.json` only (an older capture; **UNVERIFIED** why). Empty values are `[]`, `{}`, `null` or `""`, not omitted. Shapes observed or taken from the exporter serialiser classes [bundle]; the longer inventory with irregularities is `research/pathbuilder-export-inventory` (`pathbuilder-records/docs/13-export-field-inventory.md`), which is not repeated here. Corrections to it, found in the 26-fixture set, are marked "(corrects #479)".

| Key | Type and shape | Notes for a producer |
| --- | --- | --- |
| `name`, `class`, `ancestry`, `heritage`, `background`, `alignment`, `gender`, `age`, `deity` | strings | placeholders `"None selected"` (background, languages, lores) and `"Not set"` (deity) are real values; `alignment` is `"N"` placeholder in remaster; `age` is a string |
| `dualClass` | string or `null` | archetypes are *not* here, only as `... Dedication` feats |
| `level`, `xp`, `size` | numbers | `size` is an ordinal (0 Tiny, 1 Small, 2 Medium ...) |
| `sizeName` | string | consumers should use this, not `size` |
| `keyability` | `"str"` ... `"cha"` lowercase | single value, the primary class's |
| `languages`, `rituals`, `resistances`, `inventorMods` | arrays | `inventorMods` entries are `{ref, selection, level}` [fixture: `inventor-*.json`]; `resistances` shape UNVERIFIED (empty in every fixture) |
| `abilities` | `{str..cha: score, breakdown: {ancestryFree, ancestryBoosts, ancestryFlaws, backgroundBoosts, classBoosts, mapLevelledBoosts: {"1":[...]}}}` | final scores, not modifiers; `breakdown` labels are capitalised names (`"Int"`) |
| `attributes` | `{ancestryhp, classhp, bonushp, bonushpPerLevel, speed, speedBonus}` | raw components; max HP is not exported. Max HP = `ancestryhp + (classhp + con) x level + bonushp + bonushpPerLevel x level`; `bonushp` is flat, not per level (the first formula in `08-export-and-integrations.md` section 3.7 is superseded by its own erratum; the two Dwarf Fighter fixtures confirm the erratum: 80 and 86) |
| `proficiencies` | flat ranks `0/2/4/6/8` for `classDC, perception, fortitude, reflex, will, heavy, medium, light, unarmored, advanced, martial, simple, unarmed, castingArcane/Divine/Occult/Primal`, the 16 core skills, `piloting`, `computers` | no `shield` key; lores are in `lores`; `piloting`/`computers` are Starfinder leftovers, always 0 |
| `mods` | `{ "<label>": { "<Bonus type>": n } }` | observed labels `Diplomacy`, `Religion`, `Fortitude`, `Reflex`, `Will`; observed type only `"Item Bonus"`. CritCrafter accepts type names `item/status/circumstance/untyped bonus` and warns on others [src: `functions/critcrafter/derived/stat.js`]. The full label set is not published |
| `feats` | tuples, two lengths: `[name, null, "Awarded Feat", level]` and `[name, extra, category, level, slotKey, relation, parentSlot]` | element 1 is the feat's sub-choice, not always null (corrects `08` section 3.2); `slotKey` is opaque; duplicates occur |
| `specials` | strings | heterogeneous: class features, subclass picks, ancestry traits, stray choice values; duplicates occur |
| `lores` | `[[name, rank]]` | |
| `equipment` | `[name, qty, "Invested"]` or `[name, qty, containerUUID, "Invested"]` | last element is the literal `"Invested"` on every row; not a flag |
| `equipmentContainers` | `{UUID: {containerName, bagOfHolding, backpack, augmentations}}` | may be unreferenced |
| `weapons` | 16-key objects: `name, qty, prof, die, pot, str, mat, display, runes, damageType, attack, damageBonus, extraDamage, increasedDice, isInventor, grade` | `attack` and `damageBonus` are full totals; `runes` is non-empty in `many-pets-oracle.json` (so runes are no longer "unverified": see that fixture); `str` is `""` in the fixtures where it is present |
| `armor` | `name, qty, prof, pot, res, mat, display, worn, runes, grade` | shields are here with `prof: "shield"` and empty `display` |
| `money` | `{cp, sp, gp, pp}` | present in all 26 fixtures; the inventory doc did not list it (corrects #479) |
| `specificProficiencies` | `{trained[], expert[], master[], legendary[]}` of item names | |
| `spellCasters` | objects: `name, magicTradition, spellcastingType, ability, proficiency, focusPoints, innate, perDay[11], spells[], prepared[], blendedSpells[]` | pseudo-casters exist (`Other Spells (Staves etc)`, `Cleric Font`, innate ancestry casters); `prepared` is not a subset of `spells` |
| `focusPoints`, `focus` | pool size; `{tradition: {ability: {abilityBonus, proficiency, itemBonus, focusCantrips[], focusSpells[]}}}` | |
| `formula` | array | Alchemist formulas; shape UNVERIFIED (Pathmuncher's `normaliseSource` expects `formula[].known` [src]) |
| `acTotal` | `{acProfBonus, acAbilityBonus, acItemBonus, acTotal, shieldBonus}` | `acTotal` is the sum of the other three plus 10; `shieldBonus` is `null` or a string |
| `pets` | `[{type: "Animal Companion", name, equipment:[[item,qty]], animal, mature, incredible, incredibleType, specializations[], armor}]` | the exporter can emit only `type` `"Animal Companion"`; `petType` 0. `name` packs `<nickname> - <tier> <animal>`; `incredibleType` is always present even when `incredible` is false [bundle, fixture] |
| `familiars` | `[{type: "Familiar", name, equipment: [], specific, abilities[]}]` | `petType` 1; `name` packs `<specific> (<nickname>)` |

What the build never contains: a version or remaster flag, variant-rule flags (Free Archetype is only inferable from slot keys, gradual boosts from `mapLevelledBoosts` levels outside 1/5/10/15/20, both done by Pathmuncher's `detectVariants` [src]), eidolon, construct, follower, swarm or horde data (the exporter skips `petType` 2 to 5 [bundle]), current HP or other play state, rules text, bulk or prices.

## 4. Who consumes it, and what each reads

| Consumer | How it gets the JSON | Minimum to be accepted | Fields it reads | Primary source |
| --- | --- | --- | --- | --- |
| **CritCrafter sheet function** (`critcrafterSheet`) | browser fetches `json.php?id=N` and POSTs the body; or posts a SoT hero's stored `build` | body is a JSON object with an object `build`; otherwise `422 invalid_build`. Everything else degrades through `warnings[]` | `level, class, dualClass, ancestry, heritage, background, deity, keyability, sizeName, name, abilities, attributes, proficiencies, mods, feats, specials, lores, languages, equipment, weapons, armor, money, acTotal, spellCasters, focus, focusPoints, rituals, inventorMods, specificProficiencies, pets, familiars` | `functions/critcrafter/handler.js` (`isPlainObject(parsed.build)`), `assemble.js` (`arr()` guards), `derived/hp.js` (`num()` guards), `SPEC.md` "Function boundary" |
| **Strength of Thousands heroes** | browser `fetch(json.php?id=N)`, stores `build` in `heroes/<slug>.json`; the card generator and tile logic read the stored copy | `success === true` and a truthy `build` (`extractBuildFromResponse`) | `name, class, dualClass, level, ancestry, background, abilities, attributes, proficiencies, feats, weapons, armor, acTotal, mods, lores, languages, spellCasters`; `generate_cards.py` also reads `specials, equipment, rituals, familiars, pets, focus` | `strength-of-thousands/src/domain/pathbuilder.js`, `cards/generate_cards.py` (checkout `3ad2898`); not re-verified against its published site |
| **Foundry Pathmuncher** | export id to `json.php?id=` (the id is `encodeURIComponent`-ed, no format check), or pasted JSON, or a JSON file | `getBuildFromJson`: an object; `success !== false`; `build` if an object else the object itself; then `name` is a string, `class` is a string, `feats` is an array, `abilities` is an object. Else "invalid build" | after `normaliseSource` defaults 14 arrays (`feats, specials, lores, equipment, weapons, armor, spellCasters, formula, pets, familiars, rituals, inventorMods, resistances, languages`) and 6 objects (`equipmentContainers, focus, money, mods, proficiencies, specificProficiencies`), plus `money.{pp,gp,sp,cp}` to 0 and per-caster `spells, prepared, blendedSpells, perDay, innate`: `class, dualClass, ancestry, heritage, background, deity, level, size, keyability, gender, age, alignment, name, focusPoints`, `feats` (index 4 `slotKey` for slot placement), `abilities.breakdown.mapLevelledBoosts` keys (variant detection), `pets[].type/animal/mature/incredible/incredibleType/specializations/armor/name`, `familiars[].abilities/name/specific` | `src/app/BuildParser.js`, `Pathmuncher.js`, `BFFBuilder.js`, `PetShop.js` at `0a049ef` |
| **Wanderer's Guide** (web app) | browser `fetch(json.php?id=<number>)` | `json?.success` truthy | indexes without guards in the part read: `build.class, background, ancestry, name, level, abilities.breakdown.{ancestryFree, ancestryBoosts, backgroundBoosts, classBoosts, mapLevelledBoosts['1'/'5'/'10'/'15'/'20']}, feats.map, lores.map, heritage, equipment.map, weapons.map, armor.map, money.{cp,sp,gp,pp}, spellCasters, alignment, deity, age, gender`. A missing key throws and surfaces as a generic failure | `frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts` at `f0b01b2`, lines 1-185 read |
| Others found by `research/pathbuilder-third-party-stance` (Charkeeper, Pioneer VTT, rpg-sage, pf2e-mcp, pf2e-toolbelt, Fantasy Grounds importer, Roll20 script, pf2e-sheet) | `json.php?id=` or a pasted file | not read for this ticket | not read | listed in that branch; the Fantasy Grounds, Roll20 and pf2e-sheet claims there are search-summary level only |

Two consequences for a producer.

- **The union of consumer requirements is about 20 keys**, all of which the exporter emits anyway. The cheapest safe policy is to emit all 40 keys with empty values, exactly as Pathbuilder does, because Wanderer's Guide throws on a missing key and Pathmuncher repairs only the keys it knows about.
- **CritCrafter's own consumer is the most tolerant** (it fails only on a non-object `build`), so it is the weakest test of compatibility. A producer should be tested against Pathmuncher's four-field gate and Wanderer's Guide's unguarded reads, not only CritCrafter.

## 5. Can Pathbuilder import a character from JSON, a file, a URL or an id?

**Nothing published says so, and no route is visible in the app as documented by earlier tickets. Verdict: no.** Evidence, in decreasing strength:

- **Menus [doc, from screenshots of the app]** (`pathbuilder-records/docs/06-ui-architecture.md` lines 513-553 and 689-694): *Load Character* lists local saves only (Accept, Cancel, PRD, Delete, Move); *Export JSON* opens "View JSON"; *Share Copy of Character*; *Backup and Restore*; *Custom Pack* with Export, Import, Remove (Character Options, Custom Items, Custom Pets). No "Import character" item is listed.
- **Local storage model [bundle/doc]**: a character is a raw-selection JSON string in IndexedDB `pathbuilder2e_db` > `saves`, keyed by a local UUID `webID`; the app recomputes every number on each render. The export is built on demand, client-side, from the open character and uploaded to `post_json.php`; no code path was found that reads an export back into a character [bundle] (`research/extension-computed-values`, `research/pathbuilder-webid-stability`). The export lacks the raw selections (feat slots resolve to tuples, boosts to final scores), so even a hypothetical importer would have to reverse-engineer selections.
- **Share route [bundle, owner's observation in map #621]**: `launch.html?build=N` stores `localStorage.build = N` and opens the app, which POSTs `fetch_emailed.php` and receives `{success, version, build: "<JSON string>"}` containing `characterData` (raw selections, including `hashMapPetData`). This *is* a way a character reaches the app from a URL, but it carries the saved-character shape, not the export, and rows are created only by the app's own `post_emailed.php`. A third party cannot supply its own row without calling an undocumented upload endpoint; whether that endpoint validates or accepts foreign payloads is **UNVERIFIED** and was deliberately not tested. `json.php?id=<share id>` returns 404: the two id spaces differ (#621).
- **Backup and Restore**: a whole-database backup file, restore replaces local data. Its file format is **UNVERIFIED** (not captured by any earlier ticket) and it would be the saved-character shape, not the export. A producer of that shape would have to reproduce `saves`, `saveIDs` and more; out of scope and unsupported.
- **Third-party reports**: Pathmuncher's maintainer, asked for an official route, answered "raise this with the Pathbuilder dev" (issue 59, cited in `research/pathbuilder-third-party-stance`); a Demiplane forum thread asks Demiplane, not Pathbuilder, to import Pathbuilder-format JSON; the Foundry, Fantasy Grounds and pf2e-sheet tools all go *from* Pathbuilder *to* another system. No report of any tool importing *into* Pathbuilder was found.
- **Pathbuilder's help, patch notes and author posts were not readable** (403 to the fetch tool). If a human with a browser wants to close this, read Menu > Help and Patch Notes for "import", and check the Patreon and Discord. Absence of a published route here is "none found", not "proven none".

Also relevant for risk: the export upload `post_json.php` answered `{"success":false,"error":"Invalid ID."}` in September 2026 and the author reportedly disabled it under attack (Pathmuncher issue 59, via `research/pathbuilder-third-party-stance`; the Patreon post itself was not read). The feed that produces export ids is not guaranteed.

## 6. How the shape changes, and how stable it is

| Change | Evidence |
| --- | --- |
| **No version field in the export.** Nothing in `build` says which Pathbuilder version, ruleset or remaster state produced it. The save has `remastered`, `useUpdatedSpells`, `abp` etc.; none are exported | fixtures; `08` and `13` |
| **Remaster drift is in names, not shape.** `Flat-Footed` is now `Off-Guard`, `positive`/`negative` are now `vitality`/`void`, alignment is gone (exports carry `"N"`), legacy and remaster spell and feat names coexist | `SPEC.md` last section; `13` section 4 |
| **Mixed-length tuples**: `feats` (4 or 7), `equipment` (3 or 4), both in the same array | fixtures; the 7-element feat tuple appears from the slot-tree exporter; Pathmuncher's `detectVariants` branches on `feats.some(f => f.length > 4)` and explicitly handles "exports without labels" [src], which means older exports with 4-element feats existed |
| **Older exports omit keys.** Pathmuncher's `normaliseSource` comment: "fills in fields that older Pathbuilder exports leave out (equipmentContainers, focus, blendedSpells, prepared, ...)" | [src] `BuildParser.js` line 45; consistent with `formula` missing from one fixture |
| **Seven-digit ids outgrew a six-digit UI box** (Pathmuncher 1.6.2) | Pathmuncher CHANGELOG, via `research/pathbuilder-third-party-stance` |
| **6-character alphanumeric export ids** announced 2026-12-09, numeric ids "still work". Pathmuncher's change is three one-line edits: README, `encodeURIComponent` on the id, numeric-only input attributes removed. No length, charset or case check anywhere. What a code identifies (account, character or export), whether the per-device overwrite goes away, and whether the body changes are all unknown; the owner's live app still showed a numeric `prefJsonID` on 2026-12-09 | `research/pathbuilder-new-export-ids` (#629) and `research/pathbuilder-third-party-stance` (both cited Pathmuncher commit `698eaf02`); Pathmuncher README and CHANGELOG 2.1.0 read again for this ticket [src] |
| **Author's own statements about shape stability** | none found. A 2025 Reddit remark that "the structure changes whenever the author pleases" is secondary and unread |
| **Exporter field set is small and closed**: 13 serialiser classes (`Attributes, Breakdown, Abilities, Proficiencies, SpecificProficiencies, WeaponObject, Money, ArmorObject, SpellCasterObject, FocusSpellDetails, AcObject, PetObject, FamiliarObject`) | [bundle] `research/extension-computed-values` section 1; this is the closest thing to a schema |

Stability judgement: the field set has been stable across the 26 fixtures (2026) and consumers written years apart (Wanderer's Guide, Pathmuncher) read the same names, so the *names* are de facto stable. Values and rules content are not (names drift, new feat categories appear, `specials` is open-ended). **Treat the shape as a contract by convention, with no notice of change.** Pin it with fixtures and a tripwire test, as `SPEC.md` already does for CritCrafter.

## 7. What tolerant consumers do with unknown extra fields, and how pet data can ride along

- **Pathmuncher [src]**: reads fields by name, never iterates `build` keys, never rejects unknown keys. It keeps the *entire* source in an actor flag (`flags.pathmuncher.lastImport.source`), so an extra payload would be stored in the Foundry world database with the actor (size cost only).
- **Wanderer's Guide [src]**: reads by name; ignores the rest.
- **CritCrafter function [src, SPEC]**: reads by name; only `build` being an object is validated; unknown `mods` labels and types become `warnings[]`, not errors.
- **Pathbuilder's own `json.php`** is a server copy; whether it would store or strip an extra key from a third-party upload is **UNVERIFIED**, and irrelevant while Pathbuilder does not import.
- **What does break**: adding *entries* to arrays the consumers already interpret.
  - CritCrafter's pet code treats every `build.pets[]` entry as an animal companion by default (`functions/critcrafter/pets/animalCompanion.js` line 6 and 150).
  - Pathmuncher keys companions off `pet.type === "Animal Companion"`, and lists any other `pets[].type` that is not `"Familiar"` as "unimported" in the report, so a new type would be harmless there but noisy [src: `ImportReport.unimportedPets`].
  - `familiars[]` is read for `abilities`, `name` and `specific` by Pathmuncher and CritCrafter; extra keys on a familiar entry are safe, new entries are not.

**Recommendation for the contract sketch:** carry the data Pathbuilder does not export (pet nicknames and kinds, eidolon boosts, companion maturity picks, familiar picks, follower types) in **one new top-level key inside `build`**, with a namespaced name that cannot collide with a future Pathbuilder field (for example `critcrafterPets`, versioned inside as `{ "v": 1, ... }`), and leave `pets[]` and `familiars[]` exactly as Pathbuilder would emit them for the entries Pathbuilder can represent. Placing it inside `build` rather than beside it keeps it attached when a consumer extracts `build` (as SoT and Pathmuncher do); no consumer found would reject it. The cost is that Pathmuncher stores it in the actor flag and Pathbuilder-originated exports will never contain it, so the viewer must tolerate its absence (it already tolerates absent pet data).

## 8. Contract sketch for the editor's export

**Envelope.** `{ "success": true, "build": { ... } }`. Emit `success` even for files, because Wanderer's Guide and the SoT extractor check it. Consumers that accept a bare build also accept the envelope.

**Required (every consumer found accepts the file only if these hold).** `build` is an object; `name` string; `class` string; `level` number; `feats` array; `abilities` object with the six scores and the `breakdown` object including `mapLevelledBoosts` (an object keyed by level strings, `{}` allowed only where no boosts exist; Wanderer's Guide indexes `['1']`, `['5']`... on it); `ancestry`, `heritage`, `background`, `lores`, `equipment`, `weapons`, `armor`, `spellCasters`, `money` present with Pathbuilder's types.

**Emit anyway (cheap; keeps every consumer's assumptions true).** The full 40-key set in the exporter's order, with empty values rather than omissions: `dualClass`, `xp`, `alignment`, `gender`, `age`, `deity`, `size`, `sizeName`, `keyability`, `languages`, `rituals`, `resistances`, `inventorMods`, `attributes`, `proficiencies` (all 33 keys), `mods`, `specials`, `equipmentContainers`, `specificProficiencies`, `focusPoints`, `focus`, `formula`, `acTotal`, `pets`, `familiars`.

**Computed fields the editor must produce, because the export carries totals and the consumers trust them.** These are the fields where "compatible" means "numerically equal to what Pathbuilder would have written", and the only ones a rules engine must get right for the export to be useful:

| Field | Computation |
| --- | --- |
| `abilities.<id>` | final scores from boosts and flaws (partial boosts give odd scores at levels where the variant allows them) |
| `abilities.breakdown.*` | boost sources by capitalised ability name |
| `attributes.*` | raw ancestry and class HP, the two bonus HP fields as defined in section 3, `speed`, `speedBonus`; **not** max HP |
| `proficiencies.*` | ranks 0/2/4/6/8 per statistic; no level included |
| `weapons[].attack`, `damageBonus` | full totals (rank + level when trained, ability, potency); untrained excludes level |
| `acTotal.*` | `10 + acProfBonus + acAbilityBonus + acItemBonus` with Dex cap applied; `shieldBonus` string or null, not summed |
| `spellCasters[].perDay`, `focus.*.abilityBonus` | slot counts per rank; ability modifier for focus |
| `feats` tuples | name, sub-choice, category, level, slot key, relation, parent slot; slot keys opaque but stable |

**Optional or editor-only.** `critcrafterPets` (section 7), play state (current HP, temp HP, slots used: these live in CritCrafter's table state, not the export), rules text, bulk, variant-rule flags. A `build.schema` or version marker would be a new key the Pathbuilder exporter never emits; harmless to consumers, useful to the editor.

**Not required of the producer, and not achievable.** Raw selections (`hashMap*`), `webID`, share codes, `googleFileID`: these belong to the saved-character shape, which only Pathbuilder's app consumes.

## 9. Test policy that follows

- Validate every produced file against three gates in tests: CritCrafter's handler (`build` is an object), Pathmuncher's four-field `getBuildFromJson` rule plus its `normaliseSource` key list, and Wanderer's Guide's unguarded key list from section 4. These are written down above and cheap to encode.
- Diff produced exports against the 26 committed Pathbuilder exports field by field for the same character: the committed fixtures are the only ground truth for computed fields. Note the fixtures do not cover high-rank casters, eidolon (no `pets` entry exists by design), or striking runes (`str` is empty in every fixture that has weapons); those remain **UNVERIFIED** shapes.
- Tripwire: assert the key order and set of the 40 build keys against a fixture, so a Pathbuilder change shows up as a test failure.

## 10. Open and unverified

1. Pathbuilder's own help, patch notes and Patreon posts about import or export could not be fetched (403). Anything stating "Pathbuilder has no import" is "none found in primary sources reachable without probing".
2. Backup and Restore file format, and whether Restore accepts a hand-built file: not captured.
3. Whether `post_json.php` or `post_emailed.php` would accept and serve a third-party payload: deliberately not tested (no scripted requests to Pathbuilder's servers).
4. The 6-character id semantics (per account, character or export) and any accompanying body change.
5. Shapes with no fixture: `resistances`, `formula` entries, striking rune values in `str`, `Unseen` incredible companions (code 7 is missing from the exporter table [bundle]), `blendedSpells`, casters above rank 1 other than via the 26 fixtures.
6. Strength of Thousands' *published* site behaviour was not re-checked; its source is from the owner's checkout.
7. Wanderer's Guide's `convertSpells` and `convertAttributes` guard behaviour beyond line 185 was not read.

## Sources

- Pathmuncher: `https://github.com/MrPrimate/pathmuncher` at commit `0a049efcd20c4eb875d3ef57e27d24cc21a795bb` (version 2.1.0): `README.md`, `CHANGELOG.md`, `src/app/BuildParser.js` (`getBuildFromJson`, `normaliseSource`, `detectVariants`), `src/app/Pathmuncher.js` (`fetchPathbuilder`), `src/app/PathmuncherImporter.js` (`#loadSource`: id, pasted JSON, file), `src/app/BFFBuilder.js`, `src/app/PetShop.js`, `src/app/ImportReport.js`, `src/app/ImportMemory.js`.
- Wanderer's Guide: `https://github.com/wanderers-guide/wanderers-guide/blob/f0b01b23c39bd4fea23409e974a413a23e56cd17/frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts`.
- Repo: `docs/critcrafter/SPEC.md`, `docs/critcrafter/sheet.schema.json`, `docs/critcrafter/fixtures/pathbuilder-exports/` (26 files), `functions/critcrafter/handler.js`, `assemble.js`, `derived/hp.js`, `derived/stat.js`, `pets/animalCompanion.js`; `pathbuilder-records/docs/03`, `06`, `08`.
- Earlier research branches (not merged): `research/pathbuilder-export-inventory`, `research/pet-export-shapes` (`docs/critcrafter/research/pet-export-shapes.md`), `research/extension-computed-values`, `research/pathbuilder-third-party-stance`, `research/pathbuilder-new-export-ids`, `research/pathbuilder-webid-stability`, `research/pathmuncher-missing-choices`.
- Issues: #621 (map and its first comment of starting findings on the share copy), #625, #629, #630, #639, #646.
- Strength of Thousands: owner's checkout `strength-of-thousands/src/domain/pathbuilder.js`, `cards/generate_cards.py` at `3ad2898`.
