# What the widened MVP boundary adds: every remastered class and ancestry

Research for wayfinder ticket #671 (map #639, the desktop editor). Date: 2026-12-22. It redoes the measurements of #655 (`research/foundry-rule-element-coverage`) and #660 (`research/rules-bundle-licence-obligations`) for the content #665 added to the boundary. It also uses #658 (`research/foundry-rules-table-locations`). Not legal advice.

Labels: **(measured)** means computed from the pack JSON in this session. **(heuristic)** means it depends on a regex or keyword rule. **(read)** means read in Foundry source or licence files. **(search)** means "searched and found nothing". **(unverified)** means not confirmed. No Pathbuilder or Archives of Nethys data was used. A Paizo product page for the Rage of Elements licence question returned HTTP 403, so that point stays unverified.

## Method

- **Source:** the read-only clone `/Users/enmaku/code/foundry-pf2e` at `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (2026-11-22). This is the commit the ingest, #655, #658 and #660 are pinned to, so the numbers compare. For code and licence files I made a sparse, shallow fetch of the same commit (`src/`, `static/licenses/`) into the scratchpad. Upstream `v14-dev` HEAD was `da90f9c` on 2026-12-23. The only thing I re-checked there is the Kineticist tag, which is unchanged.
- **Scripts:** `docs/research/widened-boundary-coverage-scripts/` (`measure.py`, `detail.py`, `perclass.py`; run with `python3 -I <script> <packs/pf2e> <outdir>`). #655's scripts were not committed, so I rebuilt its tier rule from its Method section. As a check, I re-ran it on #655's own boundary. Class features came out 341 (106 sheet-number, 57 choice/grant, 83 subfeatures, 24 play-time, 71 none) against #655's 341 (106/57/84/23/71). Class feats came out 904 against 904, off by one in two cells. Heritages and ancestry feats matched exactly. So the tiers below compare with #655 to within ±1 per cell.
- **Tiers** (same as #655, assigned in this order):
  - **sheet-number:** has at least one ActiveEffectLike, FlatModifier, BaseSpeed, MartialProficiency, Sense, Resistance, Weakness, Immunity, DexterityModifierCap, CreatureSize, TempHP, SpecialResource, CraftingAbility or ActorTraits element.
  - **choice/grant only:** ChoiceSet or GrantItem and nothing from the list above.
  - **subfeatures only:** structured `system.subfeatures` and no rule element.
  - **play-time only:** any other rule element.
  - **none:** no rule element and no subfeatures.
- **"Remastered class/ancestry":** a `classes` or `ancestries` entry with `system.publication.remaster: true`. There are 29 such classes and 38 such ancestries, of which 13 classes and 22 ancestries come from books outside Player Core 1 and 2 (**measured**).
- **Added entries:** entries in the categories #665 names, for **all 29 remastered classes and all 38 remastered ancestries**. "Wherever published" also widens the Player Core classes and ancestries, for example Wizard schools in Rival Academies and human heritages in the Tian Xia Character Guide. An entry counts only if its `publication.title` is **not** Player Core, Player Core 2, GM Core or Monster Core (those are already measured in #655) and it is tagged `remaster: true`. Entries with `remaster: false` are legacy, which #665 defers; they are counted separately under "Legacy attached". The categories:
  - **Classes and ancestries:** the 13 new classes and 22 new ancestries themselves.
  - **Class features:** every entry in a remastered class's `items` map, every `class-features` entry with a remastered class trait, and every entry in that class's subfolder.
  - **Class feats:** `feats/class/**` (including shared class feats) with category `class` and a remastered class trait.
  - **Focus spells and class cantrips:** every spell with a remastered class trait.
  - **Heritages:** heritages whose `ancestry.slug` is a remastered ancestry, plus versatile heritages (no ancestry link).
  - **Ancestry feats:** `feats/ancestry/**` in a remastered ancestry's folder, with its trait, or in the versatile or shared folders.
  - **Ancestry features:** entries granted by a remastered ancestry's `items` map.
- **Closure:** every GrantItem target and every `item:tag:` ChoiceSet option reachable from the added entries that is neither added nor already in the boundary. #655 recommended building the bundle as the boundary plus this closure.

## Headline

- **2,368 entries join the boundary (measured), from 25 publication titles.** That is 54% more than the 4,353 non-Monster-Core entries #655 measured, but the added set holds no equipment, general spells or backgrounds.
  - Of the 2,368: 13 classes and 22 ancestries; 1,179 entries belong to the 13 new classes; 329 are new Player Core class content from other books; 12 are shared between new and Player Core classes; 619 belong to the 22 new ancestries; 93 are new Player Core ancestry content; 101 are versatile-heritage or shared ancestry entries.
  - Resolving choices and grants pulls in **236 more closure entries**: 156 actions, 21 class features, 21 equipment items (implements, ikons, innovations), 11 archetype dedications and 2 ancestry features, plus 25 OGL entries (12 Rage of Elements, 13 legacy).
- **1,034 of the 2,368 (44%) carry at least one rule element. 527 (22%) carry a sheet-number element.** 176 have only ChoiceSet or GrantItem, 76 only subfeatures and 301 only play-time elements. 1,288 (54%) have nothing. That is a higher share than #655's 33% and 17%, because the added set has no equipment or general spells and has many heritages and ancestry feats, which Foundry automates heavily.
- **Not every added entry is ORC. 2,190 are ORC and 178 are OGL** (with `remaster: true`). All of Rage of Elements is tagged OGL: 177 entries, including the **Kineticist class and all 22 of its class features**. One Dark Archive (Remastered) feat, Mental Static, is also tagged OGL. Foundry's own ORC attribution list names Rage of Elements, and its OGL Section 15 list does not, so the tag and the notice disagree (#660 already flagged this book). **The widened bundle cannot be ORC-only unless Kineticist is dropped or the conflict is resolved in favour of ORC.**
- **15 of the 25 added titles are missing from Foundry's ORC attribution list.** Their attribution lines must come from the books themselves.
- **Spell-slot tables are in the packs after all.** Correcting #655 and #658: the untagged `journals/classes.json` holds a "Spells per Day" table for all 12 slot casters, including the new Magus, Summoner, Psychic, Animist and Necromancer. These pages carry no licence tag (#660), so they can serve only as a cross-check while the table is authored from the book. They still make the slot work cheaper.
- **Class-specific mechanics that must be hand-authored:**
  - Summoner: the eidolon's proficiency progression and 39 evolution feats with no rules.
  - Runesmith: the whole rune list, which has no entries in the packs.
  - Necromancer: thrall statistics.
  - Animist: the apparition spell lists and the dual (prepared plus apparition) slot model.
  - Commander: folio and prepared-tactic counts.
  - Spell tables for the 5 new casters.
  - Kineticist, Thaumaturge, Inventor, Exemplar, Gunslinger, Guardian and Magus are largely structured.
- **Revised estimate:** about **34 to 59 person-days** for the added content (about 29 to 51 if activities may stay as prose). Added to #655's 30 to 51, that makes roughly **64 to 110 person-days for the whole boundary**, before verification. See the sizing table.

## Books and entry counts

Added entries by publication title (**measured**). "Cls" is classes, "CF" class features, "C feats" class feats, "Spells" focus spells plus class cantrips, "Her" heritages (including versatile), "A feats" ancestry feats, "AF" ancestry features.

| Title | Total | Cls | Anc | CF | C feats | Spells | Her | A feats | AF | Licence tag |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Impossible Magic | 396 | 4 | | 76 | 249 | 53 | 2 | 12 | | ORC |
| Lost Omens Tian Xia Character Guide | 253 | | 6 | 2 | 29 | 2 | 44 | 166 | 4 | ORC |
| Guns & Gears | 236 | 2 | 1 | 83 | 109 | | 4 | 35 | 2 | ORC |
| Dark Archive (Remastered) | 223 | 2 | | 76 | 93 | 36 | 1 | 15 | | ORC (1 OGL) |
| Howl of the Wild | 217 | | 6 | 7 | 24 | 17 | 29 | 126 | 8 | ORC |
| **Rage of Elements** | 177 | 1 | | 22 | 130 | | 2 | 22 | | **OGL** |
| War of Immortals | 177 | 2 | | 60 | 79 | 12 | | 24 | | ORC |
| Battlecry! | 164 | 2 | 1 | 29 | 99 | 4 | 5 | 23 | 1 | ORC |
| Feybound | 129 | | 4 | 1 | 7 | 1 | 29 | 85 | 2 | ORC |
| Lost Omens Cheliax, Infernal Inheritance | 94 | | 3 | 7 | 8 | 4 | 15 | 57 | | ORC |
| Lost Omens Divine Mysteries | 89 | | | 17 | 13 | 59 | | | | ORC |
| Lost Omens Rival Academies | 53 | | | 21 | 19 | 13 | | | | ORC |
| Lost Omens Draconic Codex | 52 | | 1 | | | | 5 | 44 | 2 | ORC |
| Lost Omens High Seas | 42 | | | | 18 | | 4 | 20 | | ORC |
| #202: Severed at the Root | 21 | | | 4 | 4 | 3 | | 10 | | ORC |
| #210: Whispers in the Dirt | 10 | | | | | | | 10 | | ORC |
| #217: Death Sails a Wine-Dark Sea | 8 | | | 2 | 6 | | | | | ORC |
| Lost Omens Shining Kingdoms | 8 | | | 2 | | 4 | | 2 | | ORC |
| #223: Hell's Destiny | 5 | | | 1 | 3 | 1 | | | | ORC |
| #216: The Acropolis Pyre | 4 | | | 2 | | 2 | | | | ORC |
| #215: To Blot Out the Sun | 3 | | | 1 | | 2 | | | | ORC |
| Adventure: Prey for Death | 3 | | | 1 | | 2 | | | | ORC |
| Beginner Box: Secrets of the Unlit Star | 2 | | | | | | 2 | | | ORC |
| #207: The Resurrection Flood | 1 | | | | | | | 1 | | ORC |
| The Dead God's Hand | 1 | | | | 1 | | | | | ORC |
| **Total** | **2,368** | 13 | 22 | 414 | 891 | 215 | 142 | 652 | 19 | 2,190 ORC, 178 OGL |

New classes (13): Animist and Exemplar (War of Immortals); Commander and Guardian (Battlecry!); Gunslinger and Inventor (Guns & Gears); Kineticist (Rage of Elements); Magus, Necromancer, Runesmith and Summoner (Impossible Magic); Psychic and Thaumaturge (Dark Archive (Remastered)). The ticket's list did not name Gunslinger, Necromancer or Runesmith, but all three are remastered classes in the packs.

New ancestries (22):
- Howl of the Wild: Athamaru, Awakened Animal, Centaur, Merfolk, Minotaur, Surki.
- Tian Xia Character Guide: Samsaran, Sarangay, Tanuki, Wayang, Yaksha, Yaoguai.
- Feybound: Faun, Gremlin, Nymph, Sprite.
- Cheliax, Infernal Inheritance: Bugbear, Fetchling, Strix.
- One each: Automaton (Guns & Gears), Dragonet (Draconic Codex), Jotunborn (Battlecry!).

All 22 carry `hp`, `size`, `speed`, `boosts`, `flaws`, `languages` and `vision` (**measured**).

**Still out (legacy, `remaster: false`, all OGL):**
- 16 ancestries: Anadi, Android, Azarketi, Conrasu, Fleshwarp, Ghoran, Goloma, Kashrishi, Kitsune, Nagaji, Poppet, Shisk, Shoony, Skeleton, Vanara, Vishkanya.
- 643 entries attached to remastered classes and ancestries but tagged legacy: 313 ancestry feats (Ancestry Guide 181, Character Guide 88), 212 class feats, 52 class features, 42 focus spells and cantrips, 22 heritages, 2 ancestry features.

These become Unsupported entries under #665 unless a closure pulls them in (see "Data problems").

Per class (class features, class feats, focus spells and class cantrips joining the boundary; an entry with two class traits counts for both):

| Class | Added | sheet-number | any rule | | Class | Added | sheet-number | any rule |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kineticist | 154 | 9 | 25 | | Cleric (PC) | 73 | 5 | 7 |
| Inventor | 123 | 35 | 81 | | Wizard (PC) | 68 | 3 | 12 |
| Necromancer | 123 | 17 | 37 | | Witch (PC) | 39 | 11 | 12 |
| Summoner | 102 | 16 | 24 | | Druid (PC) | 29 | 3 | 6 |
| Thaumaturge | 95 | 37 | 62 | | Ranger (PC) | 29 | 2 | 3 |
| Magus | 92 | 4 | 23 | | Monk (PC) | 25 | 2 | 5 |
| Gunslinger | 85 | 20 | 39 | | Bard (PC) | 21 | 1 | 4 |
| Psychic | 84 | 14 | 40 | | Champion (PC) | 21 | 7 | 8 |
| Exemplar | 82 | 12 | 59 | | Oracle (PC) | 19 | 7 | 8 |
| Animist | 79 | 8 | 17 | | Alchemist (PC) | 12 | 1 | 1 |
| Guardian | 68 | 9 | 31 | | Barbarian (PC) | 11 | 4 | 7 |
| Runesmith | 62 | 6 | 13 | | Fighter (PC) | 10 | 3 | 4 |
| Commander | 52 | 3 | 18 | | Rogue (PC) | 9 | 2 | 3 |
| | | | | | Sorcerer, Investigator, Swashbuckler (PC) | 6, 6, 5 | 2, 2, 1 | 2, 2, 3 |

Per new ancestry, heritages, ancestry feats and features range from 20 (Strix, Surki) to 42 (Automaton). Automaton (31 sheet-number), Awakened Animal (16) and Sprite (16) are the most automated. Among Player Core ancestries, the largest additions are Kobold 19, Elf 18 and Dwarf 13. Tengu, Kholo, Catfolk, Hobgoblin, Ratfolk and Halfling gain nothing remastered outside Player Core 2 at this commit (**measured**).

## Rule-element coverage of the added entries

| Category | Entries | Any rule element | sheet-number | choice/grant only | subfeatures only | play-time only | none |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Classes | 13 | 4 | 4 | 0 | 0 | 0 | 9 |
| Ancestries | 22 | 9 | 7 | 2 | 0 | 0 | 13 |
| Ancestry features | 19 | 10 | 2 | 2 | 0 | 6 | 9 |
| Heritages | 137 | 122 | 91 | 16 | 0 | 15 | 15 |
| Heritages: versatile | 5 | 4 | 3 | 0 | 0 | 1 | 1 |
| Class features | 414 | 301 | 139 | 80 | 67 | 52 | 76 |
| Feats: class | 891 | 229 | 86 | 42 | 1 | 101 | 661 |
| Feats: ancestry | 652 | 355 | 195 | 34 | 8 | 126 | 289 |
| Spells: focus | 183 | 0 | 0 | 0 | 0 | 0 | 183 |
| Spells: class cantrips (psi cantrips and others) | 32 | 0 | 0 | 0 | 0 | 0 | 32 |
| **Total** | **2,368** | **1,034** | **527** | **176** | **76** | **301** | **1,288** |

How this compares with #655:
- Class features: 34% sheet-number (139 of 414), against #655's 31% (106 of 341).
- Class feats: 74% "none" (661 of 891), against #655's 61% (550 of 904). New-class feats are more often prose.
- Heritages and ancestry feats: sheet-number shares of 66% and 30%, much like #655's 60% and 32%.
- As in #655, the "none" for classes, ancestries and spells is mostly native fields. All 13 new classes carry `hp`, `keyAbility`, initial ranks, feat-level lists and an `items` map. The exception is **Psychic, whose `keyAbility` is empty**: the key attribute is chosen through the subconscious mind (**measured**).

**Rule kinds** (entries containing the kind, instances in brackets): ItemAlteration 331 (573), GrantItem 263 (346), ActiveEffectLike 237 (406), FlatModifier 198 (220), RollOption 192 (217), ChoiceSet 149 (193), AdjustDegreeOfSuccess 61, BaseSpeed 53, Resistance 45, AdjustModifier 38, DamageDice 36, Note 34, Strike 30, CriticalSpecialization 28, MartialProficiency 22, DamageAlteration 21, ActorTraits 17, CreatureSize 16, AdjustStrike 16, Sense 13, Aura 11, a tail under 10. SpecialStatistic (3, the kineticist's impulse statistic) and FastHealing (1) do not occur in #655's boundary. The engine must support them.

**Level dependence (heuristic, #655's regex):** 132 added entries have formulas or predicates on level. Of these, 46 are class features, 48 ancestry feats, 25 class feats, 12 heritages and 1 class.

**Entries with no structure (tier none, outside native-field categories), split as in #655 (heuristic):**

| Category | Activities | Passive, keyword hit | Passive, plain |
| --- | --- | --- | --- |
| Class feats | 423 | 63 | 175 |
| Ancestry feats | 162 | 38 | 89 |
| Class features | 0 | 31 | 45 |
| Heritages (incl. versatile) | 0 | 4 | 12 |
| Ancestry features | 0 | 1 | 8 |
| **Total** | **585** | **137** | **329** |

So 1,051 entries need review. The 137 keyword hits are the upper bound on "probably changes the sheet". #655's counts were 412, 286 and 414.

**Prerequisites:** 553 of the 1,543 added feats (36%) have a free-text prerequisite: class 322 of 891, ancestry 231 of 652. My classifier (**heuristic**, looser than #655's) sorts the clauses into:
- a feat or feature name: 315;
- a class or ancestry choice (implement, innovation, gate, ikon, apparition, eidolon, way, tactic and so on): 126;
- a skill, save or Perception rank: 69;
- spellcasting: 14;
- an ability score: 1;
- **68 that fall through**, with new shapes: "exactly one kinetic element", "two or more kinetic elements", "You aren't holy"/"You are unholy" (sanctification), "mortal weakness or personal antithesis", "horse animal companion", "Tiny size", "You don't have a swim Speed", "worshipper of Torag or Angradd", "member of the Red Mantis assassins".

**Focus spells:** 183 added. By class trait: Cleric 61 (mostly Divine Mysteries domain spells), Wizard 30, Necromancer 25, Animist 14, Magus 14, Ranger 10, Oracle 9, Witch 7, Summoner 5, Druid 3, Sorcerer 3, Bard 2. **121 are linked by `@UUID` from some feat, feature, heritage or action description. 62 are linked from nowhere. 0 are reached by a GrantItem** (**measured**; #655 found 59 of 203 and 0).

## Class-specific mechanics: what Foundry has and what must be authored

Foundry keeps almost no class-specific logic in code. Under `src/` the 13 new classes appear only in trait lists and `item/class/values.ts`, with three exceptions:
- the kineticist's `src/module/actor/character/elemental-blast.ts` (635 lines);
- eidolon handling: encounter and flanking checks (`encounter/document.ts` L119-L125, `canvas/token/object.ts` L261-L268), and a comment pointing to the third-party Companion Compendia module for eidolon play (`actor/creature/document.ts` L161-L163);
- migrations that set the inventor's innovation id (`875-set-innovation-id-early.ts`) (**read**).

Everything else is pack data.

| Class | Mechanic | In Foundry | Missing, to hand-author |
| --- | --- | --- | --- |
| **Summoner** | Eidolon (15 options) | `Eidolon` ChoiceSet over `summoner-eidolon` (15 options: 12 ORC; Construct and Psychopomp are Secrets of Magic **legacy OGL**; Elemental is Rage of Elements OGL). No eidolon actor or stat data in `src/` or packs. | Eidolon stat presets are already committed for the sheet function (`functions/critcrafter/data/pets/eidolons.json`, 15 rows, 12 ORC and 3 OGL). Still missing: the **eidolon proficiency progression**, held in 7 prose-only summoner features (Eidolon Unarmed Expertise, Symbiosis, Weapon Specialization, Defensive Expertise, Greater Eidolon Specialization, Transcendence, Defensive Mastery; Eidolon Unarmed Mastery resolves to a legacy entry); shared HP and actions; the **41 evolution feats, 39 with no rule element**, because they modify the eidolon, which Foundry does not model. |
| Summoner | Spell slots | 4-slot table in the untagged classes journal | slots and repertoire (20 rows), tradition taken from the eidolon |
| **Magus** | Arcane Cascade, Spellstrike | actions plus the feature's ActiveEffectLike; play-time | nothing for the sheet |
| Magus | Hybrid study (10) | ChoiceSet over `magus-hybrid-study` | none |
| Magus | Spell slots, Studious Spells | slot table in the journal; Studious Spells is an ItemAlteration | slot table (20 rows), studious-spell slots |
| **Inventor** | Innovation | ChoiceSet over `inventor-innovation`: Weapon, Armor, Light Mortar (ORC), **Construct (legacy OGL only)**. The classes journal still describes Construct as a remastered option. | Construct companion base row already committed (`construct.json`, Prototype Construct, ORC). Still missing: construct advancement and its link to the innovation. |
| Inventor | Modifications (46 entries with weapon 26, armor 21, power-suit 3 or subterfuge-suit 3 modification tags; some carry two) | 19 sheet-number, 23 other rules, 4 none | the 4 prose modifications |
| Inventor | Overdrive, Explode | actions and ActiveEffectLike; mostly play-time | none |
| **Kineticist** | Kinetic gate, junctions, gate's thresholds | ChoiceSet, GrantItem, ActiveEffectLike, RollOption on 6 gate features (`kineticist-kinetic-gate`); junction tables also in the journal | junction-choice validation against the book |
| Kineticist | Impulses (feats with `impulse` trait) | among the 133 kineticist feats | — |
| Kineticist | Elemental Blast | code (`elemental-blast.ts`) plus action rules; impulse statistic as SpecialStatistic | blast numbers at play time (not needed for the sheet beyond the impulse statistic) |
| Kineticist | Licence | — | **all OGL tagged** (see licence) |
| **Thaumaturge** | Implements (11 with Battlecry! Shield and Cheliax Censer) | ChoiceSet over `thaumaturge-implement` plus 8 implement equipment items in the closure (7 ORC, the Chalice legacy); 37 sheet-number entries | Second Implement grant resolves to a legacy entry (fix the reference); Exploit Vulnerability numbers are play-time |
| **Psychic** | Subconscious mind (4), conscious mind (6) | ChoiceSet; conscious minds carry GrantItem, ActiveEffectLike, DamageDice; key attribute chosen via subconscious mind | key-attribute rule (class `keyAbility` empty) |
| Psychic | Spell slots and repertoire | slots in the journal (with footnoted cantrip counts) | slots and repertoire table |
| Psychic | Amps | play-time | none |
| **Animist** | Apparitions (14) | tagged `animist-apparition`; **no rules**; spell lists are `@UUID` links in prose (e.g. Reveler in Lost Glee, 11 spell links) | **apparition spell lists** (14 × spells by rank) |
| Animist | Attunement | daily attunement of 2 to 4 apparitions, one primary: prose plus ActiveEffectLike counters on Third and Fourth Apparition | attunement model |
| Animist | Spellcasting | dual table in the journal ("2+2" cells) | prepared **and** apparition slot model |
| **Exemplar** | Ikons (21: weapon 9, worn 8, body 4), epithets (root 6, dominion 8, sovereignty 4) | ChoiceSets; 59 of 82 entries have rules; ikons also as equipment items in the closure | Spark/immanence numbers are play-time; little sheet work |
| **Commander** | Tactics | 41 commander feats; tactics are actions in the closure (about 40 Battlecry! actions) | **folio size and prepared-tactic counts** (prose in the Tactics feature); banner is an aura (play-time) |
| **Guardian** | Taunt, Intercept Attack, Guardian's Armor | actions; Resistance rule on Guardian's Armor | little |
| **Gunslinger** | Ways (6) | ChoiceSet over `gunslinger-way` (Way of the Triggerbrand is legacy OGL) | Stubborn grant resolves to a legacy entry |
| Gunslinger | Slinger's Precision | sheet-number | — |
| **Necromancer** | Thralls | spells and actions (Create Thrall, Command a Thrall) as prose; no thrall stat block in packs or `src/` (**search**) | **thrall statistics** from the book |
| Necromancer | Fatal method, grim fascination | ChoiceSets | — |
| Necromancer | Spell slots | slot table in the journal | slot table |
| **Runesmith** | Runes | **no rune entries anywhere in the packs** (**search**: the only hit for a rune name is the Runes feature text, which links only Trace Rune and Invoke Rune) | **the whole runesmith rune list** (names, levels, etch/invoke effects) |
| Runesmith | Runic repertoire, maximum etched runes | a 20-row table inside the Runic Repertoire description (HTML) | parse or author the table |
| Runesmith | Assured Runic Crafter | granted entry has an empty publication title and is legacy-flagged | fix the reference |

**Spellcasting tables (correction to #655 gap 1 and #658 "not found anywhere upstream").** `packs/pf2e/journals/classes.json` (pack `journals`, no `publication` tag) has a "Your Level / Cantrips / 1st…10th" table for Animist, Bard, Cleric, Druid, Magus, Necromancer, Oracle, Psychic, Sorcerer, Summoner, Witch and Wizard (21 or 22 rows each; **measured**). It also has the Kineticist junction tables and the Commander tactic lists. #660 found that the journals carry no licence tag, so the text cannot ship. The numbers are mechanics, authored from the book under its ORC tag, and this table is a cross-check that is quicker than reading the book row by row. Repertoire sizes for spontaneous casters, signature spells and archetype spellcasting are still not tabulated anywhere.

## Data problems found

1. **Remastered classes grant legacy entries (measured).** Five class `items` maps point at entries tagged `remaster: false`, OGL:
   - Gunslinger L3 *Stubborn* (Guns & Gears);
   - Magus L9 *Twofold Will* (Core Rulebook);
   - Runesmith L9 *Assured Runic Crafter* (empty title);
   - Summoner L13 *Eidolon Unarmed Mastery* (Secrets of Magic);
   - Thaumaturge L5 *Second Implement* (Dark Archive).

   Separately, 15 classes besides the Kineticist (Player Core and new) grant the shared *Perception Expertise* and *Will Expertise* from Rage of Elements (OGL, remaster). This continues #655's finding. A strict ORC-only bundle has dangling class features unless these are re-sourced or kept in an OGL file.
2. **Choice lists offer legacy options.** These ChoiceSets mix legacy with remastered options:
   - `inventor-innovation`: Construct Innovation;
   - `summoner-eidolon`: Construct and Psychopomp eidolons;
   - `gunslinger-way`: Way of the Triggerbrand;
   - the Chalice implement (Initiate Benefit and the Chalice Implement item, both Dark Archive legacy).

   The editor has to filter by tag or decide per option. The Construct innovation matters for the owner's Inventor (#665 table): Foundry has only a legacy entry for it, while the classes journal describes it as current.
3. **Closure of 236 entries.** 211 of them are ORC with remaster: 156 actions, 21 class features, 21 equipment items, 11 archetype dedications (War of Immortals class archetypes and others) and 2 ancestry features. The other 25 are OGL: 12 Rage of Elements (gates, Elemental Blast and other kineticist actions) and 13 legacy entries (the choice options in item 2; the legacy Guns & Gears *Explode* action and *Energy Barrier*; 4 Impossible Lands gunslinger actions; Mwangi Expanse *Change Shape*). The bundle must include the closure or the choices break.
4. **Tag inconsistencies:**
   - Rage of Elements: OGL on every entry, but listed in Foundry's ORC attribution list.
   - *Mental Static* (Dark Archive (Remastered)) is OGL while the other 222 entries of that book are ORC.
   - *The Dead God's Hand* (*Asp Stance*) and *Prey for Death* (3 entries) are tagged ORC but appear only in Foundry's **OGL** Section 15 list.
   - Treat every one of these as unverified until checked against the book's own notice.

## Licence and attribution

Builds on #660 (all of its findings stand for the Player Core boundary).

- **ORC coverage:**
  - 2,190 of 2,368 added entries are `license: ORC`, `remaster: true`.
  - 178 are `license: OGL`, `remaster: true`: Rage of Elements 177 and Mental Static 1.
  - In the closure, 211 are ORC and 25 OGL.
  - No added entry lacks a tag (**measured**).
  - Following #660's rule (never upgrade an OGL tag, separate files per licence), **all 177 Rage of Elements entries must go in the OGL file set, with the OGL text and a Section 15 line**, or stay Unsupported until the conflict is settled. That is the Kineticist (1 class, 22 class features, 130 class feats) plus 2 versatile heritages and 22 ancestry feats.
  - The Elemental Eidolon pet row is already OGL in `eidolons.json`, which is consistent.
- **Per-book attribution needed.** The ORC Attribution Notice must name every ORC title in the shipped files: the 24 ORC titles in the table above, plus closure-only titles if they differ (they do not: every closure title is already among the added titles or is OGL), plus #660's four.

  Foundry's `static/licenses/ORCLicense.md` at `a70593f` (**read**) already lists: Rage of Elements, Howl of the Wild, War of Immortals, "Guns & Gears Remastered" (authors "TBD"), Tian Xia Character Guide, Divine Mysteries, Rival Academies, #202, #207, #210.

  It does **not** list (lines must come from each book's own notice): **Impossible Magic, Dark Archive (Remastered), Battlecry!, Feybound, Lost Omens Cheliax Infernal Inheritance, Lost Omens Draconic Codex, Lost Omens High Seas, Lost Omens Shining Kingdoms, #215, #216, #217, #223, Adventure: Prey for Death, Beginner Box: Secrets of the Unlit Star, The Dead God's Hand** (15 titles), nor Monster Core (#660).

  The OGL Section 15 list for the OGL file set needs: Rage of Elements (not in Foundry's OGL list), plus Secrets of Magic, Guns & Gears (2021), Dark Archive, Impossible Lands, Mwangi Expanse and Core Rulebook if the legacy closure entries ship. All of these except Rage of Elements are present in Foundry's OGL list.

  Follow #660's checklist item 11: generate both lists from the distinct `title`s in the shipped files.
- **Proper nouns and Product Identity / Reserved Material (heuristic):**
  - With #660's keyword list (reconstructed, about 40 names), **54 added entries** match in name or description. Tian Xia 28, Golarion 10, Darklands 3; by category, ancestry feats 17, class features 11, ancestries 10, class feats 9, heritages 6.
  - With an extended list (about 110 names, adding Alkenstar, Nex, Geb, Magaambya, Kyonin, Minkai, Thassilon, Baba Yaga, Brigh and other deities), **82 entries** match. Alkenstar 13 is the biggest addition, mostly Guns & Gears text.
  - **Entry names to flag for Reserved Material review** (7):
    - *Baba Yaga* and *Runelord* (witch patron and wizard school, Rival Academies);
    - *School of Kalistrade* (wizard school, Shining Kingdoms);
    - *Red Mantis Magic School* (wizard school, Prey for Death; the Red Mantis are a named setting organisation);
    - *Deny Lady Nanbyo's Charity* (heritage, Tian Xia Character Guide);
    - *Darklands Light* (ancestry feat, Feybound);
    - *Hell of 1,000,000 Needles* (kineticist impulse, Rage of Elements).
  - Also check deity-bound prerequisites (*worshipper of Torag or Angradd*, *member of the Red Mantis assassins*) and the Divine Mysteries domain spells (59 entries) whose text names deities.
  - Whether ancestry, class or apparition names such as "Samsaran" or "Tian Xia" count as Reserved proper nouns is #660's unverified point 2. It now affects all 6 Tian Xia ancestries, which take their names from the setting.
  - 45 added entries are rare: 1 class, 11 ancestries, 12 class features, 13 focus spells, 4 cantrips, 3 feats and 1 versatile heritage. Rarity is not a licence question but may matter for display.
- **Nothing else changes from #660:**
  - no `description.gm` text on added entries (0);
  - strip `img`;
  - the journals stay out;
  - the repo still needs a licence statement for the share-alike offer.

## Rough sizing of the added hand-authored work (estimate, not measurement)

Same assumptions as #655: an engineer with the Foundry data loaded and a checker against fixtures; not benchmarked. Where #655's work is reusable (the prerequisite parser, the tier pipeline, focus mapping), only the increment is counted.

| Remainder | Size | Rough effort |
| --- | --- | --- |
| Spell tables for the 5 new casters (Magus with Studious Spells, Summoner, Psychic, Animist dual, Necromancer); repertoires for Summoner and Psychic | 5 tables, cross-checked against the journal | 2 to 3 days |
| Summoner and eidolon: eidolon proficiency progression, shared HP, link to the committed `eidolons.json`, 39 evolution feats with no rules | about 50 entries plus a second stat block in the engine | 4 to 6 days |
| Runesmith rune list (absent) and repertoire table | about 40 runes (count from memory, **unverified**) plus a 20-row table | 2 to 4 days |
| Animist apparitions (14 spell lists), attunement, dual slots | 14 lists plus a model | 2 to 3 days |
| Necromancer thralls, Commander folio and tactic counts, Psychic key attribute | 3 small models | 2 to 3 days |
| Inventor (construct link, 4 prose modifications), Kineticist junction check, Thaumaturge, Exemplar, Gunslinger, Guardian, Magus checks | mostly structured | 3 to 5 days |
| Feat and feature effects: 137 keyword-hit passives to author or rule out, 329 plain passives to confirm, 585 activities to accept as prose | 1,051 entries to review, about 60 to 120 to author | 7 to 13 days (2 to 5 if activities and situational passives may stay as prose) |
| Prerequisites: extend the #655 parser to 553 feats; 68+ fall-through clauses; new vocabulary (gate counts, sanctification, implement, innovation, apparition) | | 2 to 4 days |
| Focus spell mapping: 62 unlinked of 183, none by GrantItem; Divine Mysteries domains | | 2 to 3 days |
| Data fixes: 5 legacy grants, 13 legacy closure options, tag conflicts (RoE, Mental Static, Dead God's Hand, Prey for Death) | decisions plus overrides | 1 to 2 days |
| Ancestry leftovers: 15 heritages and 9 ancestry features with no data, size/speed specials (Awakened Animal, Centaur, Jotunborn, Minotaur, the Tiny ones, Merfolk swim) | about 30 entries | 2 to 3 days |
| Licence work: OGL file split for Rage of Elements, 15 missing attribution lines, proper-noun review of about 82 entries | | 2 to 3 days |
| Pets: nothing new beyond the eidolon item above (familiars, companions and constructs already counted or committed) | | 0 to 1 day |
| **Total added** | | **about 31 to 53 person-days** (about 26 to 45 if activities may stay as prose) |

I add 3 to 6 days for verification setup specific to the new classes (fixtures for 13 more classes at five levels each, the #665 "done" criterion). That gives **about 34 to 59 added person-days** (29 to 51 if activities may stay as prose). With #655's 30 to 51, the whole widened boundary is roughly **64 to 110 person-days (13 to 22 weeks)** of data and table work before general verification, or about 54 to 93 under the lenient reading. This is separate from the engine estimates in #648. As in #655, the reading of "nothing text-only" for activities is the biggest lever: it moves the combined total by about 15 days.

## Open uncertainties

1. **Rage of Elements licence:** the entries say OGL, Foundry's ORC attribution list says ORC, and the book's own notice was not read (the Paizo page returned 403). This decides whether Kineticist can ship in the ORC file set.
2. Whether Foundry's tags for *Mental Static*, *The Dead God's Hand* and *Prey for Death*, and the legacy tags on the five granted features, match the books.
3. Whether remastered Guns & Gears keeps the Construct innovation. The journal says yes, but the only class-feature entry is legacy OGL.
4. The runesmith rune count and thrall statistics were not seen in any source (packs, `src/`), so their sizes are estimates.
5. The proper-noun lists are heuristic and incomplete. Paizo's Reserved Material designations for these books were not retrieved.
6. My boundary rule counts shared ancestry-feat and versatile-heritage folders wholesale (101 entries). If the owner reads "every remastered ancestry" to exclude versatile heritages, subtract them.
7. The feat-effect keyword split and the prerequisite classifier are regex-based and were not audited by hand.
8. All counts are at `a70593f` (2026-11-22). Upstream has moved, so re-run the scripts at ingest time.

## Sources

- Foundry pf2e packs, read only: `/Users/enmaku/code/foundry-pf2e/packs/pf2e/` at `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc`; pack folders per `system.pf2e.json`. Files cited: `classes/*.json`, `ancestries/*.json`, `class-features/**`, `feats/**`, `heritages/**`, `spells/**`, `actions/**`, `journals/classes.json`.
- Foundry pf2e source and licence files at the same commit (sparse fetch, read only): `src/module/actor/character/elemental-blast.ts`, `src/module/encounter/document.ts` L119-L125, `src/module/canvas/token/object.ts` L261-L268, `src/module/actor/creature/document.ts` L161-L165, `src/module/migration/migrations/875-set-innovation-id-early.ts`, `static/licenses/ORCLicense.md`, `static/licenses/OpenGameLicense.md`.
- Upstream HEAD check: `gh api repos/foundryvtt/pf2e/contents/packs/pf2e/classes/kineticist.json?ref=v14-dev` (still OGL).
- Earlier research: #655 `docs/research/foundry-rule-element-coverage.md`, #660 `docs/research/rules-bundle-licence-obligations.md`, #658 `docs/research/foundry-rules-table-locations.md` (on their branches).
- Repo data: `functions/critcrafter/data/pets/eidolons.json`, `construct.json`.
- Scripts: `docs/research/widened-boundary-coverage-scripts/`.
