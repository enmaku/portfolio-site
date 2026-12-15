# How much of Player Core 1 and 2 (and GM Core variants) is machine-readable in the Foundry pf2e packs

Research for wayfinder ticket #655 (map #639, the desktop editor). Date: 2026-12-15. Builds on #647 (`research/editor-rules-data-sources`) and #648 (`research/builder-engine-prior-art`); bundle shape per ADR 0033. Not legal advice.

Facts are marked **(measured)** when I computed them from the pack JSON in this session, **(heuristic)** when they depend on a regex or keyword rule I wrote, and **(unverified)** when I could not confirm them.

## Method

- Source: local checkout `/Users/enmaku/code/foundry-pf2e`, read only, HEAD `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (2026-11-22, "Add some missing localizations. (#23763)"), the same commit the ingest is pinned to. The checkout has **no `src/`** (only `packs/` and root files), so anything the system keeps in TypeScript is invisible here.
- I parsed 20,830 JSON documents from 21 packs (ancestries, ancestry-features, backgrounds, classes, class-features, feats, heritages, spells, equipment, familiar-abilities, pathfinder-monster-core, actions, and the effect packs). Documents were treated as untrusted data (parsed with `json`, nothing executed). Pack folders are nested (`feats/class/fighter/level-1/...`), so the walk is recursive.
- **Boundary membership** = `system.publication.title` equal to `Pathfinder Player Core`, `Pathfinder Player Core 2`, `Pathfinder GM Core` or `Pathfinder Monster Core`. Monster Core actors keep the tag under `system.details.publication` instead (all 492 carry `Pathfinder Monster Core`). Every boundary entry is `remaster: true`, licence `ORC` (the 492 Monster Core actors have the tag at actor level and are ORC; **(measured)**).
- Books other than these four, even if reprinted from them, are out. This under-counts in one place (see "Entries I could not classify"). Class-feature membership was cross-checked by resolving each boundary class's `items` map (the features it grants).
- A "rule element" is an object in `system.rules[]` (`key` is the kind). I also count `system.subfeatures` (structured proficiency, sense and language grants), which is not a rule element but is machine-readable and carries most proficiency progression. For this document I sort every entry into one tier, in this order: **sheet-number** (has at least one of ActiveEffectLike, FlatModifier, BaseSpeed, MartialProficiency, Sense, Resistance, Weakness, Immunity, DexterityModifierCap, CreatureSize, TempHP, SpecialResource, CraftingAbility, ActorTraits), **choice/grant only** (ChoiceSet or GrantItem but none of the above), **subfeatures only**, **play-time only** (rule elements that only matter at the table: RollOption, Note, AdjustDegreeOfSuccess, DamageDice, Strike, ItemAlteration, Token*, and similar), **none**.
- "None" does **not** mean unstructured for categories that have native fields (ancestries, classes, backgrounds, spells, weapons, armor). Those are covered in the next section.

## Headline

- 4,845 boundary documents: 4,353 outside Monster Core plus 492 Monster Core actors. **1,435 of the 4,353 (33%) carry at least one rule element; 744 carry a sheet-number element; 114 more are structured only through `subfeatures`; 171 have only ChoiceSet/GrantItem.** 2,855 (66%) have no rule element and no subfeatures. 3,038 rule-element instances in total.
- The 66% "none" is mostly not a hole: about 1,580 of them are weapons, armor, shields, spells, runes, treasure, consumables, ammo, ancestries, classes and backgrounds, whose numbers live in native fields (or that are inventory with no build effect). The real exposure is feats, class features and heritages (see the gap list).
- Rule elements are **not** where the character-building tables are. Class progression, ancestry and background boosts, feat-slot levels and proficiency increases are in native class/ancestry/background fields and in `subfeatures`. Rule elements mostly encode feat effects and choice/grant wiring.

## Coverage by category

| Category | Entries | Any rule element | sheet-number | choice/grant only | subfeatures only | play-time only | none |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ancestries | 16 | 0 | 0 | 0 | 0 | 0 | 16 |
| Ancestry features | 10 | 7 | 2 | 1 | 0 | 4 | 3 |
| Heritages | 106 | 93 | 64 | 15 | 0 | 14 | 13 |
| Backgrounds | 63 | 9 | 5 | 4 | 0 | 0 | 54 |
| Classes | 16 | 3 | 3 | 0 | 0 | 0 | 13 |
| Class features | 341 | 237 | 106 | 57 | 84 | 23 | 71 |
| Feats: ancestry | 403 | 246 | 130 | 27 | 8 | 89 | 149 |
| Feats: class | 904 | 352 | 107 | 28 | 2 | 217 | 550 |
| Feats: general | 31 | 18 | 16 | 1 | 0 | 1 | 13 |
| Feats: skill | 153 | 46 | 21 | 2 | 0 | 23 | 107 |
| Feats: archetype (incl. 51 dedications) | 326 | 138 | 86 | 33 | 20 | 19 | 168 |
| Spells: cantrips | 48 | 0 | 0 | 0 | 0 | 0 | 48 |
| Spells: ranked 1 to 10 | 377 | 2 | 0 | 0 | 0 | 2 | 375 |
| Spells: focus | 203 | 3 | 0 | 0 | 0 | 3 | 200 |
| Spells: rituals | 35 | 0 | 0 | 0 | 0 | 0 | 35 |
| Equipment: weapons | 220 | 78 | 39 | 1 | 0 | 38 | 142 |
| Equipment: armor | 35 | 14 | 10 | 1 | 0 | 3 | 21 |
| Equipment: shields | 26 | 6 | 4 | 0 | 0 | 2 | 20 |
| Equipment: etched runes | 73 | 0 | 0 | 0 | 0 | 0 | 73 |
| Equipment: worn/held magic items | 320 | 157 | 134 | 0 | 0 | 23 | 163 |
| Equipment: consumables | 393 | 1 | 0 | 0 | 0 | 1 | 392 |
| Equipment: ammo, backpacks, kits | 47 | 8 | 1 | 0 | 0 | 7 | 39 |
| Equipment: treasure | 152 | 0 | 0 | 0 | 0 | 0 | 152 |
| Familiar abilities | 55 | 17 | 16 | 1 | 0 | 0 | 38 |
| **Total (excl. Monster Core)** | **4,353** | **1,435** | **744** | **171** | **114** | **469** | **2,855** |
| Monster Core actors | 492 | n/a on actor (375 have rules on embedded items) | | | | | |

Book split of the 4,353: Player Core 1,879, Player Core 2 1,708, GM Core 758 (all equipment plus one spell), Monster Core 8 (equipment and spells, besides the 492 actors). GM Core contributes no feats, classes or spells of note; its content in the packs is equipment (including all 73 etched runes) and 22 actions.

### What the "none" rows actually hold (native fields)

- **Ancestries (16, 8 from each book)**: `hp`, `speed`, `size`, `boosts` (3 slots each, free slots as the full ability list), `flaws` (1 each), `languages` plus `additionalLanguages` (candidate list and count), `vision`, `reach`, and granted `items`. All 16 have all of these. Measured on 16 of 16.
- **Heritages (106)**: 99 link to an ancestry (`ancestry.uuid`); the 7 versatile heritages (Aiuvarin, Changeling, Dhampir, Dragonblood, Dromaar, Duskwalker, Nephilim) have no link, only the folder.
- **Classes (16: PC1 Bard, Cleric, Druid, Fighter, Ranger, Rogue, Witch, Wizard; PC2 Alchemist, Barbarian, Champion, Investigator, Monk, Oracle, Sorcerer, Swashbuckler)**: all 16 have `hp`, `keyAbility`, `trainedSkills` (fixed plus `additional`), `perception`, `savingThrows`, `attacks`, `defenses`, `spellcasting` (rank at level 1), `classFeatLevels`/`ancestryFeatLevels`/`generalFeatLevels`/`skillFeatLevels`/`skillIncreaseLevels` (level lists), and an `items` map of granted class features with level. Rogue and Investigator list skill increases at every level 2 to 20; the rest at 3,5,...,19; ancestry feats at 1,5,9,13,17 for all. Measured.
- **Backgrounds (63)**: all 63 have `boosts`; 54 have `trainedSkills.value`, 41 name a Lore, 54 grant a feat through `items`. Thirteen lack one of the skill or feat grant as plain data; roughly five (Amnesiac, Haunted, Blessed, Raised by Belief, Hermit-style choices) appear to carry the missing piece only in prose (I did not read each description, so the exact number is **unverified**).
- **Spells (663 ranked, cantrip, focus, ritual)**: `level`, `traits.traditions`, `time`, `range`, `target`, `area`, `duration`, `defense`, `damage` (formula, type, kinds), `heightening` (interval or fixed, per-rank damage), `overlays` (variant forms such as Heal). Counts (measured): traditions on 377 of 377 ranked spells and 32 of 48 cantrips; damage on 86 ranked, 17 cantrip, 50 focus; heightening on 113 ranked, 21 cantrip, 53 focus (136 interval and 49 fixed across all 663); defense on 157 ranked, 15 cantrip, 62 focus. Spell *effects* are prose (rule elements on 5 spells); the separate `spell-effects` pack has 203 boundary effect items with rules (200), but those are play-time buffs.
- **Weapons (220)**: damage die and type 211, group 218, category 220, traits 217, price 212, range on 62 (the ranged ones). **Armor (35)**: AC bonus, Dex cap, check penalty and speed penalty on all 35, strength on 34, group on 31. **Shields (26)**: hardness, HP and speed penalty on all. Measured. Base items also carry a `runes` field (potency, striking, resilient, property) used by 28 specific magic weapons and some armor.
- **Monster Core actors (492)**: all have level, AC, HP, perception, saves, ability mods and skills; 491 have speed. 2,402 action items, 2,020 spell items, 1,031 melee items; 375 creatures have rule elements on embedded items (RollOption 316, FlatModifier 305, DamageDice 137, Aura 106, CreatureSize 37). 89 carry the `animal` trait (levels -1 to 15). The packs do not say which Monster Core creatures serve as pets (**unverified**); see Pets.

## Rule-element kinds and how often they occur

Counts are **entries** (boundary, excluding Monster Core) that contain at least one element of that kind; instances in parentheses.

| Kind | Entries | (Instances) | Build relevance |
| --- | --- | --- | --- |
| FlatModifier | 391 | (454) | numbers: HP, skills, AC, speed, saves, items |
| RollOption | 277 | (313) | play-time predicate flags |
| ItemAlteration | 272 | (422) | mostly description and trait rewrites per class (shared features) |
| ActiveEffectLike | 267 | (399) | sets ranks, flags, fields on the actor; the main "build" element |
| GrantItem | 264 | (317) | feature/feat/spell granting (82 templated by a ChoiceSet) |
| Note | 189 | (255) | play-time text |
| ChoiceSet | 144 | (165) | the level-up choice prompts |
| AdjustDegreeOfSuccess | 93 | (102) | play-time |
| AdjustModifier | 61 | (92) | stacking tweaks |
| Resistance | 46 | (71) | build (defenses) |
| DamageDice | 46 | (52) | attack damage |
| BaseSpeed | 34 | (n/a) | build (speeds) |
| CriticalSpecialization | 33 | | weapon crit effects |
| Sense | 31 | | build (senses) |
| Strike | 30 | (70) | attack definitions (unarmed grants) |
| MartialProficiency | 25 | | build (new proficiency categories) |
| AdjustStrike | 25 | | play-time |
| EphemeralEffect, DamageAlteration, TokenLight, TokenEffectIcon | 15, 14, 14, 14 | | play-time or cosmetic |
| ActorTraits | 13 | | build (traits) |
| Aura | 12 | | play-time |
| CraftingAbility | 10 | | build (formula books) |
| DexterityModifierCap | 7 | | build (armor cap tweaks) |
| Weakness 4, MultipleAttackPenalty 4, RollTwice 4, SpecialResource 3, SubstituteRoll 2, CreatureSize 2, Immunity 1, TempHP 1 | | | various |

**ActiveEffectLike paths (measured, instance counts).** 161 set a skill rank (`system.skills.<skill>.rank`); the rest are a tail of flags and counters: `flags.system.wildShapeForms` 14, `system.attributes.familiarAbilities.value` 12, per-class dedication counters (`flags.system.<class>DedicationCount`, 6 or 7 each for monk, champion, fighter, barbarian, ranger), `system.proficiencies.defenses.<medium|heavy|light>.rank` 13, `system.proficiencies.attacks.*.rank` about 9, `system.saves.*.rank` 4, `system.proficiencies.spellcasting.rank` 4, `system.build.languages.max` 5, `system.attributes.ancestryhp` 6, `system.attributes.dying.recoveryDC` 6, bulk and crafting-slot paths. This tells the engine author which actor fields the elements address; the field semantics are defined in the (absent) system source.

**ChoiceSet by choice source (instances):** item filter (a tag such as `wizard-arcane-school` or `cleric-doctrine`) 74; explicit list 75; config or path lists (skills 7, creature traits 2, saves 1, weapon groups 3, deity domains 2) 15; one other. So most choices are resolved by finding items tagged in the packs, which means the editor has to index `traits.otherTags` (e.g. `sorcerer-bloodline`, `druid-order`, `cleric-doctrine`).

**GrantItem resolution (measured):** 317 GrantItem elements. 212 resolve to an entry inside the boundary; 82 are templated from a ChoiceSet result and so resolve at choice time; 21 point at the `conditions` pack (resolvable once `conditionitems` is mapped to it; cosmetic for a build); 1 points to the legacy Core Rulebook action Flurry of Blows (Monk's Flurry); 1 points to a Lost Omens Character Guide item (Lucky Keepsake). No boundary GrantItem is dangling in a way that blocks a build.

**Level dependence:** 199 boundary entries have formulas or predicates on character level (`@actor.level`, `@item.level`, `self:level`, comparison predicates): class features 34, ancestry feats 46, class feats 39, archetype feats 34, heritages 19, magic items 9, skill feats 6, general feats 6, three familiar abilities, one focus spell and one weapon (**heuristic**: regex over the serialized rules; some are play-time). Typical: Toughness `FlatModifier hp @actor.level`; heritages that scale resistances or senses with level.

## What is structured, mechanic by mechanic

| Mechanic | Where it lives | Verdict |
| --- | --- | --- |
| Ancestry HP, speed, size, boosts, flaws, vision, languages | native ancestry fields | structured (16 of 16) |
| Background boosts, trained skills, lore, granted feat | native background fields | structured for 50 to 58 of 63, rest partly prose |
| Class HP per level, key ability, level-1 ranks (perception, saves, attacks, armor, spellcasting) | native class fields | structured (16 of 16) |
| Feat-slot levels (ancestry, class, general, skill) and skill-increase levels | native class fields | structured (16 of 16) |
| Class feature grants by level | class `items` map, resolved to class-feature entries | structured; 5 granted features are published outside the boundary (see below) |
| Proficiency increases after level 1 (saves, perception, weapons, armor, spellcasting rank, class DC) | `subfeatures.proficiencies` on 104 class features and about 47 feats, plus a few AELike | structured. I rebuilt per-class timelines for all 16 classes from this data; spot checks against rules I know (Wizard saves and perception, Fighter perception/Fortitude/Reflex, Rogue and Investigator skill increase every level) matched. I did not diff every class against the printed tables, so completeness is **unverified**. Cleric doctrines and Monk Path to Perfection take effect in sub-features chosen by a ChoiceSet, so a timeline needs the choice resolved. |
| Ability boosts at 5/10/15/20 and the partial-boost rule | not in packs | **gap** (a 5-row table) |
| Proficiency bonus (rank + level), max skill rank by level, HP formula, AC/save/perception/DC formulas | not in packs (engine code) | **gap** (formulas, no data) |
| Skills list and key abilities, languages list, sizes, vision types | no skills pack; languages only as names inside ancestries | **gap** (small enumerations) |
| Spell slots per day by rank and level, spells known, cantrips, max rank by level, focus points | not in packs. `spellcasting: 1` on the class is a rank only; the Wizard Spellcasting feature just grants "Cast a Spell" | **gap** |
| Spell lists per tradition | `traits.traditions` on every ranked spell | structured |
| Focus, domain, bloodline, school, patron, mystery and hex spell mapping | class trait on the spell (cleric 73, sorcerer 30, oracle 24, wizard 14, monk 13, witch 13, ranger 11, bard 10, druid 9, champion 6 = 203 focus spells); the grant link is in the feature description | **partial**: 144 of 203 focus spells are linked by `@UUID` from some description, 59 are not; 0 are reached by a GrantItem. Domains: the 61-page `domains` journal is prose, and deities are not in the boundary (see gaps). |
| Prerequisites | `system.prerequisites.value[].value` free text | **gap**: see below |
| Archetype structure (dedication to feats, multiclass spellcasting, "two feats before another dedication") | folder name (53 archetype folders, 51 dedications), the `archetype`/`dedication`/`multiclass` traits, prereq text "X Dedication" (222 non-dedication archetype feats name a dedication) and 7 per-class dedication counters as AELike flags | **partial** |
| Feat categories, level, traits, rarity, action cost | native feat fields | structured |
| Armor, weapon and shield base stats | native fields | structured |
| Rune effects | none; all 73 rune items have empty `rules` and no numeric fields (their effect is applied by system code from item `runes` slugs) | **gap** |
| GM Core variant rules (Free Archetype, Ancestry Paragon, Gradual Ability Boosts, Automatic Bonus Progression, Dual-Class, Proficiency Without Level, Stamina) | no entries in the packs, except Free Archetype as prose on a page of the `gm-screen` journal; the others are not present (a text search for each name found nothing else outside bestiary mentions) | **gap**. The variant list is from my memory of GM Core, not read from a primary source here (**unverified**). |

## The gap list

Each item says what is missing and how I decided it.

1. **Spellcasting tables (all caster classes and archetype spellcasting).** No slot, repertoire, spells-known, cantrip or max-rank data anywhere in the boundary packs. Needed for Bard, Cleric, Druid, Oracle, Sorcerer, Witch, Wizard (7 of 16 classes), the Basic/Expert/Master spellcasting archetype feats (25 feats carry a `spellcasting` rank in `subfeatures`, but no slot table), Champion and other focus-pool users. The class-specific extras (Cleric font slots, Sorcerer bloodline slot, Wizard school slot, Alchemist formula counts via `crafting.entries...maxSlots`, partially in 4 AELike) are partly structured; the main tables are not.
2. **Prerequisites (995 of 1,817 boundary feats, 55%, have one or more).** All are free text. By my regex classification (**heuristic**): feat or feature names 600 or so, skill/save/perception ranks about 300, ability scores 26, spellcasting/focus 10, ancestry/heritage/class-feature 77, and **92 clauses in 91 feats (9% of the feats that have prerequisites) fall through** to prose such as "low-light vision", "lay on hands", "follower of a specific religion", "a familiar", "class granting no more Hit Points per level than 8 + your Constitution modifier", "you have died at least once". The classifier is loose (the skill pattern accepts anything after "trained in"), so the 92 is a floor on what a stricter parser leaves unstructured. Breakdown of feats with a prerequisite: ancestry 97 of 403, class 415 of 904, skill 152 of 153, archetype 318 of 326, general 13 of 31.
3. **Boost levels and the build constants.** Ability boosts at 5/10/15/20, partial boosts at 18+, proficiency bonus formula, rank caps by level, HP, AC, saves, DCs, bulk and speed formulas, skill and language enumerations. None is data in the packs; Foundry holds them in TypeScript that this checkout does not contain (**unverified** where).
4. **Feat and feature effects with no rule element and no subfeature.** Among entries with no structure at all (tier none, excluding categories that use native fields): class features 71, class feats 550, ancestry feats 149, archetype feats 168, skill feats 107, general feats 13, heritages 13, ancestry features 3, familiar abilities 38. Splitting these by whether they are activities and whether the text mentions sheet quantities (**heuristic** keyword match on proficiency, Speed, Hit Points, languages, senses, resistance, spell slots, focus points, numeric item/status/circumstance bonuses, "increase your"):

   | Category | Activities (action/reaction/free) | Passive, keyword hit | Passive, plain |
   | --- | --- | --- | --- |
   | Class feats | 261 | 98 | 191 |
   | Ancestry feats | 73 | 24 | 52 |
   | Archetype feats (incl. dedications) | 65 | 45 | 58 |
   | Skill feats | 9 | 57 | 41 |
   | General feats | 2 | 3 | 8 |
   | Class features | 1 | 39 | 31 |
   | Heritages | 0 | 4 | 9 |
   | Ancestry features | 0 | 1 | 2 |
   | Familiar abilities | 1 | 15 | 22 |
   | **Total** | **412** | **286** | **414** |

   Activities are play-time; their cost and traits are structured but their effect is prose. The 286 keyword hits are the likeliest to change a sheet number (Deep Lore, Additional Lore, Sign Language, Monster Hunter, Druid Spellcasting and similar), but the match is crude: I eyeballed a sample and many hits are situational. Treat 286 as an upper bound for "needs hand authoring to change the sheet", and the 414 plain passives as "needs a human decision that they have no sheet effect".
5. **Class features without data worth naming.** Class spellcasting features themselves (`Cleric/Druid/Oracle/Sorcerer/Witch/Bard Spellcasting`, `Spell Repertoire`, `Signature Spells`, `Bloodline Spells`, `Composition Spells`, `Revelation Spells`, `Devotion Spells`, `Hexes`), `Raging Resistance`, `Revitalizing Rage`, `Double Brew`, `Combat Flexibility`, `Improved Flexibility`, `Oracular Curse` ladders (`Major Curse`, `Extreme Curse`), `Divine Access`, `Panache`/`Stylish Tricks`, `Magnum Opus`, `Archwizard's Spellcraft`, `Miraculous Spell`, `Primal Hierophant`, `Perfected Form`, `Flurry of Blows`, `Powerful Fist` and the per-class `Greater Weapon Specialization`. These sit at 2 to 9 per class; the per-class lists are in "Appendix A".
6. **Rune effects (73 runes, all from GM Core).** Empty `rules`, no structured effect. Composition: 12 fundamental (Weapon Potency +1..+3, Armor Potency +1..+3, Striking, Greater, Major, Resilient, Greater, Major), 6 Reinforcing (shield hardness/HP), 55 property runes (35 weapon, 20 armor). The editor needs numbers only from the fundamentals (attack and AC bonuses, damage dice, save bonus) and the energy and resistance runes; the rest are prose.
7. **Focus, domain, bloodline, school, order, mystery and patron spell mapping.** 59 of 203 focus spells are not linked from any boundary description, and none are reached by GrantItem. Domain-to-spell mapping lives in prose (the `domains` journal) and, for deities, outside the boundary.
8. **Deities.** Zero entries in the `deities` pack are tagged Player Core, Player Core 2, GM Core or Monster Core; all 483 come from other sources (Lost Omens Divine Mysteries 340 and so on). Clerics and Champions need a deity (domains, font, divine skill, favored weapon, sanctification, and for clerics the granted spells). The Foundry deity data has these fields (`domains.primary/alternate`, `font`, `skill`, `weapons`, `spells`, `sanctification`), but sourcing the deity list for the editor is a boundary decision, and ORC Reserved Material may exclude deity names as proper nouns (the #647 note). **Unverified** which deities Player Core itself lists.
9. **GM Core variant rules.** Not in the packs as data (see mechanic table). Each is a small schedule, but each is hand-authored and has engine consequences (extra feat slots, extra boosts, item bonuses).
10. **Pets.** See next section.
11. **Archetype relation data.** Dedication rules and feat grouping can be derived from folder names and prereq text, but there is no archetype pack; the 271-page `archetypes` journal is prose.
12. **Backgrounds with prose-only grants** (about 5 of 63) and **heritages without data** (13 of 106; 4 with numeric keywords: Spellhorn Kobold, Lotus Leshy, Wellspring Gnome, Fruit Leshy).

## Pets, companions, familiars, eidolons

- **Familiars:** 55 boundary familiar abilities (Player Core 50, Player Core 2 5); 17 have rules (ActorTraits 5, BaseSpeed 5, ChoiceSet 4, Sense 3, FlatModifier 2, Resistance 2). The master-derived numbers (5 HP per master level, AC/saves/perception/skills from the master, 2 abilities plus extras) are not data in the packs. About fifteen boundary feats and features (Familiar, Enhanced Familiar, Incredible Familiar, the ancestry familiars, the Familiar Master archetype ones) wire familiars up by prose and a few GrantItem/AELike (`system.attributes.familiarAbilities.value`).
- **Animal companions:** no pack carries base stats (confirmed again: no companion pack; consistent with `research/pet-base-data`). Boundary has the Ranger and Druid companion feats (`Animal Companion`, `Mature`, `Incredible`, `Specialized`, `Masterful`, Beastmaster archetype ones) as prose (a minority carry a GrantItem or ActiveEffectLike). The base-stat tables are **already hand-committed** in this repo (`functions/critcrafter/data/pets/animal-companions.json`, 207 KB, taken from a third-party Foundry module plus Pf2eTools per ADR 0032), so this is not new work for the editor, but its licence review is the existing `licence-review.json`.
- **Eidolons:** zero boundary entries. Summoner is not in Player Core 1/2 or GM Core; its 32 class-feature documents are Impossible Magic, Secrets of Magic, Rage of Elements and Battlecry! (**measured**). If the editor imports a Summoner it falls to the "Unsupported entry, pass-through" path in #649; the existing `eidolons.json` and `legacy-eidolons.json` already cover the pet-answer side.
- **Monster Core for pet stats:** the 492 actors are fully structured stat blocks (see above), so any pet that is a Monster Core creature has structured level, AC, HP, saves, skills and attacks. The mapping from a pet kind to a Monster Core entry is not in the packs.

## Entries I could not classify, and boundary-edge cases

- **Granted from outside the boundary (5):** `Perception Expertise` and `Will Expertise` (Rage of Elements), `Weapon Specialization` (Guns & Gears), `Eye for Numbers` (an Advanced Player's Guide feat granted by a background) and `Clan Dagger` (Core Rulebook ancestry feature granted by Dwarf). Boundary classes list Weapon Specialization and Perception/Will Expertise in their `items` map, so a bundle built strictly by `publication.title` would have dangling class-feature grants. Fix: build the bundle as the boundary plus the transitive closure of `items` and GrantItem targets. 5 entries are enough to matter. (Measured by resolving every class, ancestry and background `items` entry; I did not run a closure on feat GrantItem targets beyond the 2 outside hits listed above.)
- **Legacy duplicates:** 28 class features, 31 feats and 65 spells are tagged `Pathfinder Core Rulebook` (OGL, `remaster: false`) in the same packs. They are outside the boundary by title, and no boundary entry has a same-name twin in the same pack, so there is no name collision inside a pack. Some may be needed by the closure (Flurry of Blows, Clan Dagger above).
- **No publication title (2):** `class-features/runesmith/assured-runic-crafter.json` and `actions/archetype/hellbreaker/hellbreaker-strike.json`; neither is a boundary candidate (Runesmith and Hellbreaker are not Player Core).
- **Actions and conditions** were not part of the ticket's category list. For information: 166 boundary actions (PC1 108, PC2 36, GM Core 22; 16 with rules) and 43 conditions (19 with rules).
- **71 documents have no `system` block** (macros, journals-in-packs); they are not boundary content.
- **Completeness against the printed books is unverified.** I can show what Foundry has tagged as these four books, not that it has every Player Core entry. Counts that look right by memory: 16 classes (8 and 8), 16 ancestries, 51 dedications.
- **Mixed-book entries:** `publication.title` is a single value per entry; an entry reprinted in two books carries only one title, so a reprint tagged with a non-boundary book is silently out. Not quantified.

## Rough sizing of the hand-authored remainder (estimate, not measurement)

Person-day figures are my judgement from the item counts above, assuming an engineer who already has the Foundry data loaded and a checker against the committed Pathbuilder fixtures. They are not benchmarked.

| Remainder | Size | Rough effort |
| --- | --- | --- |
| Engine constants: boost schedule, proficiency formula, rank caps, HP/AC/save/DC formulas, skills (about 16 plus Lore), languages (about 30), sizes, vision | under 100 table rows plus code | 2 to 4 days |
| Spellcasting tables: slots by level (20 by 10 ranks), repertoire sizes (spontaneous classes), cantrips, focus pool, multiclass casting, per-class extras | 3 to 5 tables, a few hundred cells | 3 to 5 days |
| Prerequisite parser plus structured prerequisites | parser for about 900 recognizable clauses; 92 or more clauses by hand; a "cannot verify" fallback | 5 to 8 days |
| Rune effects | 12 fundamental (numeric), about 20 to 30 property runes with numbers (energy damage, resistance), rest prose | 2 to 3 days |
| Focus, domain, bloodline, school, patron mapping | 59 unlinked focus spells; derive the other 144 from description links; domains and deities | 3 to 4 days |
| Feat and feature effects (286 keyword-hit passives to author or rule out, 414 plain passives to confirm have no sheet effect, 412 activities to accept as prose) | about 700 entries to review, about 100 to 200 likely to need real authoring | 8 to 15 days |
| Variant rules (Free Archetype, Ancestry Paragon, Gradual Boosts, ABP, Dual-Class, PwL, Stamina) | 7 small schedules plus engine switches | 3 to 5 days |
| Heritage, background and class-feature leftovers (13 heritages, about 5 backgrounds, about 70 class features, about 25 of them mechanically significant) | about 100 entries | 3 to 5 days |
| Pets (familiar master-derived numbers) | already committed for companions and eidolons; a small familiar table | 1 to 2 days |
| Verification against exports and the printed tables | open-ended | not sized |
| **Total** | | **about 30 to 51 person-days (6 to 10 weeks)** before verification |

This is data and table work, separate from the engine estimates in #648 (4 to 10 weeks for selections-only; the two overlap in places and I have not netted them out). It assumes the "nothing text-only" rule is read strictly for the 700 feat and feature entries; if activities and situational passives may stay as prose with structured metadata (action cost, traits, level), the feat-effects row drops to about 3 to 6 days and the total to about 25 to 42 days. The owner's reading of "text-only" in #649 is the single biggest lever on this number.

## Open uncertainties

- Foundry TypeScript source (`src/`) is not in the checkout, so where boosts, proficiency formulas, spell slots and rune effects live is **unverified**; I infer they are in code only because the packs have no data for them.
- The tier classification groups kinds by my judgement of build relevance; the play-time group (RollOption, Note, AdjustDegreeOfSuccess, DamageDice, Strike, ItemAlteration, Token*) could hide numbers an engine would want (DamageDice on a feat can change attack damage). Counting them as "sheet-number" would move about 469 entries from the play-time column.
- The prerequisite and keyword classifications are regex-based and were not manually audited.
- The checkout is two weeks behind the day of writing; the weekly releases may have added entries.
- Whether Foundry's per-entry `title` is complete for Player Core reprints inside non-core books is not checked.
- No Pathbuilder or Archives of Nethys data was used. Rules facts I cite from memory (GM Core variant list, class progression spot checks) are labelled; none were looked up on those sites.

## Appendix A: class features with no rule element and no subfeature, per boundary class (from the class `items` maps)

Format: `name@level` (tier `none`) or `name@level:play-time`. Spellcasting-related lines are the ones the engine must supply from tables (gap 1). Five shared features granted by several classes are out of the boundary by title but granted in (see "Entries I could not classify").

- Barbarian: Revitalizing Rage@17, Raging Resistance@9; play-time: Greater Weapon Specialization@15
- Druid: Anathema@1, Druid Spellcasting@1, Primal Hierophant@19
- Cleric: Cleric Spellcasting@1, Miraculous Spell@19
- Ranger: Trackless Journey@5, Nature's Edge@9, Swift Prey@19; play-time: Greater Weapon Specialization@15
- Champion: Devotion Spells@1, Hero's Defiance@19; play-time: Exalted Reaction@11, Greater Weapon Specialization@15
- Swashbuckler: Stylish Tricks@3, Exemplary Finisher@9, Continuous Flair@11; play-time: Panache@1, Vivacious Speed@3, Keen Flair@15, Greater Weapon Specialization@15
- Sorcerer: Bloodline Paragon@19, Sorcerer Spellcasting@1, Signature Spells@3, Bloodline Spells@1; play-time: Spell Repertoire@1
- Wizard: Archwizard's Spellcraft@19
- Oracle: Oracle Spellcasting@1, Signature Spells@3, Oracular Clarity@19, Revelation Spells@1, Major Curse@11, Extreme Curse@17, Divine Access@11; play-time: Oracular Curse@1, Spell Repertoire@1
- Fighter: Improved Flexibility@15, Combat Flexibility@9; play-time: Greater Weapon Specialization@15
- Alchemist: Double Brew@9
- Witch: Witch Spellcasting@1, Hexes@1, Patron's Gift@19
- Rogue: play-time: Greater Weapon Specialization@15, Double Debilitation@15, Surprise Attack@1
- Bard: Magnum Opus@19, Composition Spells@1, Signature Spells@3, Bard Spellcasting@1; play-time: Spell Repertoire@1
- Monk: Flurry of Blows@1, Perfected Form@19; play-time: Mystic Strikes@3, Greater Weapon Specialization@15, Powerful Fist@1, Metal Strikes@9, Adamantine Strikes@17
- Investigator: Deductive Improvisation@11, Skillful Lessons@3; play-time: Greater Weapon Specialization@15, Strategic Strike@1

## Sources

- Foundry pf2e pack JSON: `/Users/enmaku/code/foundry-pf2e/packs/pf2e/` at `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (read only). Pack-id to folder mapping from `system.pf2e.json`.
- Earlier research in this repo: `research/editor-rules-data-sources` (`docs/research/editor-rules-data-sources.md`), `research/builder-engine-prior-art` (`docs/research/builder-engine-prior-art.md`), `research/pet-base-data` (`docs/critcrafter/research/pet-base-data.md`).
- Repo docs: `docs/adr/0031-critcrafter-rules-corpus-in-firestore.md`, `docs/adr/0033-critcrafter-editor-ships-static-rules-bundle.md`, `functions/critcrafter/data/pets/`.
- Analysis scripts were python3 scripts kept in the session scratchpad (not committed); numbers can be re-derived by walking the packs with the boundary and tier definitions in "Method".
