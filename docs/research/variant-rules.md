# GM Core variant rules: what they change on a character, and how Pathbuilder records them

Research for [What do the GM Core variant rules change on a character, and how does Pathbuilder record them?](https://github.com/enmaku/portfolio-site/issues/674), part of the desktop editor map ([#639](https://github.com/enmaku/portfolio-site/issues/639)). Branch `research/variant-rules`. Written 2026-12-23.

## Answer in short

- **Remastered GM Core has only four variant rules in its Variant Rules section (Chapter 2, pp. 82 to 85):** Automatic Bonus Progression (p. 83), Free Archetype (p. 84), Level 0 Characters (p. 84) and Proficiency without Level (p. 85). Three of them change a character sheet (ABP, Free Archetype, Proficiency without Level). Level 0 Characters also does, but only below level 1.
- **Ancestry Paragon, Dual-Class, Gradual Ability Boosts and Stamina are not in GM Core.** They are legacy rules from the *Gamemastery Guide* (2020, OGL): Ancestry Paragon and Dual-Class on p. 192, Gradual Ability Boosts on p. 182, Stamina on p. 200. I found no remastered reprint. **Skill Paragon** (a Pathbuilder flag) is not a Pathfinder rule at all: it comes from the Starfinder 2e GM Core.
- That collides with two owner decisions. **Ancestry Paragon** is an MVP must-have, but it is a legacy OGL rule, so it sits outside the "remaster only" boundary. **Dual-Class** is not in the boundary either, yet two of the owner's six table characters are dual-class (Oracle / Investigator, Cleric / Witch, per [#665](https://github.com/enmaku/portfolio-site/issues/665)), and "every existing export imports with no unexplained differences" is a done criterion. The map needs a ruling on both (see "What the map needs").
- **Pathbuilder's export carries none of the variant switches.** `freeArchetype`, `abp`, `gradualAbilityBoost`, `ancestryParagon`, `useStamina`, `addLevelToProficiency` and `skillParagon` exist only in the saved character (IndexedDB, and the share-copy payload), not in `json.php` / Export JSON. The only things that reach the export are `build.dualClass` and the **feat slot keys** `Free Archetype <n>`, `Ancestry Paragon <n>` and `<Second class> Feat <n>`. An import can therefore detect Free Archetype, Ancestry Paragon and Dual-Class reliably, and cannot reliably detect ABP, Proficiency without Level, Gradual boosts or Stamina.
- **Sources:** Foundry pf2e implements Free Archetype, ABP (no skill potency), Proficiency without Level, Gradual boosts and Stamina in code, and cites GM Core pages for two of them. Ancestry Paragon and Dual-Class have no Foundry data or code (confirming [#658](https://github.com/enmaku/portfolio-site/issues/658)). They must be cited from the *Gamemastery Guide* under the OGL, which puts them in the OGL file set decided in [#660](https://github.com/enmaku/portfolio-site/issues/660), not the ORC bundle.

## Sources and method

- **Foundry pf2e** source, read from GitHub at the pinned commit `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (the commit the ingest and [#655](https://github.com/enmaku/portfolio-site/issues/655), [#658](https://github.com/enmaku/portfolio-site/issues/658) and [#671](https://github.com/enmaku/portfolio-site/issues/671) use). Files: `src/module/system/settings/variant-rules.ts`, `src/module/actor/character/automatic-bonus-progression.ts`, `src/module/actor/character/feats/collection.ts`, `src/module/actor/character/document.ts`, `src/module/actor/modifiers.ts`, `static/lang/en.json` (`PF2E.SETTINGS.Variant`). Line numbers below are for that commit. I read the files and ran nothing.
- **Archives of Nethys, as an oracle only:** used to check which variant rules are in GM Core and on which page, and to check mechanics I then confirmed in Foundry where Foundry has them. No AoN text is copied into the bundle or this repo. AoN pages checked: GM Core Variant Rules index (Rules ID 2739), ABP and Table 4-11 (2741, 2742), Free Archetype (2751), Proficiency without Level (2762); the legacy *Gamemastery Guide* pages Feats and Features (1327), Dual-Class PCs (1328), Ability Scores Variants (1299), Stamina (1378).
- **The printed books were not read** (I have no copy). Every rule below should be checked against the book page cited before its table is committed, as #656 and #658 require.
- **Pathbuilder:** the committed exports in `docs/critcrafter/fixtures/pathbuilder-exports/` (27 files, three of which use variant rules: `lithrei-woeborn.json`, `taraan-skyseeker.json`, `many-pets-oracle.json`), and the earlier bundle analysis in `pathbuilder-records/docs/03-character-model.md` §2.1 to §2.2 and §6, `05-feat-system.md` §7 and `07-rules-engine.md` §9. Pathbuilder is a record of its own behaviour here, never a rules source. **No new Pathbuilder probe was made** (see "What failed or was skipped").

## The variant rules, one by one

Legend for "In remaster": **GM Core** = in the remastered GM Core; **legacy** = *Gamemastery Guide* only, OGL.

### Summary table

| Variant | In remaster | Book citation | Foundry | Pathbuilder saved flag | Reaches the export as | Import can detect |
| --- | --- | --- | --- | --- | --- | --- |
| Automatic Bonus Progression | GM Core | GM Core p. 83, Table 4-11 | code, no skill potency | `abp` | nothing direct | no (heuristic only) |
| Free Archetype | GM Core | GM Core p. 84 | code | `freeArchetype` (+ `ignoreFreeArcheRest`, `ignoreFreeArcheAbilityReq`) | slot keys `Free Archetype <n>` | **yes** |
| Proficiency without Level | GM Core | GM Core p. 85 | code, rank values configurable | `addLevelToProficiency` (false = variant on) | nothing direct | no (heuristic only) |
| Level 0 Characters | GM Core | GM Core p. 84 | partial (boost and HP edge cases) | none (Pathbuilder levels are 1 to 20) | n/a | n/a |
| Ancestry Paragon | **legacy** | Gamemastery Guide p. 192 | **none** | `ancestryParagon` | slot keys `Ancestry Paragon <n>` | **yes** |
| Dual-Class | **legacy** | Gamemastery Guide p. 192 | **none** | `dualClass` (+ `dualClassKeyAbility`, `classArchetypeDual`, `classDualOptionalTrainedSkill`) | `build.dualClass`, slot keys `<Class> Feat <n>` | **yes** |
| Gradual Ability Boosts | **legacy** | Gamemastery Guide p. 182 | code (named "Gradual Attribute Boosts") | `gradualAbilityBoost` | maybe in `abilities.breakdown.mapLevelledBoosts` keys (unverified) | unverified |
| Stamina | **legacy** | Gamemastery Guide p. 200, Table 4-21 | code, cites GMG p. 200 | `useStamina` (+ `staminaDamage`, `spentResolve`) | nothing | no |
| Skill Paragon | **not Pathfinder** (Starfinder 2e GM Core) | n/a | none | `skillParagon` | nothing direct | no |
| Mythic | not in boundary | War of Immortals | code | `showMythic`, `mythicAsArchetypes`, `mythicAlternative` | mythic feats as entries | as Unsupported entries |

The GM Core list is the AoN index for GM Core's Variant Rules section (ID 2739: Choosing Variant Rules, ABP, Free Archetype, Level 0 Characters, Proficiency without Level; nothing else). Foundry's own setting hints agree where they cite a page: Free Archetype "from GM Core pg 84", Proficiency without Level "from GM Core pg 85", Stamina "from Gamemastery Guide pg 200" (`static/lang/en.json`, `PF2E.SETTINGS.Variant.*.Hint`). The Gradual hint cites no book.

### Automatic Bonus Progression (GM Core p. 83)

**What it changes.** Every character gains the class features of Table 4-11 by level, replacing the item bonuses of fundamental runes:
- attack potency +1 / +2 / +3 at 2 / 10 / 16 (item-bonus type "potency");
- devastating attacks (extra weapon and unarmed damage dice, like striking) at 4 / 12 / 19;
- defense potency (AC) +1 / +2 / +3 at 5 / 11 / 18;
- Perception potency +1 / +2 / +3 at 7 / 13 / 19;
- saving throw potency +1 / +2 / +3 at 8 / 14 / 20;
- skill potency: player-assigned bonuses on chosen skills, one skill +1 at 3, growing to six skills (two +3, two +2, two +1) at 20, retrainable in a week;
- Attribute Apex at 17 (one attribute modifier becomes `max(mod + 1, 4)`).

Gear changes too: fundamental (potency, striking, resilient) runes are removed and treasure is adjusted ("Adjusting Items and Treasure", AoN 2750).

**Foundry.** `automatic-bonus-progression.ts`: striking dice L20-L22, attack potency L137-L139, defense potency L141-L143, Perception and save L145-L170, rune clean-up L112-L128. Attribute Apex at 17 only under ABP: `document.ts` L306, L669-L674. Foundry offers two modes, "Allow Property Runes" and "Disallow Property Runes" (`variant-rules.ts` L59-L78); which one is rules-as-written must be checked against the book. **Skill potency is not implemented**: the setting hint says "Skill potency must currently be managed manually" (`en.json`), so the skill potency schedule must be hand-authored from GM Core Table 4-11 (already a known gap in #658).

**Pathbuilder.** Saved flag `abp`; the engine removes potency, striking and resilient runes and grants the bonuses by level (`07-rules-engine.md` §9). Nothing in the export says ABP was on. A weapon's precomputed `attack` and `acTotal.acItemBonus` would include the potency, while `weapons[].pot` would be 0, so an import could suspect ABP. No ABP export was captured, so that is untested.

**Status in the editor.** Already live in the prototype's Settings panel ([#668](https://github.com/enmaku/portfolio-site/issues/668)). The sheet function ignores ABP today (`docs/critcrafter/SPEC.md`, "Deliberately left out: ... ABP and variant rules").

### Free Archetype (GM Core p. 84) — MVP must-have

**What it changes.** An extra class feat at 2nd level and every even level after (10 slots by 20), usable only for archetype feats. The GM may limit them to one shared archetype or a themed list, or leave them open. If the group shares one archetype or a limited list, the GM may waive the rule that a set number of feats must be taken before starting a new archetype. Feats that scale with the number of archetype feats (mainly multiclass Resiliency feats) should be capped at **half the character's level** (AoN 2751, 2752, 2753).

**Interactions.**
- *Archetypes:* the dedication rule itself (two other feats from an archetype before another dedication) is the normal archetype rule in Player Core, not part of this variant. Free Archetype slots follow it unless the GM waives it.
- *Resiliency cap:* a new engine rule, "count of Resiliency-type feats ≤ ⌊level / 2⌋", shown as a warn-and-allow warning (per [#649](https://github.com/enmaku/portfolio-site/issues/649)).
- *Pets:* nothing special. Pet archetypes (Familiar Master, Beastmaster and similar) can go into Free Archetype slots like any archetype feat; `taraan-skyseeker.json` has Familiar Master Dedication in `Free Archetype 2`.
- *Dual-Class:* the cap wording is different under Dual-Class (half of total class feats); when both are on, the cap needs a decision (likely the stricter one).

**Foundry.** `feats/collection.ts` L65-L84: an extra feat group `archetype` at every even level up to the actor's level, accepting class-category feats with the `dedication` trait until a dedication is taken, then the `archetype` trait. No Resiliency cap and no GM restriction options. Free Archetype also appears as prose on a page of the `gm-screen` journal (#655), which carries no licence tag (#660), so cite the book.

**Pathbuilder.** Saved flag `freeArchetype`, plus two app-only relaxations: `ignoreFreeArcheRest` (any feat in the slot) and `ignoreFreeArcheAbilityReq` (no attribute prerequisites in those slots) (`03-character-model.md` §2.1, `05-feat-system.md` §7). **In the export**, each pick is a normal feat tuple with category `Archetype Feat` and slot key `Free Archetype <level>`:

```json
["Detective Dedication", null, "Archetype Feat", 2, "Free Archetype 2", "standardChoice", null]
```

Observed in `lithrei-woeborn.json` (level 2: `Free Archetype 2`), `taraan-skyseeker.json` (level 2) and `many-pets-oracle.json` (level 7: `Free Archetype 2`, `4`, `6`). The two relaxation flags never reach the export: a non-archetype feat in a Free Archetype slot is the only trace of `ignoreFreeArcheRest`.

### Proficiency without Level (GM Core p. 85)

**What it changes.** The proficiency bonus loses the level term: trained +2, expert +4, master +6, legendary +8. GM Core advises a **−2 untrained** modifier instead of +0 ("It's best to..."), which is a recommendation, not a hard rule. Everything else that carries a proficiency bonus (creatures, hazards, items, DCs) drops its level too, and encounter XP uses a different table. On a character sheet the effect is: every proficiency-based number (skills, saves, Perception, AC, attacks, class DC, spell attack and DC) loses the character's level, and untrained statistics drop by 2.

**Foundry.** `modifiers.ts` L392-L418 (`createProficiencyModifier`): with the variant on, the bonus is a configurable per-rank array, defaults `[-2, 2, 4, 6, 8]` (`variant-rules.ts` L96-L166), and no level is added.

**Pathbuilder.** Saved flag `addLevelToProficiency`, **true when the variant is off**. Pathbuilder applies the rank number with **no −2 untrained** (`07-rules-engine.md` §3 and §13). The export holds ranks (0, 2, 4, 6, 8), which are the same either way, so the switch does not show there directly. Only the precomputed numbers would show it: `acTotal.acProfBonus` would equal the armour rank rather than rank + level, and each weapon's `attack` would lack the level. That is a possible detection heuristic, untested because no such export was captured.

**Viewer impact.** The sheet function adds level for trained or better and says in the about text that Proficiency Without Level is not applied (`SPEC.md`, `src/features/critcrafter/about/aboutContent.js` L9). A Proficiency without Level character's export would produce "Other (from Pathbuilder)" residual lines on AC and attacks, and every skill and save would be overstated by the level.

### Level 0 Characters (GM Core p. 84)

**What it changes.** A pre-1st-level character with reduced initial proficiencies, Hit Points and starting money, plus an apprentice option (AoN 2754 to 2761). **Foundry** handles two edge cases only (`document.ts` L263: four boosts at level 0; L536: Con HP at least at level 1). **Pathbuilder** has no level 0. The MVP boundary is levels 1 to 20 (#649), so this can be ruled out of scope explicitly. It is not in the Settings panel today.

### Ancestry Paragon (legacy: Gamemastery Guide p. 192) — MVP must-have

**What it changes.** The character starts with **two** ancestry feats at 1st level and gains another at **every odd level** thereafter, which adds slots at 1, 3, 7, 11, 15 and 19 on top of the normal 1, 5, 9, 13, 17. That makes **11 ancestry feats by 20** (AoN 1327). Nothing else changes: no prerequisite changes and no caps. Feats that grant extra ancestry feats (for example Adopted Ancestry or General Training) work as normal.

**Remaster status.** Not in GM Core's Variant Rules section and not reprinted in any remaster book that I found. It is a legacy OGL rule. The owner's MVP ruling puts it in scope anyway, so it is the first legacy rule in the editor. Its slot schedule is a game mechanic, so it can be authored and cited to the *Gamemastery Guide* p. 192 with the OGL notice, in the OGL file set from #660.

**Foundry.** None (search over `src/` for "paragon" finds only Starfinder grade names, #658). Hand-author the slot schedule.

**Pathbuilder.** Saved flag `ancestryParagon`. **In the export**, each pick has category `Ancestry Feat` and slot key `Ancestry Paragon <level>`:

```json
["Innate Understanding", null, "Ancestry Feat", 1, "Ancestry Paragon 1", "standardChoice", null]
```

`many-pets-oracle.json` (level 7) has `Ancestry Paragon 1`, `Ancestry Paragon 3` and `Ancestry Paragon 7`, and **no `Ancestry Paragon 5`** (5 is a normal ancestry slot). So Pathbuilder uses exactly the odd-level schedule above. The same file shows a nested grant under a paragon slot (`Reincarnation FeatAncestry Paragon 3`, then `Reincarnation FeatAncestry Paragon 3additional lore`), so slot keys can be prefixed by a granting feat. **Correction:** `pathbuilder-records/docs/07-rules-engine.md` §9 says "extra ancestry feat at 1st and every even level"; the export shows odd levels, which matches the rule.

### Dual-Class (legacy: Gamemastery Guide p. 192)

**What it changes** (AoN 1328 to 1332):
- two classes, both advancing; the character gets the **class feats and class features of both**;
- attribute boosts, general feats, skill feats and skill increases are gained **once** per level;
- **Hit Points:** only the higher class HP per level;
- **proficiencies:** the initial proficiencies of both classes, highest rank per statistic;
- **skills:** both classes' automatic trainings, plus the larger of the two "additional trainings" counts;
- **spellcasting:** each casting class keeps its own spells separately; focus pools add together (still capped at 3 Focus Points);
- scaling feats (multiclass Resiliency) capped at half the total class feats;
- key attribute and class DC for the second class: not settled in the pages checked; check Building a Dual-Class Character (AoN 1329) against the book.

**Remaster status.** Legacy OGL, not in GM Core. **Not** in the owner's must-have list, **but** the owner's table has two dual-class characters (Oracle / Investigator and Cleric / Witch, #665). So "every existing export imports with no unexplained differences" cannot be met unless Dual-Class is modelled or explicitly accepted as an import-differences case.

**Foundry.** None. This is the largest hand-authored variant: a second class slot through the whole level progression, merged proficiencies, two spellcasting sources and the HP rule, all in engine code.

**Pathbuilder.** Saved fields `dualClass` (class name), `dualClassKeyAbility`, `classArchetypeDual`, `classDualOptionalTrainedSkill`. **In the export:** `build.dualClass` is the second class name (or `null`); the second class's feats use slot keys `<Class> Feat <n>`; `specials` lists both classes' features; `spellCasters` has one entry per casting class; `proficiencies` is already merged; there is **one** `keyability` and **one** `classhp`. Observed:
- `taraan-skyseeker.json`: Cleric / Witch, `keyability: "wis"`, `classhp: 8` (the higher of Cleric 8 and Witch 6, matching the rule), feats `Cleric Feat 2` and `Witch Feat 2`, casters `Cleric`, `Cleric Font`, `Witch` (int).
- `lithrei-woeborn.json`: Oracle / Investigator, `keyability: "cha"`, `classhp: 8`, feats `Investigator Feat 1`, `Oracle Feat 2`, `Investigator Feat 2`.

The second key attribute (`dualClassKeyAbility`) is **not** exported, so an import must infer it (for example from a caster's `ability`, Witch `int` above) or ask.

### Gradual Ability Boosts (legacy: Gamemastery Guide p. 182)

**What it changes.** Instead of four boosts at 5, 10, 15 and 20, one boost at each of 2, 3, 4, 5 (the first set), 7 to 10, 12 to 15 and 17 to 20. Within a set an attribute can be boosted only once (AoN 1299).

**Remaster status.** Legacy. Foundry renamed it "Gradual Attribute Boosts" with remaster wording but cites no book (`en.json`). I found no remastered printing. It is not in the owner's must-have list, so it can be ruled out of the MVP or brought in on the same legacy footing as Ancestry Paragon.

**Foundry.** `document.ts` L258-L270: the boosts stay in the 5 / 10 / 15 / 20 buckets, and the variant only changes how many are allowed at the current level (`4 - clamp(tier - level, 0, 4)`). The set rule therefore falls out of the bucket model.

**Pathbuilder.** Saved flag `gradualAbilityBoost`, level list `[2,3,4,5,7,8,9,10,12,13,14,15,17,18,19,20]` (`07-rules-engine.md` §9). How it reaches the export is **unverified**: `abilities.breakdown.mapLevelledBoosts` may be keyed by the actual level (2, 3, 4...) or by the set (5, 10...). No captured export uses it. Final scores are exported either way, so the editor gets correct attributes even without the flag. What it cannot recover without the flag is which level each boost came from.

### Stamina (legacy: Gamemastery Guide p. 200)

**What it changes.** Class HP is split: part becomes Hit Points (the class HP column of Table 4-21, without Con) and part becomes **Stamina Points** (the class Stamina value + Con per level). In practice it is half each, for example a fighter's 10 becomes 5 HP and 5 + Con Stamina. **Resolve Points** equal the key attribute modifier, refreshed by a full night's rest. *Take a Breather* (10 minutes, 1 Resolve) restores all Stamina. Damage takes temporary HP, then Stamina, then HP. Healing magic restores HP only. Consciousness depends on HP. A dying character may spend 1 Resolve to stabilise (AoN 1378).

**Remaster status.** **Confirmed legacy only**: not in GM Core, and Foundry's hint cites "Gamemastery Guide pg 200". This settles the question the ticket raised.

**Foundry.** `document.ts` L519-L534: HP gets `floor(classHP / 2) × level` with no Con; Stamina max `(floor(classHP / 2) + Con) × level`; Resolve max = key attribute modifier; clamps at L1885-L1909.

**Pathbuilder.** Saved flags `useStamina`, `staminaDamage`, `spentResolve`. HP uses half class HP (`07-rules-engine.md` §4.1). Nothing in the export: `attributes.classhp` is the class's normal value, and HP is recomputed by consumers. An imported Stamina character looks like a normal one.

**Editor impact if kept.** It changes the table-state HP model ([#661](https://github.com/enmaku/portfolio-site/issues/661)): a second pool, Resolve tracking, rest rules and the HP keypad. That is a significant cost for a legacy rule nobody asked for.

### Skill Paragon (Pathbuilder flag; not Pathfinder)

Pathbuilder's `skillParagon` ("extra skill increases") and its records doc's claim that it is from GM Core do not hold up. The rule is in the **Starfinder 2e** GM Core (Starfinder AoN `2e.aonsrd.com/rules/859-skill-paragon`; a Paizo forum thread says no Pathfinder book has printed it). It is outside the boundary and should leave the Settings panel discussion. A Pathfinder export using it would show surplus skill ranks, which the import-differences list handles.

## What an import must do with each flag

Pathbuilder exports never contain the switches, so "a flag the editor doesn't support" really means "evidence in the export of a rule the editor doesn't model". Suggested handling, consistent with Unsupported entries and the import-differences list in [#657](https://github.com/enmaku/portfolio-site/issues/657):

| Evidence in the export | Action on import |
| --- | --- |
| any slot key `Free Archetype <n>` | turn **Free Archetype on** for the character; map each tuple to the archetype slot at level n. A non-archetype feat there (Pathbuilder's `ignoreFreeArcheRest`) is kept and flagged as a warn-and-allow breakage. |
| any slot key `Ancestry Paragon <n>` (possibly prefixed by a granting feat's slot) | turn **Ancestry Paragon on**; map to the paragon slot at level n; strip a granting prefix with the same parser used for other nested slots. |
| `build.dualClass` not null; slot keys `<dualClass> Feat <n>` | if Dual-Class is modelled: turn it on, second class = `dualClass`, second key attribute inferred from that class's caster `ability` or asked. If not modelled: keep the second class, its feats, features and caster as **Unsupported entries** with their numbers, and list "Dual-Class is not supported" in import differences. Never drop it. |
| `mapLevelledBoosts` keys outside {1, 5, 10, 15, 20} (if that is how Pathbuilder exports it) | turn Gradual on if supported; otherwise keep final scores and list the difference. |
| `acTotal.acProfBonus` = armour rank (no level) and weapon `attack` lacking level | **suggest** Proficiency without Level; do not switch it on silently (the heuristic is untested). |
| weapon `attack` / `acItemBonus` include potency with no potency rune | **suggest** ABP; ask. |
| nothing (Stamina, Skill Paragon) | cannot be detected; the user turns the variant on in Settings if it is supported. |

**On export** the editor must write the same slot keys (`Free Archetype <n>`, `Ancestry Paragon <n>`, `<Class> Feat <n>`) and `dualClass`, because those are the only traces consumers can read. The switches themselves have no export field. Variants that change numbers (ABP, Proficiency without Level, Stamina) should also be recorded in the namespaced CritCrafter key inside `build` (as decided for pets in [#646](https://github.com/enmaku/portfolio-site/issues/646), for example `critcrafterVariants`). The sheet function can then stop assuming default rules for editor-produced exports.

## What the map needs (decisions and follow-ups)

1. **Rename the boundary item.** "GM Core variant rules" literally means ABP, Free Archetype, Proficiency without Level (and Level 0). The owner's Ancestry Paragon ruling adds one legacy *Gamemastery Guide* rule. The boundary text should say so, with Ancestry Paragon cited to GMG p. 192 under the OGL file set.
2. **Dual-Class ruling needed.** It is legacy and has no Foundry support, but two table characters use it. Options: (a) model it in the MVP (largest variant: second class progression, merged proficiencies, two casters, HP, focus pool); (b) import it as Unsupported entries and relax the done criterion for those two characters. Worth its own ticket.
3. **Rule out of the MVP** (suggested, owner to confirm): Stamina (legacy, changes the HP/table-state model), Gradual Ability Boosts (legacy, not asked for), Level 0 Characters (below the level 1 to 20 boundary), Skill Paragon (Starfinder). The Settings panel placeholders for Stamina and Gradual would then go, or stay disabled with a "not supported" note.
4. **Proficiency without Level:** in GM Core, so in the boundary. Decide the untrained value: GM Core's recommended −2 (Foundry's default) or +0 (Pathbuilder). Rules-first (memory: derived numbers follow the rules) points to −2, perhaps as an option.
5. **ABP skill potency and the property-rune mode** must be hand-authored and checked against GM Core p. 83 (Foundry lacks skill potency, and its two modes need checking against the book).
6. **Free Archetype extras:** the Resiliency cap (half level) as a warning; whether to offer the GM's "one shared archetype / waive the two-feat rule" options (Pathbuilder offers similar relaxations).
7. **Viewer:** the sheet function's default-rules assumption is wrong for Proficiency without Level and ABP characters. A follow-up should decide whether the function reads a namespaced variant key from editor exports.
8. **Capture** one throwaway Pathbuilder export each with ABP, Proficiency without Level, Gradual and Stamina on, to confirm the heuristics and the `mapLevelledBoosts` keys above.

## What failed or was skipped

- **No new Pathbuilder probe.** The owner's Chrome was attached, but I did not create throwaway characters. The existing exports answer Free Archetype, Ancestry Paragon and Dual-Class. ABP, Proficiency without Level, Gradual and Stamina export behaviour is inferred from the bundle analysis and the export's field list, and is marked unverified.
- **No printed book read.** GM Core and *Gamemastery Guide* page numbers and mechanics come from the AoN oracle and Foundry's citations. They need a check against the books before tables are committed.
- "No remastered reprint" of Ancestry Paragon, Dual-Class, Gradual and Stamina is a negative from the GM Core index, Foundry's settings and a web search. I did not check every widened-boundary title page by page.
