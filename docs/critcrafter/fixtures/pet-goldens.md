# CritCrafter pet goldens: worked numbers

Worked arithmetic for every pet golden in the Pets tab inventory (`docs/critcrafter/SPEC.md`, section "Tests", and issue #524 decision 10). It is the oracle the function tests cite: a test literal in `functions/critcrafter/` quotes the **Value** column of an entry here and names the entry. The function computes nothing from this file; the arithmetic below is hand-checked against rules text and the committed tables, and was cross-checked with a throwaway script (not committed) that also asserts every capture-tagged number against the recorded Pathbuilder screens.

## How to read this doc

**Tags.** Every entry row carries one of:

- `capture #n`: hand-worked from the rules, and a Pathbuilder screen recorded on issue #n shows the same number.
- `rules`: hand-worked from rules text; no Pathbuilder screen exists for it (or the screen does not show this number).
- `deviates: Pathbuilder <value>`: the rules decide and the golden follows the rules; the recorded Pathbuilder screen (or, where marked "(code)", Pathbuilder's shipped client code, which no screen confirmed) shows the other value. Nobody should "fix" such a golden to match Pathbuilder.

**Conventions.** Each arithmetic cell reads `amount (label) + amount (label) = value`. Proficiency amounts are 0, 2, 4, 6, 8 (untrained, trained, expert, master, legendary) and **level is added only for trained or better**, so an untrained check is the attribute modifier alone (as for characters). A "+" before a total (`+12`) is a bonus; HP, AC and damage dice are plain. "Level" is always the master's level; ability modifiers are the pet's, with every advancement increase folded in (shown in the "Ability modifiers" line of each entry). Master item bonuses and `mods` never apply to a pet except where an entry says so (familiar saves).

**Sources.**

- Pet base tables, committed under `functions/critcrafter/data/pets/` (Foundry module `TikaelSol/PF2e-Animal-Companions` at `d73c3f6`, Pf2eTools at `9fab2be`; every row carries its source book and ORC/OGL tag): `animal-companions.json`, `eidolons.json`, `legacy-eidolons.json`, `construct.json`. Each entry names its row and quotes its numbers.
- Advancement and feat text: Paizo ORC/OGL text as held in the pinned module (`packs/ac-feats`: Mature, Nimble, Savage, Indomitable, Genie-Touched, Specialized and every specialization) and the pinned Foundry `pf2e` pack at `a70593f` (Pet, Alchemical Familiar, Summoner Dedication, Expert Combat Eidolon, the construct feats, Captain, Swarmkeeper and Necrologist). Rules not available there (the summoner eidolon proficiency schedule, the construct advancement table, familiar abilities) are cited to the rules-text survey `research/pet-rules-survey` (AoN as oracle only, no AoN data committed) and to the settled decisions on #520, #521, #531, #532, #533, #534.
- Pathbuilder screens: #510 (Oracle companions and familiar), #509 (level 1 eidolon and construct), #525 (Druid companions at levels 6, 12, 16), #526 (Witch familiar, eidolon at 1, 5, 11, Inventor construct at level 5). Export strings with no screen: #529, #535.

**Test-code variants.** A few entries are not an export but a variant of one (`loadBuild()` plus an override, never committed as an export). They are marked "variant" and name the override. Fully synthetic builds are marked "synthetic".

## Known deviations from Pathbuilder (index)

The rules win for derived pet numbers (`SPEC.md`, Pets tab). These are the places this doc disagrees with a Pathbuilder screen or with Pathbuilder's code, each tagged `deviates` where it appears:

| Deviation | Where | Rules value | Pathbuilder value |
| --- | --- | --- | --- |
| Specialized one-time bonuses given to a companion with no specialization (#525) | Nimble Horse, level 16 | attack +23, 2d6+7, saves +24/+25/+23, Perception +23 | attack +25, 3d6+7, saves +26/+28/+25, Perception +25 |
| Mature Bear Survival is expert in Pathbuilder, trained by the rules (#525) | Mature Bear, level 6 | Survival +10 | Survival +12 |
| Racer (Swimming) and Racer (Flying) change no Speed in Pathbuilder (reported on #525; the screen was a Beetle, which has neither Speed); the rules add +10 status to that Speed when the animal has it | synthetic Crocodile and Bird | swim 35 / fly 70 | unchanged (swim 25 / fly 60) |
| Heavy barding Speed penalty (owner decision: keep ignoring it) | synthetic Beetle with heavy barding | Speed 35 | Speed 30 |
| Scorpion stinger poison die: the screen records "plus poison" with no die (#510) | Oracle Scorpion | `1d6+3 piercing plus 1d4 poison` | "plus poison" |
| Familiar attribute pool: Pathbuilder takes a max that starts from Charisma and ignores focus-only casters; the rules (as settled on #534) take the casting attributes and replace the pool for the Alchemist and Kineticist overrides (code, no screen) | synthetic Alchemist, Pet-feat caster | see entries | see entries |
| Pet feat plus a real familiar: Pathbuilder merges them into one familiar, so one card (rules: two creatures) | synthetic | one card | (merge is Pathbuilder's own) |
| Eidolon after level-5 boosts: Pathbuilder includes boosts that the export does not carry | Eidolon at level 11 (#526) | AC 29, Fort +18, Ref +17, Will +15, Perception +15 | AC 30, Fort +19, Ref +18, Will +16, Perception +16 |

## 1. Animal companions

### Rules applied (all companions, legacy and remaster rows alike)

Young row, then Mature (when `mature` or `incredible`), then the incredible type, then the one-time Specialized bonuses (when `specializations` is non-empty), then each specialization in export order (#520, #531). Increases are cumulative.

| Step | Attributes | Ranks | Damage dice / extra | Other |
| --- | --- | --- | --- | --- |
| Young (row) | table row | Perception, saves, unarmed, unarmored, barding trained; Acrobatics, Athletics and the type skill trained; everything else untrained | 1 die | HP = ancestry HP + (6 + Con) x level |
| Mature | Str, Dex, Con, Wis +1 | Perception and all saves expert; Intimidation, Stealth, Survival trained (expert if trained from the type) | 2 dice | Medium or smaller grows one size |
| Nimble | Dex +2; Str, Con, Wis +1 | Acrobatics expert | +2 extra | magical |
| Savage | Str +2; Dex, Con, Wis +1 | Athletics expert | +3 extra | grows one size; magical |
| Indomitable | Con +2; Str, Dex, Wis +1 | Athletics and barding expert | +3 extra | grows one size; magical |
| Genie-Touched | Wis +2; Str, Dex, Con +1 | Acrobatics expert (Djinni, Efreeti) or Athletics expert (Marid, Shaitan) | +3 extra (fire for Efreeti) | resistance 5; no growth; magical |
| Specialized (once, if any specialization) | Dex +1, Int +2 | unarmed expert; saves and Perception master | 3 dice; extra doubled (2 to 4, 3 to 6) | |

Specializations: **Ambusher** Dex +1, Stealth up, unarmored expert. **Bully** Str +1, Cha +3, Athletics and Intimidation up. **Daredevil** Dex +1, Acrobatics master, unarmored expert. **Racer** Con +1, Fortitude legendary, +10 status to land Speed (Racer (Swimming) and (Flying): to that Speed, only if the animal has it). **Tracker** Wis +1, Survival up. **Wrecker** Str +1, Athletics master. "Up" means expert, or master if the **species row** already made it expert (decision 4 on #531). Damage = dice + Str + extra; attack = Str (Dex if finesse and higher) + unarmed rank + level.

AC unbarded = 10 + Dex + unarmored rank + level. Barded = 10 + Dex (capped by the barding) + barding rank + level + barding item bonus. Light barding: item +1, Dex cap +5. Heavy barding: item +3, Dex cap +3. Check penalty, Speed penalty and Strength requirement are not applied (owner decision on #525). A barded companion uses its barding proficiency, so a raise to unarmored defense (Ambusher, Daredevil) counts only without barding.

### 1.1 `many-pets-oracle` (Anadi Oracle 7): three Young companions, capture #510

Master: level 7. All three are `mature: false`, `armor: Unarmored`, no specializations; each carries a Hosteling Statuette (equipment text only). Titles (`name` minus the exactly-redundant ` - Young <animal>` suffix): `Giant Widow (Nyame)`, `Orb Weaver (Asase)`, `Obaara`.

#### Giant Widow (Nyame): Young Scorpion

Table row: **Scorpion** (Pathfinder Player Core, ORC; HP 6; Str +3, Dex +3, Con +1, Int -4, Wis +1, Cha +0; type skill stealth).
Ability modifiers: Str 3 = +3; Dex 3 = +3; Con 1 = +1; Int -4 = -4; Wis 1 = +1; Cha 0 = +0.
Ranks: Perception trained (young); saves trained (young); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 42 (6 x level 7) + 7 (Con +1 x level 7) = 55 | **55** | capture #510 |
| AC | 10 (base) + 3 (Dex) + 2 (unarmored trained) + 7 (level) = 22 | **22** | capture #510 |
| Perception | 1 (Wis) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Fortitude | 1 (Con) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Reflex | 3 (Dex) + 2 (trained) + 7 (level) = 12 | **12** | capture #510 |
| Will | 1 (Wis) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Strike: stinger | attack 3 (Str) + 2 (trained) + 7 (level) = 12 | **+12** | capture #510 |
| Strike: stinger damage | 1d6 + Str 3 (the 1d4 poison rider is the row's Special text: "1d4 poison, 2d4 if specialized") | **1d6+3 piercing plus 1d4 poison** | deviates: Pathbuilder "plus poison" (no die) |
| Strike: pincer (agile) | attack 3 (Str) + 2 (trained) + 7 (level) = 12 | **+12** | rules |
| Strike: pincer (agile) damage | 1d6 + Str 3 | **1d6+3 slashing** | rules |
| Speed | table row {"land":30} | **land 30** | capture #510 |
| Size | row sizes Small, grown not at all | **Small** | capture #510 |

Strike bonuses and bonuses to damage match the recorded screen: stinger +12, 1d6+3; pincer +12, 1d6+3 (#510: all attacks trained, +12 to hit). Abilities on the screen: +3/+3/+1/-4/+1/+0.

#### Orb Weaver (Asase): Young Beetle

Table row: **Beetle** (Pathfinder Lost Omens: Grand Bazaar, OGL; HP 8; Str +3, Dex +1, Con +3, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 = +3; Dex 1 = +1; Con 3 = +3; Int -4 = -4; Wis 1 = +1; Cha 0 = +0.
Ranks: Perception trained (young); saves trained (young); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 42 (6 x level 7) + 21 (Con +3 x level 7) = 71 | **71** | capture #510 |
| AC | 10 (base) + 1 (Dex) + 2 (unarmored trained) + 7 (level) = 20 | **20** | capture #510 |
| Perception | 1 (Wis) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Fortitude | 3 (Con) + 2 (trained) + 7 (level) = 12 | **12** | capture #510 |
| Reflex | 1 (Dex) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Will | 1 (Wis) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Strike: mandible | attack 3 (Str) + 2 (trained) + 7 (level) = 12 | **+12** | capture #510 |
| Strike: mandible damage | 1d8 + Str 3 | **1d8+3 piercing** | rules |
| Strike: foot (agile) | attack 3 (Str) + 2 (trained) + 7 (level) = 12 | **+12** | rules |
| Strike: foot (agile) damage | 1d6 + Str 3 | **1d6+3 bludgeoning** | rules |
| Speed | table row {"land":35} | **land 35** | capture #510 |
| Size | row sizes Medium / Large, grown not at all | **Medium or Large** | deviates: Pathbuilder Medium (one size shown) |

Strike bonuses and bonuses to damage match the recorded screen: mandible +12, 1d8+3; foot +12, 1d6+3 (#510: all attacks trained, +12 to hit). Abilities on the screen: +3/+1/+3/-4/+1/+0.

#### Obaara: Young Riding Tarantula

Table row: **Riding Tarantula** (Pathfinder: Howl of the Wild, ORC; HP 4; Str +2, Dex +3, Con +1, Int -4, Wis +2, Cha +0; type skill stealth).
Ability modifiers: Str 2 = +2; Dex 3 = +3; Con 1 = +1; Int -4 = -4; Wis 2 = +2; Cha 0 = +0.
Ranks: Perception trained (young); saves trained (young); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 4 (ancestry HP) + 42 (6 x level 7) + 7 (Con +1 x level 7) = 53 | **53** | capture #510 |
| AC | 10 (base) + 3 (Dex) + 2 (unarmored trained) + 7 (level) = 22 | **22** | capture #510 |
| Perception | 2 (Wis) + 2 (trained) + 7 (level) = 11 | **11** | capture #510 |
| Fortitude | 1 (Con) + 2 (trained) + 7 (level) = 10 | **10** | capture #510 |
| Reflex | 3 (Dex) + 2 (trained) + 7 (level) = 12 | **12** | capture #510 |
| Will | 2 (Wis) + 2 (trained) + 7 (level) = 11 | **11** | capture #510 |
| Strike: fangs (finesse) | attack 3 (Dex) + 2 (trained) + 7 (level) = 12 | **+12** | capture #510 |
| Strike: fangs (finesse) damage | 1d6 + Str 2 | **1d6+2 piercing plus 1d4 poison** | rules |
| Strike: leg (agile, finesse) | attack 3 (Dex) + 2 (trained) + 7 (level) = 12 | **+12** | rules |
| Strike: leg (agile, finesse) damage | 1d4 + Str 2 | **1d4+2 piercing** | rules |
| Speed | table row {"land":30,"climb":30} | **land 30, climb 30** | capture #510 |
| Size | row sizes Large, grown not at all | **Large** | capture #510 |

Strike bonuses and bonuses to damage match the recorded screen: fangs +12, 1d6+2; leg +12, 1d4+2 (#510: all attacks trained, +12 to hit). Abilities on the screen: +2/+3/+1/-4/+2/+0.

Skills are not on the captured screen ("View Skills" was not opened), so the Oracle skill rows are `rules`: Scorpion (type skill Stealth): Acrobatics `3 (Dex) + 2 (trained) + 7 (level) = 12`, Athletics `3 + 2 + 7 = 12`, Stealth `3 + 2 + 7 = 12`, Intimidation `0 (Cha)` and Survival `1 (Wis)` untrained. Beetle (Survival): Acrobatics `1 + 2 + 7 = 10`, Athletics `3 + 2 + 7 = 12`, Survival `1 + 2 + 7 = 10`, Stealth `1`, Intimidation `0`. Riding Tarantula (Stealth): Acrobatics `3 + 2 + 7 = 12`, Athletics `2 + 2 + 7 = 11`, Stealth `3 + 2 + 7 = 12`, Intimidation `0`, Survival `2`.

Sizes: the Scorpion row is Small and the Riding Tarantula row Large (both match the screen). The Beetle row lists a size choice ("Medium or Large"); a young companion with a size choice shows the range (#520 decision 6), while Pathbuilder shows Medium (the screen records one size). A display choice, not a number.

Familiar on the same export: see 2.1.

### 1.2 `animal-companions-mature` (Druid 6): four Mature companions, capture #525 (Horse, Beetle, Bear)

Master: level 6. `mature: true`, `incredible: false` (the leftover `incredibleType` is ignored: read `incredible` first). Titles: `Dusty` (name `Dusty - Mature Horse` minus the matching suffix), and `Mature Beetle`, `Mature Bear`, `Mature Wolf` unchanged (no ` - ` suffix to strip).

#### Dusty: Mature Horse, light barding (Large)

Table row: **Horse** (Pathfinder Player Core, ORC; HP 8; Str +3, Dex +2, Con +2, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature = +4; Dex 2 +1 Mature = +3; Con 2 +1 Mature = +3; Int -4 = -4; Wis 1 +1 Mature = +2; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 36 (6 x level 6) + 18 (Con +3 x level 6) = 62 | **62** | capture #525 |
| AC | 10 (base) + 3 (Dex, capped at 5) + 2 (barding trained) + 6 (level) + 1 (light barding) = 22; unarmored would be 10 (base) + 3 (Dex) + 2 (unarmored trained) + 6 (level) = 21 | **22** | capture #525 |
| Perception | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Fortitude | 3 (Con) + 4 (expert) + 6 (level) = 13 | **13** | capture #525 |
| Reflex | 3 (Dex) + 4 (expert) + 6 (level) = 13 | **13** | capture #525 |
| Will | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Strike: hoof (agile) | attack 4 (Str) + 2 (trained) + 6 (level) = 12 | **+12** | capture #525 |
| Strike: hoof (agile) damage | 2d6 + Str 4 | **2d6+4 bludgeoning** | capture #525 |
| Acrobatics | 3 (Dex) + 2 (trained) + 6 (level) = 11 | **11** | capture #525 |
| Athletics | 4 (Str) + 2 (trained) + 6 (level) = 12 | **12** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 6 (level) = 8 | **8** | capture #525 |
| Stealth | 3 (Dex) + 2 (trained) + 6 (level) = 11 | **11** | capture #525 |
| Survival | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Speed | table row {"land":40} | **land 40** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

#### Mature Beetle, light barding

Table row: **Beetle** (Pathfinder Lost Omens: Grand Bazaar, OGL; HP 8; Str +3, Dex +1, Con +3, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature = +4; Dex 1 +1 Mature = +2; Con 3 +1 Mature = +4; Int -4 = -4; Wis 1 +1 Mature = +2; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 36 (6 x level 6) + 24 (Con +4 x level 6) = 68 | **68** | capture #525 |
| AC | 10 (base) + 2 (Dex, capped at 5) + 2 (barding trained) + 6 (level) + 1 (light barding) = 21; unarmored would be 10 (base) + 2 (Dex) + 2 (unarmored trained) + 6 (level) = 20 | **21** | capture #525 |
| Perception | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Fortitude | 4 (Con) + 4 (expert) + 6 (level) = 14 | **14** | capture #525 |
| Reflex | 2 (Dex) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Will | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Strike: mandible | attack 4 (Str) + 2 (trained) + 6 (level) = 12 | **+12** | capture #525 |
| Strike: mandible damage | 2d8 + Str 4 | **2d8+4 piercing** | capture #525 |
| Strike: foot (agile) | attack 4 (Str) + 2 (trained) + 6 (level) = 12 | **+12** | rules |
| Strike: foot (agile) damage | 2d6 + Str 4 | **2d6+4 bludgeoning** | rules |
| Acrobatics | 2 (Dex) + 2 (trained) + 6 (level) = 10 | **10** | capture #525 |
| Athletics | 4 (Str) + 2 (trained) + 6 (level) = 12 | **12** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 6 (level) = 8 | **8** | capture #525 |
| Stealth | 2 (Dex) + 2 (trained) + 6 (level) = 10 | **10** | capture #525 |
| Survival | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Speed | table row {"land":35} | **land 35** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

#### Mature Bear, unarmored

Table row: **Bear** (Pathfinder Player Core, ORC; HP 8; Str +3, Dex +2, Con +2, Int -4, Wis +1, Cha +0; type skill intimidation).
Ability modifiers: Str 3 +1 Mature = +4; Dex 2 +1 Mature = +3; Con 2 +1 Mature = +3; Int -4 = -4; Wis 1 +1 Mature = +2; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 36 (6 x level 6) + 18 (Con +3 x level 6) = 62 | **62** | capture #525 |
| AC | 10 (base) + 3 (Dex) + 2 (unarmored trained) + 6 (level) = 21 | **21** | capture #525 |
| Perception | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Fortitude | 3 (Con) + 4 (expert) + 6 (level) = 13 | **13** | capture #525 |
| Reflex | 3 (Dex) + 4 (expert) + 6 (level) = 13 | **13** | capture #525 |
| Will | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | capture #525 |
| Strike: jaws | attack 4 (Str) + 2 (trained) + 6 (level) = 12 | **+12** | capture #525 |
| Strike: jaws damage | 2d8 + Str 4 | **2d8+4 piercing** | capture #525 |
| Strike: claw (agile) | attack 4 (Str) + 2 (trained) + 6 (level) = 12 | **+12** | rules |
| Strike: claw (agile) damage | 2d6 + Str 4 | **2d6+4 slashing** | rules |
| Acrobatics | 3 (Dex) + 2 (trained) + 6 (level) = 11 | **11** | capture #525 |
| Athletics | 4 (Str) + 2 (trained) + 6 (level) = 12 | **12** | capture #525 |
| Intimidation | 0 (Cha) + 4 (expert) + 6 (level) = 10 | **10** | capture #525 |
| Stealth | 3 (Dex) + 2 (trained) + 6 (level) = 11 | **11** | capture #525 |
| Survival | 2 (Wis) + 2 (trained) + 6 (level) = 10 | **10** | deviates: Pathbuilder 12 |
| Speed | table row {"land":35} | **land 35** | capture #525 |
| Size | row sizes Small, grown by the advancement steps | **Medium** | rules |

Bear Survival: the Bear's type skill is Intimidation, so Mature makes Intimidation expert (`0 + 4 + 6 = 10`, matches the screen) but Survival only trained (`2 + 2 + 6 = 10`). Pathbuilder shows expert (+12): a recorded deviation, rules win.

#### Mature Wolf, unarmored: rules only (no screen)

Table row: **Wolf** (Pathfinder Player Core, ORC; HP 6; Str +2, Dex +3, Con +2, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 2 +1 Mature = +3; Dex 3 +1 Mature = +4; Con 2 +1 Mature = +3; Int -4 = -4; Wis 1 +1 Mature = +2; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 36 (6 x level 6) + 18 (Con +3 x level 6) = 60 | **60** | rules |
| AC | 10 (base) + 4 (Dex) + 2 (unarmored trained) + 6 (level) = 22 | **22** | rules |
| Perception | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 6 (level) = 13 | **13** | rules |
| Reflex | 4 (Dex) + 4 (expert) + 6 (level) = 14 | **14** | rules |
| Will | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | rules |
| Strike: jaws (finesse) | attack 4 (Dex) + 2 (trained) + 6 (level) = 12 | **+12** | rules |
| Strike: jaws (finesse) damage | 2d8 + Str 3 | **2d8+3 piercing** | rules |
| Acrobatics | 4 (Dex) + 2 (trained) + 6 (level) = 12 | **12** | rules |
| Athletics | 3 (Str) + 2 (trained) + 6 (level) = 11 | **11** | rules |
| Intimidation | 0 (Cha) + 2 (trained) + 6 (level) = 8 | **8** | rules |
| Stealth | 4 (Dex) + 2 (trained) + 6 (level) = 12 | **12** | rules |
| Survival | 2 (Wis) + 4 (expert) + 6 (level) = 12 | **12** | rules |
| Speed | table row {"land":40} | **land 40** | rules |
| Size | row sizes Small, grown by the advancement steps | **Medium** | rules |

Rules-only values agree with the survey (`research/pet-rules-survey` section 4: AC 22, HP 60, +12, 2d8+3, saves +13/+14/+12, Perception +12, Speed 40; skills +12, +11, +8, +12, +12). The Wolf is finesse: attack uses Dex `4` (higher than Str `3`), damage uses Str.

### 1.3 `animal-companions-incredible` (Druid 16): four incredible companions, capture #525

Master: level 16. Titles: `Nimble Horse`, `Savage Beetle`, `Indomitable Bear`, `Genie-Touched Wolf` (no nickname, so the title is the whole `name`). **Note:** with no nickname the title and the subtitle derived from structured fields read nearly the same; see Gaps (G1).

#### Nimble Horse 16, light barding (Large), no specialization

Table row: **Horse** (Pathfinder Player Core, ORC; HP 8; Str +3, Dex +2, Con +2, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature +1 Nimble = +5; Dex 2 +1 Mature +2 Nimble = +5; Con 2 +1 Mature +1 Nimble = +4; Int -4 = -4; Wis 1 +1 Mature +1 Nimble = +3; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 96 (6 x level 16) + 64 (Con +4 x level 16) = 168 | **168** | capture #525 |
| AC | 10 (base) + 5 (Dex, capped at 5) + 2 (barding trained) + 16 (level) + 1 (light barding) = 34; unarmored would be 10 (base) + 5 (Dex) + 2 (unarmored trained) + 16 (level) = 33 | **34** | capture #525 |
| Perception | 3 (Wis) + 4 (expert) + 16 (level) = 23 | **23** | deviates: Pathbuilder 25 |
| Fortitude | 4 (Con) + 4 (expert) + 16 (level) = 24 | **24** | deviates: Pathbuilder 26 |
| Reflex | 5 (Dex) + 4 (expert) + 16 (level) = 25 | **25** | deviates: Pathbuilder 28 |
| Will | 3 (Wis) + 4 (expert) + 16 (level) = 23 | **23** | deviates: Pathbuilder 25 |
| Strike: hoof (agile, magical) | attack 5 (Str) + 2 (trained) + 16 (level) = 23 | **+23** | deviates: Pathbuilder 25 |
| Strike: hoof (agile, magical) damage | 2d6 + Str 5 + 2 (Nimble 2) | **2d6+7 bludgeoning** | deviates: Pathbuilder 3d6+7 |
| Acrobatics | 5 (Dex) + 4 (expert) + 16 (level) = 25 | **25** | deviates: Pathbuilder 26 |
| Athletics | 5 (Str) + 2 (trained) + 16 (level) = 23 | **23** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 16 (level) = 18 | **18** | capture #525 |
| Stealth | 5 (Dex) + 2 (trained) + 16 (level) = 23 | **23** | deviates: Pathbuilder 24 |
| Survival | 3 (Wis) + 4 (expert) + 16 (level) = 23 | **23** | capture #525 |
| Speed | table row {"land":40} | **land 40** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

Pathbuilder gives the one-time Specialized bonuses (Dex +1, Int +2, expert attacks, master saves and Perception, three dice) to a companion with **no specialization** once the character has Specialized Companion. The rules give them only with a specialization (`#520` decision 2: key off a non-empty `specializations`), so every row marked `deviates` here is the Pathbuilder screen, not the golden. AC (34), HP (168) and Speed agree because Dex is capped at 5 by the light barding and the Specialized bonuses touch neither HP nor Speed. Rules damage: `2d6 + Str 5 + 2 (Nimble) = 2d6+7`; Pathbuilder shows three dice with the Nimble bonus not doubled.

#### Savage Beetle 16, light barding, Racer (Swimming) + Ambusher

Table row: **Beetle** (Pathfinder Lost Omens: Grand Bazaar, OGL; HP 8; Str +3, Dex +1, Con +3, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature +2 Savage = +6; Dex 1 +1 Mature +1 Savage +1 Specialized +1 Ambusher = +5; Con 3 +1 Mature +1 Savage +1 Racer (Swimming) = +6; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +1 Savage = +3; Cha 0 = +0.
Ranks: Perception master (Specialized); saves legendary (Racer (Swimming)); unarmed expert (Specialized); unarmored expert (Ambusher); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 96 (6 x level 16) + 96 (Con +6 x level 16) = 200 | **200** | capture #525 |
| AC | 10 (base) + 5 (Dex, capped at 5) + 2 (barding trained) + 16 (level) + 1 (light barding) = 34; unarmored would be 10 (base) + 5 (Dex) + 4 (unarmored expert) + 16 (level) = 35 | **34** | capture #525 |
| Perception | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | capture #525 |
| Fortitude | 6 (Con) + 8 (legendary) + 16 (level) = 30 | **30** | capture #525 |
| Reflex | 5 (Dex) + 6 (master) + 16 (level) = 27 | **27** | capture #525 |
| Will | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | capture #525 |
| Strike: mandible (magical) | attack 6 (Str) + 4 (expert) + 16 (level) = 26 | **+26** | capture #525 |
| Strike: mandible (magical) damage | 3d8 + Str 6 + 6 (Savage 3, doubled by Specialized) | **3d8+12 piercing** | capture #525 |
| Strike: foot (agile, magical) | attack 6 (Str) + 4 (expert) + 16 (level) = 26 | **+26** | rules |
| Strike: foot (agile, magical) damage | 3d6 + Str 6 + 6 (Savage 3, doubled by Specialized) | **3d6+12 bludgeoning** | rules |
| Acrobatics | 5 (Dex) + 2 (trained) + 16 (level) = 23 | **23** | capture #525 |
| Athletics | 6 (Str) + 4 (expert) + 16 (level) = 26 | **26** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 16 (level) = 18 | **18** | capture #525 |
| Stealth | 5 (Dex) + 4 (expert) + 16 (level) = 25 | **25** | capture #525 |
| Survival | 3 (Wis) + 4 (expert) + 16 (level) = 23 | **23** | capture #525 |
| Speed | table row {"land":35}; Racer (Swimming): no swim Speed, nothing added | **land 35** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

Racer (Swimming): the Beetle has no swim Speed, so nothing is added to any Speed (the capture agrees: 35). Unarmored AC would be `10 + 5 (Dex) + 4 (unarmored expert, Ambusher) + 16 = 35` (the capture notes 35); in light barding the raise does not count: AC 34. Stealth: Ambusher "up" gives expert, because the Beetle's type skill is Survival, not Stealth.

#### Indomitable Bear 16, Bully + Daredevil, unarmored

Table row: **Bear** (Pathfinder Player Core, ORC; HP 8; Str +3, Dex +2, Con +2, Int -4, Wis +1, Cha +0; type skill intimidation).
Ability modifiers: Str 3 +1 Mature +1 Indomitable +1 Bully = +6; Dex 2 +1 Mature +1 Indomitable +1 Specialized +1 Daredevil = +6; Con 2 +1 Mature +2 Indomitable = +5; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +1 Indomitable = +3; Cha 0 +3 Bully = +3.
Ranks: Perception master (Specialized); saves master (Specialized); unarmed expert (Specialized); unarmored expert (Daredevil); barding expert (Indomitable).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 96 (6 x level 16) + 80 (Con +5 x level 16) = 184 | **184** | capture #525 |
| AC | 10 (base) + 6 (Dex) + 4 (unarmored expert) + 16 (level) = 36 | **36** | capture #525 |
| Perception | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | capture #525 |
| Fortitude | 5 (Con) + 6 (master) + 16 (level) = 27 | **27** | capture #525 |
| Reflex | 6 (Dex) + 6 (master) + 16 (level) = 28 | **28** | capture #525 |
| Will | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | capture #525 |
| Strike: jaws (magical) | attack 6 (Str) + 4 (expert) + 16 (level) = 26 | **+26** | capture #525 |
| Strike: jaws (magical) damage | 3d8 + Str 6 + 6 (Indomitable 3, doubled by Specialized) | **3d8+12 piercing** | capture #525 |
| Strike: claw (agile, magical) | attack 6 (Str) + 4 (expert) + 16 (level) = 26 | **+26** | rules |
| Strike: claw (agile, magical) damage | 3d6 + Str 6 + 6 (Indomitable 3, doubled by Specialized) | **3d6+12 slashing** | rules |
| Acrobatics | 6 (Dex) + 6 (master) + 16 (level) = 28 | **28** | rules |
| Athletics | 6 (Str) + 4 (expert) + 16 (level) = 26 | **26** | rules |
| Intimidation | 3 (Cha) + 6 (master) + 16 (level) = 25 | **25** | rules |
| Stealth | 6 (Dex) + 2 (trained) + 16 (level) = 24 | **24** | rules |
| Survival | 3 (Wis) + 2 (trained) + 16 (level) = 21 | **21** | rules |
| Speed | table row {"land":35} | **land 35** | capture #525 |
| Size | row sizes Small, grown by the advancement steps | **Large** | rules |

Skills here are rules-only (the screen was captured for numbers above). Athletics: Indomitable raises it to expert and Bully raises it "to expert, or master if already expert from its type": the species row (Bear: Intimidation) does not make Athletics expert, so Bully gives expert, `6 + 4 + 16 = 26` (decision 4 on #531). Under the wider "from any type" reading it would be master, +28. Intimidation: the Bear's type skill, expert from Mature, master after Bully (`3 (Cha, Bully) + 6 + 16 = 25`). Daredevil: Acrobatics master (`6 + 6 + 16 = 28`) and unarmored expert in AC (`10 + 6 + 4 + 16 = 36`, matches the screen).

#### Genie-Touched (Djinni) Wolf 16, Tracker + Wrecker, unarmored

Table row: **Wolf** (Pathfinder Player Core, ORC; HP 6; Str +2, Dex +3, Con +2, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 2 +1 Mature +1 Genie-Touched (Djinni) +1 Wrecker = +5; Dex 3 +1 Mature +1 Genie-Touched (Djinni) +1 Specialized = +6; Con 2 +1 Mature +1 Genie-Touched (Djinni) = +4; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +2 Genie-Touched (Djinni) +1 Tracker = +5; Cha 0 = +0.
Ranks: Perception master (Specialized); saves master (Specialized); unarmed expert (Specialized); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 64 (Con +4 x level 16) = 166 | **166** | capture #525 |
| AC | 10 (base) + 6 (Dex) + 2 (unarmored trained) + 16 (level) = 34 | **34** | capture #525 |
| Perception | 5 (Wis) + 6 (master) + 16 (level) = 27 | **27** | capture #525 |
| Fortitude | 4 (Con) + 6 (master) + 16 (level) = 26 | **26** | capture #525 |
| Reflex | 6 (Dex) + 6 (master) + 16 (level) = 28 | **28** | capture #525 |
| Will | 5 (Wis) + 6 (master) + 16 (level) = 27 | **27** | capture #525 |
| Strike: jaws (finesse, magical) | attack 6 (Dex) + 4 (expert) + 16 (level) = 26 | **+26** | capture #525 |
| Strike: jaws (finesse, magical) damage | 3d8 + Str 5 + 6 (Genie-Touched (Djinni) 3, doubled by Specialized) | **3d8+11 piercing** | capture #525 |
| Acrobatics | 6 (Dex) + 4 (expert) + 16 (level) = 26 | **26** | rules |
| Athletics | 5 (Str) + 6 (master) + 16 (level) = 27 | **27** | rules |
| Intimidation | 0 (Cha) + 2 (trained) + 16 (level) = 18 | **18** | rules |
| Stealth | 6 (Dex) + 2 (trained) + 16 (level) = 24 | **24** | rules |
| Survival | 5 (Wis) + 6 (master) + 16 (level) = 27 | **27** | rules |
| Speed | table row {"land":40} | **land 40** | capture #525 |
| Size | row sizes Small, grown by the advancement steps | **Medium** | rules |

Genie-Touched: resistance 5 to acid (Djinni), magical and air traits on attacks, no growth: the Wolf (Small) is Medium after Mature and stays Medium (matches the capture). The Wolf is finesse, so the attack uses Dex 6; damage uses Str 5 (`3d8 + 5 + 6 = 3d8+11`, matches). Skills (rules-only): Survival is the Wolf's type skill, so Mature makes it expert and Tracker master (`5 + 6 + 16 = 27`); Athletics: Wrecker master (`5 + 6 + 16 = 27`).

#### Level 12 variants (capture #525)

The level 12 screens were taken with the same build lowered to level 12 (Pathbuilder clears specializations when the level drops, so the Beetle has none). Variant: `loadBuild("animal-companions-incredible")` with `level: 12` and `pets[1].specializations: []`. The Bear and Wolf were not captured at 12.

#### Nimble Horse 12, light barding (Large) (variant)

Table row: **Horse** (Pathfinder Player Core, ORC; HP 8; Str +3, Dex +2, Con +2, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature +1 Nimble = +5; Dex 2 +1 Mature +2 Nimble = +5; Con 2 +1 Mature +1 Nimble = +4; Int -4 = -4; Wis 1 +1 Mature +1 Nimble = +3; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 72 (6 x level 12) + 48 (Con +4 x level 12) = 128 | **128** | capture #525 |
| AC | 10 (base) + 5 (Dex, capped at 5) + 2 (barding trained) + 12 (level) + 1 (light barding) = 30; unarmored would be 10 (base) + 5 (Dex) + 2 (unarmored trained) + 12 (level) = 29 | **30** | capture #525 |
| Perception | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Fortitude | 4 (Con) + 4 (expert) + 12 (level) = 20 | **20** | capture #525 |
| Reflex | 5 (Dex) + 4 (expert) + 12 (level) = 21 | **21** | capture #525 |
| Will | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Strike: hoof (agile, magical) | attack 5 (Str) + 2 (trained) + 12 (level) = 19 | **+19** | capture #525 |
| Strike: hoof (agile, magical) damage | 2d6 + Str 5 + 2 (Nimble 2) | **2d6+7 bludgeoning** | capture #525 |
| Acrobatics | 5 (Dex) + 4 (expert) + 12 (level) = 21 | **21** | capture #525 |
| Athletics | 5 (Str) + 2 (trained) + 12 (level) = 19 | **19** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 12 (level) = 14 | **14** | capture #525 |
| Stealth | 5 (Dex) + 2 (trained) + 12 (level) = 19 | **19** | capture #525 |
| Survival | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Speed | table row {"land":40} | **land 40** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

#### Savage Beetle 12, light barding, no specialization (variant)

Table row: **Beetle** (Pathfinder Lost Omens: Grand Bazaar, OGL; HP 8; Str +3, Dex +1, Con +3, Int -4, Wis +1, Cha +0; type skill survival).
Ability modifiers: Str 3 +1 Mature +2 Savage = +6; Dex 1 +1 Mature +1 Savage = +3; Con 3 +1 Mature +1 Savage = +5; Int -4 = -4; Wis 1 +1 Mature +1 Savage = +3; Cha 0 = +0.
Ranks: Perception expert (Mature); saves expert (Mature); unarmed trained (young); unarmored trained (young); barding trained (young).

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 72 (6 x level 12) + 60 (Con +5 x level 12) = 140 | **140** | capture #525 |
| AC | 10 (base) + 3 (Dex, capped at 5) + 2 (barding trained) + 12 (level) + 1 (light barding) = 28; unarmored would be 10 (base) + 3 (Dex) + 2 (unarmored trained) + 12 (level) = 27 | **28** | capture #525 |
| Perception | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Fortitude | 5 (Con) + 4 (expert) + 12 (level) = 21 | **21** | capture #525 |
| Reflex | 3 (Dex) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Will | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Strike: mandible (magical) | attack 6 (Str) + 2 (trained) + 12 (level) = 20 | **+20** | capture #525 |
| Strike: mandible (magical) damage | 2d8 + Str 6 + 3 (Savage 3) | **2d8+9 piercing** | capture #525 |
| Strike: foot (agile, magical) | attack 6 (Str) + 2 (trained) + 12 (level) = 20 | **+20** | rules |
| Strike: foot (agile, magical) damage | 2d6 + Str 6 + 3 (Savage 3) | **2d6+9 bludgeoning** | rules |
| Acrobatics | 3 (Dex) + 2 (trained) + 12 (level) = 17 | **17** | capture #525 |
| Athletics | 6 (Str) + 4 (expert) + 12 (level) = 22 | **22** | capture #525 |
| Intimidation | 0 (Cha) + 2 (trained) + 12 (level) = 14 | **14** | capture #525 |
| Stealth | 3 (Dex) + 2 (trained) + 12 (level) = 17 | **17** | capture #525 |
| Survival | 3 (Wis) + 4 (expert) + 12 (level) = 19 | **19** | capture #525 |
| Speed | table row {"land":35} | **land 35** | capture #525 |
| Size | row sizes Medium / Large, grown by the advancement steps | **Large** | rules |

#### Barding variant: Beetle 16 in heavy barding (Large)

Capture #525 also recorded the Savage Ambusher Beetle in `Barding, Heavy (Large)`: AC 34, Speed 30 in Pathbuilder. Variant: the export with `armor: "Barding, Heavy (Large)"`.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 3 (Dex, capped at 3) + 2 (barding trained) + 16 (level) + 3 (heavy barding) = 34 | **34** | capture #525 |
| Speed | row land 35; the barding Speed penalty is not applied (owner decision on #525) | **land 35** | deviates: Pathbuilder land 30 |

### 1.4 Synthetic companion cases (rules only)

No fixture or screen backs these; every row is `rules` unless it says otherwise. Each is a synthetic `pets[]` entry on a Druid (level in the heading) unless noted; only the stats the case changes are shown, but the numbers are the full computation.

#### Racer forms

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| Crocodile, Mature, Racer (Swimming), level 8 | row {"land":20,"swim":25}; Racer (Swimming): swim +10 status | **land 20, swim 35** | deviates: Pathbuilder swim 25 (per #525, not screened on an animal with a swim Speed) |
|   Fortitude (legendary from Racer) | 4 (Con) + 8 (legendary) + 8 (level) = 20 | **20** | rules |
| Bird, Mature, Racer (Flying), level 8 | row {"land":10,"fly":60}; Racer (Flying): fly +10 status | **land 10, fly 70** | deviates: Pathbuilder fly 60 (per #525, not screened on an animal with a fly Speed) |
|   Fortitude (legendary from Racer) | 3 (Con) + 8 (legendary) + 8 (level) = 19 | **19** | rules |
| Wolf, Mature, Racer (plain), level 8 | row {"land":40}; Racer: land +10 status | **land 50** | rules |
|   Fortitude (legendary from Racer) | 4 (Con) + 8 (legendary) + 8 (level) = 20 | **20** | rules |
| Wolf, Mature, Racer (Swimming), level 8 (no swim Speed) | row {"land":40}; Racer (Swimming): no swim Speed, nothing added | **land 40** | rules (Pathbuilder agrees: no change) |
|   Fortitude (legendary from Racer) | 4 (Con) + 8 (legendary) + 8 (level) = 20 | **20** | rules |

Plain Racer on the Wolf: land `40 + 10 (status) = 50`; Pathbuilder agrees (capture #525: plain Racer adds +10).

#### Genie-only specializations (rules text only; no capture)

Each on a Genie-Touched Wolf at level 16 with that one specialization (the Specialized one-time bonuses apply). Type and specialization pairings follow the rules ("can only be selected by marid-touched companions" and so on).

**Deep Diver on Marid-Touched Wolf.** Specialization effects: Con +1; swim 30 (the Wolf has none); Athletics master; barding expert.

Ability modifiers: Str 2 +1 Mature +1 Genie-Touched (Marid) = +4; Dex 3 +1 Mature +1 Genie-Touched (Marid) +1 Specialized = +6; Con 2 +1 Mature +1 Genie-Touched (Marid) +1 Deep Diver = +5; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +2 Genie-Touched (Marid) = +4; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 80 (Con +5 x level 16) = 182 | **182** | rules |
| AC | 10 (base) + 6 (Dex) + 2 (unarmored trained) + 16 (level) = 34 | **34** | rules |
| Reflex | 6 (Dex) + 6 (master) + 16 (level) = 28 | **28** | rules |
| Attack (jaws) | 6 (Dex) + 4 (expert) + 16 (level) = 26 | **+26** | rules |
| Damage | 3d8 + Str 4 + 6 (Genie-Touched (Marid) 3, doubled by Specialized) | **3d8+10 piercing** | rules |
| Athletics | 4 (Str) + 6 (master) + 16 (level) = 26 | **26** | rules |
| Acrobatics | 6 (Dex) + 2 (trained) + 16 (level) = 24 | **24** | rules |
| Speed | Deep Diver: swim 30 | **land 40, swim 30** | rules |

**Steadfast Strider on Shaitan-Touched Wolf.** Specialization effects: Str +1; barding expert.

Ability modifiers: Str 2 +1 Mature +1 Genie-Touched (Shaitan) +1 Steadfast Strider = +5; Dex 3 +1 Mature +1 Genie-Touched (Shaitan) +1 Specialized = +6; Con 2 +1 Mature +1 Genie-Touched (Shaitan) = +4; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +2 Genie-Touched (Shaitan) = +4; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 64 (Con +4 x level 16) = 166 | **166** | rules |
| AC | 10 (base) + 6 (Dex) + 2 (unarmored trained) + 16 (level) = 34 | **34** | rules |
| Reflex | 6 (Dex) + 6 (master) + 16 (level) = 28 | **28** | rules |
| Attack (jaws) | 6 (Dex) + 4 (expert) + 16 (level) = 26 | **+26** | rules |
| Damage | 3d8 + Str 5 + 6 (Genie-Touched (Shaitan) 3, doubled by Specialized) | **3d8+11 piercing** | rules |
| Athletics | 5 (Str) + 4 (expert) + 16 (level) = 25 | **25** | rules |
| Acrobatics | 6 (Dex) + 2 (trained) + 16 (level) = 24 | **24** | rules |
| Speed | row speeds unchanged | **land 40** | rules |

**Wildfire Scorcher on Efreeti-Touched Wolf.** Specialization effects: Dex +1; Reflex legendary; unarmored expert; fire resistance equal to level (16) as card text.

Ability modifiers: Str 2 +1 Mature +1 Genie-Touched (Efreeti) = +4; Dex 3 +1 Mature +1 Genie-Touched (Efreeti) +1 Specialized +1 Wildfire Scorcher = +7; Con 2 +1 Mature +1 Genie-Touched (Efreeti) = +4; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +2 Genie-Touched (Efreeti) = +4; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 64 (Con +4 x level 16) = 166 | **166** | rules |
| AC | 10 (base) + 7 (Dex) + 4 (unarmored expert) + 16 (level) = 37 | **37** | rules |
| Reflex | 7 (Dex) + 8 (legendary) + 16 (level) = 31 | **31** | rules |
| Attack (jaws) | 7 (Dex) + 4 (expert) + 16 (level) = 27 | **+27** | rules |
| Damage | 3d8 + Str 4 + 6 (Genie-Touched (Efreeti) 3, doubled by Specialized) | **3d8+4 piercing plus 6 fire** | rules |
| Athletics | 4 (Str) + 2 (trained) + 16 (level) = 22 | **22** | rules |
| Acrobatics | 7 (Dex) + 4 (expert) + 16 (level) = 27 | **27** | rules |
| Speed | row speeds unchanged | **land 40** | rules |

**Wind Chaser - Land on Djinni-Touched Wolf.** Specialization effects: Dex +1; Acrobatics master; Reflex legendary; unarmored expert; +20 status to Speed.

Ability modifiers: Str 2 +1 Mature +1 Genie-Touched (Djinni) = +4; Dex 3 +1 Mature +1 Genie-Touched (Djinni) +1 Specialized +1 Wind Chaser - Land = +7; Con 2 +1 Mature +1 Genie-Touched (Djinni) = +4; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +2 Genie-Touched (Djinni) = +4; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 64 (Con +4 x level 16) = 166 | **166** | rules |
| AC | 10 (base) + 7 (Dex) + 4 (unarmored expert) + 16 (level) = 37 | **37** | rules |
| Reflex | 7 (Dex) + 8 (legendary) + 16 (level) = 31 | **31** | rules |
| Attack (jaws) | 7 (Dex) + 4 (expert) + 16 (level) = 27 | **+27** | rules |
| Damage | 3d8 + Str 4 + 6 (Genie-Touched (Djinni) 3, doubled by Specialized) | **3d8+10 piercing** | rules |
| Athletics | 4 (Str) + 2 (trained) + 16 (level) = 22 | **22** | rules |
| Acrobatics | 7 (Dex) + 6 (master) + 16 (level) = 29 | **29** | rules |
| Speed | Wind Chaser - Land: land +20 status | **land 60** | rules |

Efreeti-Touched damage: the +3 extra damage (doubled to +6 by Specialized) is fire damage, not piercing, so the string is `3d8+4 piercing plus 6 fire` (Str 4), as in the Wildfire Scorcher row above.

#### Auspice, Peerless Mascot, Shade, Spirit-blessed

**Auspice on a Mature Horse (Faithful Steed), level 16.** Int +2, Wis +1, Religion expert, max HP +20 (25 at 18, 30 at 20), fly Speed = land Speed. The celestial or fiend extra (+5 HP, weakness 5) stays in the card's verbatim text: the export cannot tell.

Ability modifiers: Str 3 +1 Mature = +4; Dex 2 +1 Mature +1 Specialized = +4; Con 2 +1 Mature = +3; Int -4 +2 Specialized +2 Auspice = +0; Wis 1 +1 Mature +1 Auspice = +3; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 8 (ancestry HP) + 96 (6 x level 16) + 48 (Con +3 x level 16) + 20 (Auspice) = 172 | **172** | rules |
| AC | 10 (base) + 4 (Dex) + 2 (unarmored trained) + 16 (level) = 32 | **32** | rules |
| Perception | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | rules |
| Speed | Auspice: fly = land 40 | **land 40, fly 40** | rules |
| Religion | 3 (Wis) + 4 (expert) + 16 (level) = 23 | **23** | rules |

**Peerless Mascot on a Mature Wolf, level 16.** Int +2, Wis +1, Warfare Lore expert (an extra skill row), max HP +20, climb and swim = land Speed (all equal the highest Speed).

Ability modifiers: Str 2 +1 Mature = +3; Dex 3 +1 Mature +1 Specialized = +5; Con 2 +1 Mature = +3; Int -4 +2 Specialized +2 Peerless Mascot = +0; Wis 1 +1 Mature +1 Peerless Mascot = +3; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 48 (Con +3 x level 16) + 20 (Peerless Mascot) = 170 | **170** | rules |
| AC | 10 (base) + 5 (Dex) + 2 (unarmored trained) + 16 (level) = 33 | **33** | rules |
| Perception | 3 (Wis) + 6 (master) + 16 (level) = 25 | **25** | rules |
| Speed | Peerless Mascot: land, climb, swim all 40 | **land 40, climb 40, swim 40** | rules |
| Warfare Lore | 0 (Int) + 4 (expert) + 16 (level) = 20 | **20** | rules |

**Shade on a Nimble Wolf, level 12.** darkvision, resistance 5 to all but force (card text), unarmored defense expert, **master if nimble**. Key `Shade` is not yet seen in an export.

Ability modifiers: Str 2 +1 Mature +1 Nimble = +4; Dex 3 +1 Mature +2 Nimble +1 Specialized = +7; Con 2 +1 Mature +1 Nimble = +4; Int -4 +2 Specialized = -2; Wis 1 +1 Mature +1 Nimble = +3; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 72 (6 x level 12) + 48 (Con +4 x level 12) = 126 | **126** | rules |
| AC | 10 (base) + 7 (Dex) + 6 (unarmored master) + 12 (level) = 35 | **35** | rules |
| Perception | 3 (Wis) + 6 (master) + 12 (level) = 21 | **21** | rules |
| Speed | row speeds unchanged | **land 40** | rules |

**Spirit-blessed on a Mature Wolf, level 16.** only the one-time Specialized bonuses (Dex +1, Int +2, expert attacks, master saves and Perception, 3 dice) plus a text card (ghost touch).

Ability modifiers: Str 2 +1 Mature = +3; Dex 3 +1 Mature +1 Specialized = +5; Con 2 +1 Mature = +3; Int -4 +2 Specialized = -2; Wis 1 +1 Mature = +2; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 6 (ancestry HP) + 96 (6 x level 16) + 48 (Con +3 x level 16) = 150 | **150** | rules |
| AC | 10 (base) + 5 (Dex) + 2 (unarmored trained) + 16 (level) = 33 | **33** | rules |
| Perception | 2 (Wis) + 6 (master) + 16 (level) = 24 | **24** | rules |
| Speed | row speeds unchanged | **land 40** | rules |

#### Feats that change companion numbers

Each applies to "the one companion" (or to the one identifiable fit; otherwise it shows as text on each eligible companion and raises `pet_feat_unassigned`). Base for these: a Druid with one companion. Effects quoted from the feat text (ORC/OGL, pinned Foundry pack).

| Feat (case) | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| Fell Rider (Young Horse 5: "becomes trained in Intimidation") | Cha +0 + 2 (trained) + 5 (level) = 7; without the feat untrained 0 | **Intimidation +7** | rules |
| Chorus Companion (Young Horse 5: Performance "trained, or expert if already trained") | Cha +0 + 2 + 5 = 7; a companion already trained in Performance (Animal Trainer): +4 (expert) = 9 | **Performance +7** | rules |
| Stealthy Companion (Mature Wolf 14, Ambusher: "Stealth increases to master") | without the feat Ambusher makes Stealth expert: Dex +6 + 4 + 14 = 24; with it master: 6 + 6 + 14 = 26 (legendary +2 more if already master) | **Stealth +26** | rules |
| Nidalese Horselord Dedication (Horse: "Speed also increases by 5 feet") | land 40 + 5 = 45 | **land 45** | rules |
| Chiardmar Steed (Horse: "+5 foot status bonus to its Speed") | land 40 + 5 (status) = 45; with Racer (+10 status) only the larger status applies: 40 + 10 = 50 | **land 45** (50 with Racer) | rules |
| Beast Lord Dedication (united companion Int "to +0, or by 1 if greater than +0") | Horse Int -4 becomes +0 | **Int +0** | rules |
| Billowing Wings (winged companion: gust, 1d4 bludgeoning, ranged, air, propulsive) | Bird 5 Young: attack Dex 3 + 2 + 5 = 10 (ranged uses Dex); damage 1d4 + half Str (propulsive) | **gust +10, 1d4 + half Str** | rules |
| Gigantic Megafauna Companion (Elephant: "increases in size to Huge but doesn't otherwise change its statistics") | row size Large; the feat lifts the Large cap | **Huge** | rules |
| Animal Trainer Dedication (Young Wolf 5: "trained in Performance instead of the skill listed for its type") | Performance Cha +0 + 2 + 5 = 7; Survival (the Wolf's species skill) untrained: Wis +1 = 1 | **Performance +7; Survival +1** | rules |
| Mature Trained Companion (Mature Wolf 6: "Performance expert instead of one of the three skill increases") | Performance Cha +0 + 4 + 6 = 10; Survival not raised: Wis +2 (untrained) = 2; Intimidation and Stealth trained as for Mature | **Performance +10** | rules |
| Celestial Mount / Fiendish Mount (legacy champion 20) | max HP +40 (survey table, AoN F:261 / F:1694); the fly Speed value is not stated in the pinned sources | **HP +40**; fly: see Gaps G2 | rules |
| Demon-Hunting Companion, Rough Rider | text only: no number changes (scent against fiends only; a wolf gains the mount ability) | text card | rules |

Assignment with several companions (decision 7 on #531): a feat with an identifiable target (a horse feat; Gigantic Megafauna) applies only when exactly one companion fits; otherwise it is a text card on each eligible companion and `pet_feat_unassigned` is raised. Example: the `animal-companions-mature` export has one Horse, so Chiardmar Steed applies (Horse land 45); `many-pets-oracle` has no horse, so a Chiardmar Steed there is text on every companion with the warning.

#### Row flags and size

| Case | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| Zombie 6, Mature, `mindless`: HP | 10 (ancestry HP) + 36 (6 x level 6) + 30 (Con +5 x level 6) = 76 | **76** | rules |
|   AC | 10 (base) + 1 (Dex) + 2 (unarmored trained) + 6 (level) = 19 | **19** | rules |
|   Perception / saves | Perception 1 (Wis) + 4 (expert) + 6 (level) = 11; Fort 5 (Con) + 4 (expert) + 6 (level) = 15; Ref 1 (Dex) + 4 (expert) + 6 (level) = 11; Will 1 (Wis) + 4 (expert) + 6 (level) = 11 | **+11 / +15, +11, +11** | rules |
|   Skills: only Acrobatics and Athletics are trained (the Mature raises to Intimidation, Stealth and Survival are skipped and left out of the breakdown) | Acrobatics 1 (Dex) + 2 (trained) + 6 (level) = 9; Athletics 3 (Str) + 2 (trained) + 6 (level) = 11; Intimidation 0 (Cha) + 0 (untrained) = 0; Stealth 1 (Dex) + 0 (untrained) = 1; Survival 1 (Wis) + 0 (untrained) = 1 | **Acrobatics +9, Athletics +11; others +0, +1, +1 untrained** | rules |
|   Size | row Small or Medium, Mature grows one size | **Medium or Large** | rules |
| Goblin Dog 3, Young (`optionalGrowth`) | row size Medium | **Medium** | rules |
| Goblin Dog 6, Mature: size | Mature grows it to Large unless the player keeps it Medium (the choice is not exported) | **Large or Medium** | rules |

`noGrowth` (Jimothy) has no table row: Jimothy was excluded from the pinned tables (`gaps.json`: its source is "Paizo CUP", not ORC or OGL), so a Jimothy companion gets the unknown-animal minimal card. The `noGrowth` size rule therefore has no golden until a row exists (Gap G3).

#### Minimal cards (no numbers) and warnings

Each of these yields a card with title, subtitle, abilities, equipment and a "numbers not available" note, no HP, AC, saves or skills, and exactly one warning:

| Input | Rule | Warning |
| --- | --- | --- |
| Unicorn, Cu Sith or Giant Dragonfly (`gaps.json` rows: released after the pinned module commit) | `animal` not in the table | `pet_animal_unknown` |
| Any other animal name not in the table; `Boarhound` is an alias of `Isgeri Boarhound` and **does** resolve | lookup by `animal` | `pet_animal_unknown` (not for Boarhound) |
| `specializations` containing an unrecognised string (for example `Frobnicator`) | any unsupported string poisons the whole advancement | `pet_advancement_unsupported` |
| `incredible: true` with `incredibleType` blank or unrecognised (including Unseen, which a remaster Pathbuilder cannot export) | no supported incredible type | `pet_advancement_unsupported` |
| `armor` not in the barding alias list (for example a magic barding) | AC cannot be built: `ac: null`, other numbers still shown | `barding_unknown` |

Skeletal, zombie and other `mindless` rows apply their rows normally; a mindless companion with a barred specialization in the export still gets that specialization's non-skill changes, with no warning (decision 5 on #531).

## 2. Familiars

### Rules applied

- HP = 5 x level (+ 2 x level with Tough). Speed 25, Tiny, low-light vision. Tough, Flier (fly 25), Climber (climb 25), Burrower (burrow 5), Amphibious (swim 25 beside land 25), Animated, and the senses abilities are applied; Skilled, Fast Movement and the Resistance line are card text with a note that the choices are not exported.
- AC = the master's current armor AC without the shield (`acFromMaster`, sheet `ac: null`; the viewer recombines it live). Saves = the master's save with only item bonuses kept (circumstance and status removed); the line reads "Equals your <save> save".
- Perception, Acrobatics, Stealth = level + max(3, highest casting attribute modifier). The pool is every `spellCasters` entry except `Other Spells` and innate ones, **whatever proficiency they show**, plus the attributes in the `focus` block. `Alchemical Familiar` replaces the pool with Int; `Elemental Familiar` replaces it with Con only for a Kineticist class, dual class or Kineticist Dedication. The minimum 3 stays. Other skills and Lores: level only. The master's item bonuses and `mods` never apply to Perception or skills.
- A Pet-feat pet (`Pet` feat and no feat or special containing "Familiar"): same numbers, but Perception, Acrobatics and Stealth are always 3 + level.

### 2.1 `many-pets-oracle`: Spider Mask familiar (Oracle 7), capture #510

Export: `{type: "Familiar", name: "Familiar (Spider Mask (Adaze))", specific: null, abilities: ["Darkvision", "Share Senses", "Tattoo Transformation", "Manual Dexterity"]}`. Title is the name verbatim, subtitle `Familiar` (no `specific`); key `pets:familiar-spider-mask-adaze#1`. Master: Oracle 7, Cha 19 (+4), unarmored in Explorer's Clothing (+1 potency), saves with a +1 item bonus (`mods`). Casting pool: Oracle (Cha +4); `Other Spells` is excluded; focus Cha +4. No Tough, so HP 5 x 7. Ability tags on the screen: Darkvision and Manual Dexterity "Familiar Ability", Share Senses and Tattoo Transformation "Master Ability".

#### Spider Mask familiar

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 35 (5 x level 7) = 35 | **35** | capture #510 |
| AC | master's worn armor without shield: 10 (base) + 2 (Dex/armor) + 9 (proficiency + level) + 1 (item) = 22 | **22** | capture #510 |
| Fortitude | master: 0 (Con) + 2 (trained) + 7 (level) + 1 (item bonus) = 10 | **10** | capture #510 |
| Reflex | master: 2 (Dex) + 2 (trained) + 7 (level) + 1 (item bonus) = 12 | **12** | capture #510 |
| Will | master: 2 (Wis) + 6 (master) + 7 (level) + 1 (item bonus) = 16 | **16** | capture #510 |
| Perception | 7 (level) + 4 (Oracle (cha) +4) = 11 | **11** | capture #510 |
| Acrobatics, Stealth | 7 (level) + 4 (Oracle (cha) +4) = 11 | **11** | rules |
| Other skills and Lores | 7 (level) = 7 | **7** | rules |
| Speed | land 25 base; abilities: Darkvision, Share Senses, Tattoo Transformation, Manual Dexterity | **land 25** | capture #510 |

The screen's Perception +11 fits both readings (the master's own Perception is also 11: Wis +2, trained, level 7); the rule (level + casting attribute) gives it independently, so the tag is `capture #510` for the number and the rule is confirmed by the Witch below (#526). Size Tiny, senses low-light vision and darkvision (from the ability).

### 2.2 `witch-familiar-perception` (Witch 2), capture #526

Export: `{name: "Familiar", specific: null, abilities: ["Tough", "Flier"]}`; title falls back to `Familiar` (name exactly "Familiar"), subtitle `Familiar`, key `pets:familiar#1`. Master: Int 18 (+4), Wis 10 (+0), one caster (Witch, Int +4; focus Int +4), AC 16 (unarmored: `10 + 2 (Dex) + 2 (trained) + 2 (level)`), saves +6/+6/+6, Perception +4. `specials` carries the patron ability `Familiar of Flowing Script` and junk (`Not Selected`, empty string) that must be tolerated; the patron ability moves to the familiar's card (tag `familiar`) and out of the Actions Class group.

#### Witch familiar (Tough, Flier)

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (5 x level 2) + 4 (Tough (2 x level 2)) = 14 | **14** | capture #526 |
| AC | master's worn armor without shield: 10 (base) + 2 (Dex/armor) + 4 (proficiency + level) + 0 (item) = 16 | **16** | capture #526 |
| Fortitude | master: 2 (Con) + 2 (trained) + 2 (level) = 6 | **6** | capture #526 |
| Reflex | master: 2 (Dex) + 2 (trained) + 2 (level) = 6 | **6** | capture #526 |
| Will | master: 0 (Wis) + 4 (expert) + 2 (level) = 6 | **6** | capture #526 |
| Perception | 2 (level) + 4 (Witch (int) +4) = 6 | **6** | capture #526 |
| Acrobatics, Stealth | 2 (level) + 4 (Witch (int) +4) = 6 | **6** | capture #526 |
| Other skills and Lores | 2 (level) = 2 | **2** | capture #526 |
| Speed | land 25 base; abilities: Tough, Flier | **land 25, fly 25** | capture #526 |

The master-copy reading would give Perception +4; the casting-attribute rule gives +6 and the screen shows +6, which is why #526 was captured on this build. Pathbuilder: "All other skills +2" matches `other`.

### 2.3 `taraan-skyseeker` (Cleric 2 / Witch 2), rules

Export: `{name: "Elemental Wisp (Earth) (Erudite (Eru))", specific: "Elemental Wisp (Earth)", abilities: ["Accompanist", "Elemental", "Speech", "Burrower", "Independent", "Tough"]}`. Title verbatim, subtitle the `specific`, key `pets:elemental-wisp-earth-erudite-eru#1`. No specific-familiar table entry applies (Elemental Wisp is not in the committed list), so no extra number. Master: dual class Cleric / Witch; worn armor Kilted Breastplate (AC 18: `10 + 2 (Dex) + 4 (trained + level) + 2 (item)`) and Caster's Targe (excluded from the familiar's AC). Casting pool: Cleric (wis) +3; Cleric Font (wis) +3; Witch (int) +4; focus (int) +4. Highest +4 (Int), so Perception, Acrobatics, Stealth = 2 + 4. Taraan's `mods` carry only Diplomacy and Religion item bonuses (skills), which never apply to the familiar.

#### Elemental Wisp (Earth) familiar (Tough, Burrower)

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (5 x level 2) + 4 (Tough (2 x level 2)) = 14 | **14** | rules |
| AC | master's worn armor without shield: 10 (base) + 2 (Dex/armor) + 4 (proficiency + level) + 2 (item) = 18 | **18** | rules |
| Fortitude | master: 0 (Con) + 4 (expert) + 2 (level) = 6 | **6** | rules |
| Reflex | master: 2 (Dex) + 2 (trained) + 2 (level) = 6 | **6** | rules |
| Will | master: 3 (Wis) + 4 (expert) + 2 (level) = 9 | **9** | rules |
| Perception | 2 (level) + 4 (Witch (int) +4) = 6 | **6** | rules |
| Acrobatics, Stealth | 2 (level) + 4 (Witch (int) +4) = 6 | **6** | rules |
| Other skills and Lores | 2 (level) = 2 | **2** | rules |
| Speed | land 25 base; abilities: Accompanist, Elemental, Speech, Burrower, Independent, Tough | **land 25, burrow 5** | rules |

### 2.4 `pet-feat-familiar` (Fighter 3, Pet feat), rules

Export: `familiars: [{name: "Familiar", specific: null, abilities: ["Tough", "Climber"]}]`; `feats` has `Pet` (General Feat 3) and no feat or special name contains "Familiar", so this is a Pet-feat pet: `kind: familiar`, title `Familiar`, **subtitle `Pet`**, key `pets:familiar#1`. No spellcaster, but the Pet rule is 3 + level regardless. Every exported ability is trusted (Tough, Climber).

#### Pet-feat pet (Tough, Climber)

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 15 (5 x level 3) + 6 (Tough (2 x level 3)) = 21 | **21** | rules |
| AC | master's worn armor without shield: 10 (base) + 1 (Dex/armor) + 5 (proficiency + level) + 0 (item) = 16 | **16** | rules |
| Fortitude | master: 1 (Con) + 4 (expert) + 3 (level) = 8 | **8** | rules |
| Reflex | master: 1 (Dex) + 4 (expert) + 3 (level) = 8 | **8** | rules |
| Will | master: 0 (Wis) + 4 (expert) + 3 (level) = 7 | **7** | rules |
| Perception | 3 (level) + 3 (Pet base (+3)) = 6 | **6** | rules |
| Acrobatics, Stealth | 3 (level) + 3 (Pet base (+3)) = 6 | **6** | rules |
| Other skills and Lores | 3 (level) = 3 | **3** | rules |
| Speed | land 25 base; abilities: Tough, Climber | **land 25, climb 25** | rules |

### 2.5 `witch-familiar-skilled-resistance` (Witch 1), rules

Export: `abilities: ["Skilled", "Resistance", "Greater Resistance"]`; the skill and the damage types chosen are not exported. Skilled, Resistance and Greater Resistance show as ability text and no number changes; the card `note` reads "Choices for Skilled and Resistance aren't in the export" (no warning). Level 1: HP 5 (no Tough); Int 12 (+1) is below the minimum, so Perception, Acrobatics and Stealth are `1 (level) + 3 (Familiar minimum) = 4`.

#### Skilled / Resistance familiar

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 5 (5 x level 1) = 5 | **5** | rules |
| AC | master's worn armor without shield: 10 (base) + 1 (Dex/armor) + 3 (proficiency + level) + 0 (item) = 14 | **14** | rules |
| Fortitude | master: 1 (Con) + 2 (trained) + 1 (level) = 4 | **4** | rules |
| Reflex | master: 1 (Dex) + 2 (trained) + 1 (level) = 4 | **4** | rules |
| Will | master: 0 (Wis) + 4 (expert) + 1 (level) = 5 | **5** | rules |
| Perception | 1 (level) + 3 (Familiar minimum (+3)) = 4 | **4** | rules |
| Acrobatics, Stealth | 1 (level) + 3 (Familiar minimum (+3)) = 4 | **4** | rules |
| Other skills and Lores | 1 (level) = 1 | **1** | rules |
| Speed | land 25 base; abilities: Skilled, Resistance, Greater Resistance | **land 25** | rules |

### 2.6 Synthetic familiar cases (#534), rules

One standard synthetic master for these: level 5, Dex +2, Con +1, Wis +1, unarmored trained (AC `10 + 2 + 2 + 5 = 19`), Fortitude and Reflex trained (`1 + 2 + 5 = 8`, `2 + 2 + 5 = 9`), Will expert (`1 + 4 + 5 = 10`), no item bonuses, no armor. Only the Perception line (and the card facts) differ between cases; the HP is `5 x 5 = 25` (50 with Tough: `25 + 10 = 35`), AC, saves and "other skills +5" are the same each time and follow the rule. Casting attributes are set per case.

| Case | Arithmetic | Value | Tag | Why |
| --- | --- | --- | --- | --- |
| **Alchemist 5**, `Alchemical Familiar`, Int +3, Cha +4, no spellcasting entry | 5 (level) + 3 (Intelligence (Alchemical Familiar)) = 8 | **Perception, Acrobatics, Stealth +8** | deviates: Pathbuilder +9 (code, no screen) | The override replaces the pool with Int (+3, above the minimum). Pathbuilder takes the max starting from Cha (+4) and shows 5 + 4. |
| **Kineticist 5**, `Elemental Familiar` (Kineticist feat), Con +4, Cha +1 | 5 (level) + 4 (Constitution (Elemental Familiar)) = 9 | **Perception, Acrobatics, Stealth +9** | rules | The override gives Con. Pathbuilder takes Con when higher: same value. |
| **Wizard 5 with Elementalist Dedication**, `Elemental Familiar` (archetype feat), Int +4, Con +1 | 5 (level) + 4 (Wizard casting, Int) = 9 | **Perception, Acrobatics, Stealth +9** | rules | The archetype feat changes no attribute: the pool (Wizard, Int +4) stands. Applying the Kineticist override by mistake would give Con +1, so the minimum 3: +8. |
| **Champion 5 with Familiar Master Dedication**, focus-only (no `spellCasters`), `focus` block Cha +4 | 5 (level) + 4 (focus, Cha) = 9 | **Perception, Acrobatics, Stealth +9** | rules | The focus block counts as a casting attribute (decision 7 on #534). Pathbuilder also reaches +4 here because it starts its max from Cha; the two differ for a focus-only caster whose key attribute is not Cha (Pathbuilder ignores the focus block). |
| **Wizard 5 with the Pet feat only** (Int +4), no familiar | 5 (level) + 3 (Pet base (+3), the casting attribute is not used) = 8 | **Perception, Acrobatics, Stealth +8** | deviates: Pathbuilder +9 (code, no screen) | A Pet-feat pet is always 3 + level. Pathbuilder uses the familiar-grant function, which would apply Int. |
| **Witch 5 with a real familiar and the Pet feat** (Int +4) | 5 (level) + 4 (highest casting attribute, Int) = 9 | **Perception, Acrobatics, Stealth +9** | rules | Pet plus familiar is one `familiars[]` entry: one familiar card with full familiar rules, note "Pathbuilder merges the Pet feat's pet into this familiar; only one is exported". No Pet card, no warning. Rules say these are two creatures; the merge is the recorded deviation. |

**Spellslime** (Wizard 5, Int +4, `specific: "Spellslime"`): the committed specific-familiar table gives Spellslime its own AC, sent as an `ac` Stat with `acFromMaster: false`.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC (Spellslime) | 10 (Base 10 (Ooze Defense)) + 5 (level) = 15 | **15** | rules |

Other committed specific-familiar numbers (all `rules`; Witch 5 baseline, HP 25 without Tough): **Spirit Guide** max HP `25 + 10 = 35` (breakdown line "Spirit Guide"); **Aeon Wyrd** has no land Speed (Speed list empty of `land`); **Talking Head** land Speed 15 (not 25); **Gennayn** Diplomacy = `5 (level) + 4 (familiar attribute, Int) = 9`; **Corgi Mount** (feat) size Small. Their unique abilities (Ooze Defense text, Bound to Mortal, ...) have no text in v1.

## 3. Eidolons

### Rules applied

- **Level 1 attributes at every level** (boosts at 5, 10, 15, 20 are not exported), labelled "base, before attribute boosts". Two presets per type side by side (remaster Brazen: Str +4, Dex +2, AC item +2, Dex cap +3; Slinking: Dex +4, Str +2, AC item +1, Dex cap +4; the other four attributes from the type row). Legacy types have their own preset names and arrays.
- **Summoner class** (class or dual class Summoner): the eidolon's own schedule: Fortitude and Will expert at 1, Reflex and Perception trained; Perception expert at 3; unarmed expert 5, master 13; Reflex expert 9; unarmored expert 11, master 19; Fortitude master 11; Will master 15.
- **Summoner Dedication**: Perception and save ranks copy the character's exported ranks; unarmed and unarmored trained; with `Expert Combat Eidolon` unarmed is expert and unarmored is expert if the character's own `unarmored` rank is expert or better; the key attribute is +3 (not +4) below level 5, +4 from level 5.
- AC = 10 + Dex (capped) + unarmored rank + level + AC item bonus (+ armor potency). Saves = attribute + rank + level (+ resilient rune). Perception = Wis + rank + level (+ item bonus, Ever-Vigilant Senses +2). Strike = key attribute + unarmed rank + level (+ handwraps potency). A Str-key preset has one line "Strikes" (Str). A Dex-key preset has "Finesse Strikes" (Dex) and "Other Strikes" (Str): only the deadly and agile Strikes are finesse.
- An eidolon is **legacy** when `specials` has `Evolution Feat`, `Unlimited Signature Spells`, `Breath Weapon`, `Spirit Touch` or `Negative Essence`; dedication eidolons are always remaster. Eidolon HP is shared with the character (`sharedHp`, `hp: null`). Eidolon damage is not shown in v1 (the screens' weapon-specialization damage, +2 from level 7, is out of scope).

### 3.1 `summoner-eidolon-format-test` (Summoner 1, remaster Dragon), capture #509

Specials: `Dragon Eidolon`, `Manifest Eidolon` (excluded), `Dragon Breath`; no legacy signal, so remaster. Title `Eidolon`, subtitle `Dragon`, key `pets:eidolon#1`. Cha 14, Summoner class. Brazen matches the captured preset (Pathbuilder: Astral Dragon Eidolon, Str +4 Dex +2 Con +1 Int +1 Wis +0 Cha +1, AC item +2, Dex cap +3; the Stat Block names the preset "Marauding Dragon").

#### Dragon eidolon, level 1

Type row: **Dragon Eidolon** (Pathfinder Impossible Magic, ORC); ranks: Fortitude expert, Reflex trained, Will expert, Perception trained, unarmed trained, unarmored trained (class schedule).

Preset **Brazen** (str-key): Str +4, Dex +2, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 1 (level) + 2 (eidolon item bonus (Brazen)) = 17 | **17** | capture #509 |
| Fortitude | 1 (Con) + 4 (expert) + 1 (level) = 6 | **6** | capture #509 |
| Reflex | 2 (Dex) + 2 (trained) + 1 (level) = 5 | **5** | capture #509 |
| Will | 0 (Wis) + 4 (expert) + 1 (level) = 5 | **5** | capture #509 |
| Perception | 0 (Wis) + 2 (trained) + 1 (level) = 3 | **3** | capture #509 |
| Strikes | 4 (Str) + 2 (trained) + 1 (level) = 7 | **+7** | capture #509 |

Preset **Slinking** (dex-key): Str +2, Dex +4, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 1 (level) + 1 (eidolon item bonus (Slinking)) = 18 | **18** | rules |
| Fortitude | 1 (Con) + 4 (expert) + 1 (level) = 6 | **6** | rules |
| Reflex | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **7** | rules |
| Will | 0 (Wis) + 4 (expert) + 1 (level) = 5 | **5** | rules |
| Perception | 0 (Wis) + 2 (trained) + 1 (level) = 3 | **3** | rules |
| Finesse Strikes | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **+7** | rules |
| Other Strikes | 2 (Str) + 2 (trained) + 1 (level) = 5 | **+5** | rules |

Slinking (the second preset) has no screen: its lines are `rules`. Shared HP is the character's own; Pathbuilder showed 19 (the Summoner's HP, not an eidolon number).

### 3.2 `summoner-dragon-eidolon` (Summoner 1)

The same build as 3.1 (the earlier version of the test build; `specials` in a different order). Same numbers, same title, subtitle and key; tag `capture #509` (same build as the recorded screen).

### 3.3 `summoner-eidolon-level5` (Summoner 5): level 5, with the level 11 variant, capture #526

Specials add `Eidolon Unarmed Expertise` and `Shared Vigilance` (the character's Perception is expert); the export carries no boosts and no eidolon. The class schedule gives Perception expert from level 3 regardless.

#### Dragon eidolon, level 5, before attribute boosts

Type row: **Dragon Eidolon** (Pathfinder Impossible Magic, ORC); ranks: Fortitude expert, Reflex trained, Will expert, Perception expert, unarmed expert, unarmored trained (class schedule).

Preset **Brazen** (str-key): Str +4, Dex +2, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 5 (level) + 2 (eidolon item bonus (Brazen)) = 21 | **21** | capture #526 |
| Fortitude | 1 (Con) + 4 (expert) + 5 (level) = 10 | **10** | capture #526 |
| Reflex | 2 (Dex) + 2 (trained) + 5 (level) = 9 | **9** | capture #526 |
| Will | 0 (Wis) + 4 (expert) + 5 (level) = 9 | **9** | capture #526 |
| Perception | 0 (Wis) + 4 (expert) + 5 (level) = 9 | **9** | capture #526 |
| Strikes | 4 (Str) + 4 (expert) + 5 (level) = 13 | **+13** | capture #526 |

Preset **Slinking** (dex-key): Str +2, Dex +4, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 5 (level) + 1 (eidolon item bonus (Slinking)) = 22 | **22** | rules |
| Fortitude | 1 (Con) + 4 (expert) + 5 (level) = 10 | **10** | rules |
| Reflex | 4 (Dex) + 2 (trained) + 5 (level) = 11 | **11** | rules |
| Will | 0 (Wis) + 4 (expert) + 5 (level) = 9 | **9** | rules |
| Perception | 0 (Wis) + 4 (expert) + 5 (level) = 9 | **9** | rules |
| Finesse Strikes | 4 (Dex) + 4 (expert) + 5 (level) = 13 | **+13** | rules |
| Other Strikes | 2 (Str) + 4 (expert) + 5 (level) = 11 | **+11** | rules |

The screen with boosts chosen (Str/Dex/Con/Wis) shows AC 22, saves +11/+10/+10, Perception +10 at level 5: every Dex, Con and Wis number is 1 higher. Those are the expected gap for numbers labelled "base, before attribute boosts"; the no-boost screen matches exactly, so the golden is `capture #526`.

#### Dragon eidolon, level 11 (variant: `loadBuild("summoner-eidolon-level5")` with `level: 11`), before attribute boosts

Type row: **Dragon Eidolon** (Pathfinder Impossible Magic, ORC); ranks: Fortitude master, Reflex expert, Will expert, Perception expert, unarmed expert, unarmored expert (class schedule).

Preset **Brazen** (str-key): Str +4, Dex +2, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 4 (unarmored expert) + 11 (level) + 2 (eidolon item bonus (Brazen)) = 29 | **29** | deviates: Pathbuilder 30 |
| Fortitude | 1 (Con) + 6 (master) + 11 (level) = 18 | **18** | deviates: Pathbuilder 19 |
| Reflex | 2 (Dex) + 4 (expert) + 11 (level) = 17 | **17** | deviates: Pathbuilder 18 |
| Will | 0 (Wis) + 4 (expert) + 11 (level) = 15 | **15** | deviates: Pathbuilder 16 |
| Perception | 0 (Wis) + 4 (expert) + 11 (level) = 15 | **15** | deviates: Pathbuilder 16 |
| Strikes | 4 (Str) + 4 (expert) + 11 (level) = 19 | **+19** | capture #526 |

Preset **Slinking** (dex-key): Str +2, Dex +4, Con +1, Int +1, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 4 (unarmored expert) + 11 (level) + 1 (eidolon item bonus (Slinking)) = 30 | **30** | rules |
| Fortitude | 1 (Con) + 6 (master) + 11 (level) = 18 | **18** | rules |
| Reflex | 4 (Dex) + 4 (expert) + 11 (level) = 19 | **19** | rules |
| Will | 0 (Wis) + 4 (expert) + 11 (level) = 15 | **15** | rules |
| Perception | 0 (Wis) + 4 (expert) + 11 (level) = 15 | **15** | rules |
| Finesse Strikes | 4 (Dex) + 4 (expert) + 11 (level) = 19 | **+19** | rules |
| Other Strikes | 2 (Str) + 4 (expert) + 11 (level) = 17 | **+17** | rules |

The level 11 screen (level 5 boosts kept, level 10 boosts not chosen) shows AC 30, Fort +19, Ref +18, Will +16, Perception +16, attacks +19 (and damage 1d8+6 / 1d6+6 from weapon specialization). The rules' base numbers are AC 29, Fort +18, Ref +17, Will +15, Perception +15, attack +19: the AC, saves and Perception **deviate by exactly the level 5 boost** (`deviates: Pathbuilder AC 30, Fort +19, Ref +18, Will +16, Perception +16`); the attack agrees (Str stays +4 after its boost; `capture #526`).

### 3.4 `yggostrus` (Summoner 1, legacy Dragon)

Specials include `Breath Weapon` and `Evolution Feat`: legacy. Title `Eidolon`, subtitle `Dragon (legacy)`, key `pets:eidolon#1`. Legacy Dragon row (Secrets of Magic, OGL) with its own preset names: **Marauding Dragon** (Str-key: Str +4, Dex +2, Con +3, Int 0, Wis 0, Cha 0, AC item +2, cap +3) and **Cunning Dragon** (Dex-key: Str +1, Dex +4, Con +1, Int +2, Wis 0, Cha +1, AC item +1, cap +4). Summoner class, level 1.

#### Legacy Dragon eidolon, level 1

Type row: **Dragon Eidolon** (Pathfinder Secrets of Magic, OGL); ranks: Fortitude expert, Reflex trained, Will expert, Perception trained, unarmed trained, unarmored trained (class schedule).

Preset **Marauding Dragon** (str-key): Str +4, Dex +2, Con +3, Int +0, Wis +0, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 1 (level) + 2 (eidolon item bonus (Marauding Dragon)) = 17 | **17** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 1 (level) = 8 | **8** | rules |
| Reflex | 2 (Dex) + 2 (trained) + 1 (level) = 5 | **5** | rules |
| Will | 0 (Wis) + 4 (expert) + 1 (level) = 5 | **5** | rules |
| Perception | 0 (Wis) + 2 (trained) + 1 (level) = 3 | **3** | rules |
| Strikes | 4 (Str) + 2 (trained) + 1 (level) = 7 | **+7** | rules |

Preset **Cunning Dragon** (dex-key): Str +1, Dex +4, Con +1, Int +2, Wis +0, Cha +1.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 1 (level) + 1 (eidolon item bonus (Cunning Dragon)) = 18 | **18** | rules |
| Fortitude | 1 (Con) + 4 (expert) + 1 (level) = 6 | **6** | rules |
| Reflex | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **7** | rules |
| Will | 0 (Wis) + 4 (expert) + 1 (level) = 5 | **5** | rules |
| Perception | 0 (Wis) + 2 (trained) + 1 (level) = 3 | **3** | rules |
| Finesse Strikes | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **+7** | rules |
| Other Strikes | 1 (Str) + 2 (trained) + 1 (level) = 4 | **+4** | rules |

Cunning Dragon is a Dex-key preset: its two attack lines are Finesse Strikes (Dex) and Other Strikes (Str `+1`), see 3.8.

### 3.5 `anya` (Summoner 2, legacy Beast), rules

Not named in the inventory but computed by the same rule: `specials` has `Beast Eidolon` and `Evolution Feat`, so legacy Beast (Secrets of Magic), subtitle `Beast (legacy)`. Level 2: Perception still trained (expert at 3).

#### Legacy Beast eidolon, level 2

Type row: **Beast Eidolon** (Pathfinder Secrets of Magic, OGL); ranks: Fortitude expert, Reflex trained, Will expert, Perception trained, unarmed trained, unarmored trained (class schedule).

Preset **Brutal Beast** (str-key): Str +4, Dex +2, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 2 (level) + 2 (eidolon item bonus (Brutal Beast)) = 18 | **18** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 2 (level) = 9 | **9** | rules |
| Reflex | 2 (Dex) + 2 (trained) + 2 (level) = 6 | **6** | rules |
| Will | 1 (Wis) + 4 (expert) + 2 (level) = 7 | **7** | rules |
| Perception | 1 (Wis) + 2 (trained) + 2 (level) = 5 | **5** | rules |
| Strikes | 4 (Str) + 2 (trained) + 2 (level) = 8 | **+8** | rules |

Preset **Fleet Beast** (dex-key): Str +2, Dex +4, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 2 (level) + 1 (eidolon item bonus (Fleet Beast)) = 19 | **19** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 2 (level) = 9 | **9** | rules |
| Reflex | 4 (Dex) + 2 (trained) + 2 (level) = 8 | **8** | rules |
| Will | 1 (Wis) + 4 (expert) + 2 (level) = 7 | **7** | rules |
| Perception | 1 (Wis) + 2 (trained) + 2 (level) = 5 | **5** | rules |
| Finesse Strikes | 4 (Dex) + 2 (trained) + 2 (level) = 8 | **+8** | rules |
| Other Strikes | 2 (Str) + 2 (trained) + 2 (level) = 6 | **+6** | rules |

### 3.6 `summoner-dedication-eidolon` (Fighter 6, Summoner Dedication, Expert Combat Eidolon), rules

**This export is not a legal build** (#1049). Summoner Dedication needs Cha +2 and the character has +0; Expert Combat Eidolon is a level 12 feat, taken here at level 4. So the editor's import gives **no Eidolon card**: it leaves the Dedication out, shows `Beast Eidolon` in the Dedication's "Enter again" row, and lists Expert Combat Eidolon as having no place. The numbers below are what the eidolon rules give the export as sent (the card built from the export, without the editor's prerequisite checks), not what importing it into the editor shows.

`specials`: `Manifest Eidolon` (excluded), `Beast Eidolon`; `feats`: `Summoner Dedication`, `Expert Combat Eidolon`; no spellcasting entry. Fighter, not Summoner, so the **dedication** rules: Perception and saves copy the exported ranks (all expert: `perception 4, fortitude 4, reflex 4, will 4`), unarmed expert (Expert Combat Eidolon), unarmored trained (the character's own `unarmored` is trained, 2). Always remaster (no legacy signal). Level 6 so the key attribute is +4. Beast row (Impossible Magic, ORC): Con +3, Int -1, Wis +1, Cha 0. Title `Eidolon`, subtitle `Beast`.

#### Dedication Beast eidolon, level 6

Type row: **Beast Eidolon** (Pathfinder Impossible Magic, ORC); ranks: Fortitude expert, Reflex expert, Will expert, Perception expert, unarmed expert, unarmored trained (master's exported rank).

Preset **Brazen** (str-key): Str +4, Dex +2, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 6 (level) + 2 (eidolon item bonus (Brazen)) = 22 | **22** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 6 (level) = 13 | **13** | rules |
| Reflex | 2 (Dex) + 4 (expert) + 6 (level) = 12 | **12** | rules |
| Will | 1 (Wis) + 4 (expert) + 6 (level) = 11 | **11** | rules |
| Perception | 1 (Wis) + 4 (expert) + 6 (level) = 11 | **11** | rules |
| Strikes | 4 (Str) + 4 (expert) + 6 (level) = 14 | **+14** | rules |

Preset **Slinking** (dex-key): Str +2, Dex +4, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 6 (level) + 1 (eidolon item bonus (Slinking)) = 23 | **23** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 6 (level) = 13 | **13** | rules |
| Reflex | 4 (Dex) + 4 (expert) + 6 (level) = 14 | **14** | rules |
| Will | 1 (Wis) + 4 (expert) + 6 (level) = 11 | **11** | rules |
| Perception | 1 (Wis) + 4 (expert) + 6 (level) = 11 | **11** | rules |
| Finesse Strikes | 4 (Dex) + 4 (expert) + 6 (level) = 14 | **+14** | rules |
| Other Strikes | 2 (Str) + 4 (expert) + 6 (level) = 12 | **+12** | rules |

Level 4 variant (`loadBuild("summoner-dedication-eidolon")` with `level: 4`): below level 5 the Dedication's key attribute is +3: Brazen Str +3 / Dex +2, Slinking Dex +3 / Str +2; AC item and Dex cap unchanged. The exported ranks do not change with the variant, so they still copy.

#### Dedication Beast eidolon, level 4 (variant, +3 key)

Type row: **Beast Eidolon** (Pathfinder Impossible Magic, ORC); ranks: Fortitude expert, Reflex expert, Will expert, Perception expert, unarmed expert, unarmored trained (master's exported rank).

Preset **Brazen** (str-key (Dedication: key +3 below level 5)): Str +3, Dex +2, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 4 (level) + 2 (eidolon item bonus (Brazen)) = 20 | **20** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 4 (level) = 11 | **11** | rules |
| Reflex | 2 (Dex) + 4 (expert) + 4 (level) = 10 | **10** | rules |
| Will | 1 (Wis) + 4 (expert) + 4 (level) = 9 | **9** | rules |
| Perception | 1 (Wis) + 4 (expert) + 4 (level) = 9 | **9** | rules |
| Strikes | 3 (Str) + 4 (expert) + 4 (level) = 11 | **+11** | rules |

Preset **Slinking** (dex-key (Dedication: key +3 below level 5)): Str +2, Dex +3, Con +3, Int -1, Wis +1, Cha +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC | 10 (base) + 3 (Dex, capped at 4) + 2 (unarmored trained) + 4 (level) + 1 (eidolon item bonus (Slinking)) = 20 | **20** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 4 (level) = 11 | **11** | rules |
| Reflex | 3 (Dex) + 4 (expert) + 4 (level) = 11 | **11** | rules |
| Will | 1 (Wis) + 4 (expert) + 4 (level) = 9 | **9** | rules |
| Perception | 1 (Wis) + 4 (expert) + 4 (level) = 9 | **9** | rules |
| Finesse Strikes | 3 (Dex) + 4 (expert) + 4 (level) = 11 | **+11** | rules |
| Other Strikes | 2 (Str) + 4 (expert) + 4 (level) = 10 | **+10** | rules |

### 3.7 Gear lines (synthetic), rules

Gear applies where the export shows it: worn-armor potency to AC, resilient to saves, handwraps potency to Strikes, the character's Perception item bonus. No committed eidolon export carries any (Anya's Explorer's Clothing has potency 0), so this is a synthetic Summoner 5 with Dragon, armor potency +1, resilient +1, handwraps potency +1, Perception item bonus +1 (level 5 schedule as in 3.3):

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| AC (Brazen) | 10 (base) + 2 (Dex, capped at 3) + 2 (unarmored trained) + 5 (level) + 2 (eidolon item bonus (Brazen)) + 1 (armor potency rune) = 22 | **22** | rules |
| Fortitude | 1 (Con) + 4 (expert) + 5 (level) + 1 (resilient rune) = 11 | **11** | rules |
| Perception | 0 (Wis) + 4 (expert) + 5 (level) + 1 (item bonus) = 10 | **10** | rules |
| Strikes | 4 (Str) + 4 (expert) + 5 (level) + 1 (handwraps potency) = 14 | **+14** | rules |

### 3.8 Dex-key preset attack lines

Every Slinking (and every legacy Dex-key) preset prints two attack lines. The level 1 Dragon Slinking (Dex +4, Str +2) with the Summoner's trained unarmed:

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| Finesse Strikes | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **+7** | rules |
| Other Strikes | 2 (Str) + 2 (trained) + 1 (level) = 5 | **+5** | rules |
| AC | 10 (base) + 4 (Dex, capped at 4) + 2 (unarmored trained) + 1 (level) + 1 (eidolon item bonus (Slinking)) = 18 | **18** | rules |
| Reflex | 4 (Dex) + 2 (trained) + 1 (level) = 7 | **7** | rules |

The Str-key preset (Brazen) has the single line "Strikes" (see 3.1).

### 3.9 Elemental and Swarm eidolons (synthetic), rules

`Elemental Eidolon` and `Swarm Eidolon` have paired presets that differ in more than Str and Dex (Elemental: Adaptable and Primordial; Swarm: Brazen Swarm and Slinking Swarm), which the sheet shape cannot show. They get a **card with no numbers** (title `Eidolon`, subtitle the type, abilities and note) and one `eidolon_type_unsupported` warning; no AC, saves, Perception or attack lines. A special shaped `<X> Eidolon` that names no table type (for example `Frobnicator Eidolon`) yields no card and one `eidolon_unrecognized` warning.

## 4. Construct companions

### Rules applied

- Base row (Prototype Construct, Guns & Gears, ORC): Str +3, Dex +3, Con +2, Int -4, Wis +1, Cha 0; Construct HP 10; Speed 25; Fist d8 bludgeoning, Spike d6 agile finesse; **HP = 10 + (6 + Con) x level**; all trained (unarmed, unarmored, saves, Perception, Acrobatics, Athletics); no master item bonuses; `skills: []` on the sheet (the skill figures below are recorded from the screens for reference only).
- **Advanced**: Str, Dex, Con, Wis +1; 2 dice; Perception and saves expert; Intimidation, Stealth, Survival trained. **Incredible**: those four +2; +2 extra damage; magical; Acrobatics and Athletics expert. **Paragon**: those four +1; 3 dice, extra damage 4; unarmed and unarmored expert; Acrobatics, Athletics, saves, Perception master. Size "Small or Medium", "Small, Medium or Large" once Advanced, "Large" with Increased Size. The Advanced, Incredible and Paragon feats of all three routes (Inventor, Reanimator, Surgeon) apply; each route applies only its own.
- Modifications (`inventorMods`): applied: Accelerated Mobility (Speed 40), Amphibious Construction (swim 25), Increased Size (Large), Sensory Array (senses), Projectile Launcher (extra Strike), Durable Construction (max HP + level), Climbing Limbs (climb = half land Speed, rounded down to a multiple of 5), Flight Chassis (fly 25), Miracle Gears (Int +2). Text only, no warning: Antimagic Construction, Resistant Coating, Turret and Wall Configuration, Advanced Weaponry, Runic Keystone and the skill effects of the Gears (note "Situational modifications are listed as text and not included in the numbers"). Unknown names: text plus `construct_mod_unknown`. **Offensive Boost** (a bare special such as `Jolt (Electricity)`) adds "plus 1d6 <type>" to every Inventor construct Strike. `repairOnly`: true for every construct.

### 4.1 `inventor-construct-test` (Inventor 1) and `cy-an-copperbottom` (Inventor 1), capture #509

Detection: the `Construct Innovation` special. Title `Construct companion`, subtitle `Inventor`, key `pets:construct-companion#1`. `inventorMods` is empty (no initial modification chosen); the screen read "Initial Modification: Not Selected". `cy-an-copperbottom` has the same special, so it also yields a construct card, with the same numbers (the construct uses its own fixed row, not the character's attributes). Pathbuilder named it "Prototype Construct" (not exported).

#### Prototype construct, level 1

Ability modifiers: Str 3 = +3; Dex 3 = +3; Con 2 = +2; Int -4 = -4; Wis 1 = +1; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 6 (6 x level 1) + 2 (Con +2 x level 1) = 18 | **18** | capture #509 |
| AC | 10 (base) + 3 (Dex) + 2 (unarmored trained) + 1 (level) = 16 | **16** | capture #509 |
| Fortitude | 2 (Con) + 2 (trained) + 1 (level) = 5 | **5** | capture #509 |
| Reflex | 3 (Dex) + 2 (trained) + 1 (level) = 6 | **6** | capture #509 |
| Will | 1 (Wis) + 2 (trained) + 1 (level) = 4 | **4** | capture #509 |
| Perception | 1 (Wis) + 2 (trained) + 1 (level) = 4 | **4** | capture #509 |
| Strike: Fist | 3 (Str) + 2 (trained) + 1 (level) = 6 | **+6** | capture #509 |
| Strike: Fist damage | 1d8 + Str 3 | **1d8+3 bludgeoning** | capture #509 |
| Strike: Spike (agile, finesse) | 3 (Str) + 2 (trained) + 1 (level) = 6 | **+6** | capture #509 |
| Strike: Spike damage | 1d6 + Str 3 | **1d6+3 piercing or slashing** | capture #509 |
| Speed, size | row {"land":25} | **land 25; Small or Medium** | rules |

### 4.2 `inventor-advanced-construct` (Inventor 5), capture #526

`feats` has Advanced Construct Companion (class feat 4); `inventorMods: [{ref: "Initial Modification", selection: "Projectile Launcher", level: 1}]`. Subtitle `Inventor`.

#### Advanced construct with Projectile Launcher, level 5

Ability modifiers: Str 3 +1 Advanced = +4; Dex 3 +1 Advanced = +4; Con 2 +1 Advanced = +3; Int -4 = -4; Wis 1 +1 Advanced = +2; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 30 (6 x level 5) + 15 (Con +3 x level 5) = 55 | **55** | capture #526 |
| AC | 10 (base) + 4 (Dex) + 2 (unarmored trained) + 5 (level) = 21 | **21** | capture #526 |
| Fortitude | 3 (Con) + 4 (expert) + 5 (level) = 12 | **12** | capture #526 |
| Reflex | 4 (Dex) + 4 (expert) + 5 (level) = 13 | **13** | capture #526 |
| Will | 2 (Wis) + 4 (expert) + 5 (level) = 11 | **11** | capture #526 |
| Perception | 2 (Wis) + 4 (expert) + 5 (level) = 11 | **11** | capture #526 |
| Strike: Fist | 4 (Str) + 2 (trained) + 5 (level) = 11 | **+11** | capture #526 |
| Strike: Fist damage | 2d8 + Str 4 | **2d8+4 bludgeoning** | capture #526 |
| Strike: Spike (agile, finesse) | 4 (Str) + 2 (trained) + 5 (level) = 11 | **+11** | capture #526 |
| Strike: Spike damage | 2d6 + Str 4 | **2d6+4 piercing or slashing** | capture #526 |
| Strike: Projectile Launcher (propulsive, ranged) | 4 (Dex) + 2 (trained) + 5 (level) = 11 | **+11** | capture #526 |
| Strike: Projectile Launcher damage | 2d4 + half Str (2) | **2d4+2 bludgeoning** | capture #526 |
| Speed, size | row {"land":25} | **land 25; Small, Medium or Large** | rules |

Skills (reference; `skills: []` on the sheet): Acrobatics 4 (Dex) + 2 (trained) + 5 (level) = 11 [capture #526]; Athletics 4 (Str) + 2 (trained) + 5 (level) = 11 [capture #526]; Intimidation 0 (Cha) + 2 (trained) + 5 (level) = 7 [capture #526]; Stealth 4 (Dex) + 2 (trained) + 5 (level) = 11 [capture #526]; Survival 2 (Wis) + 2 (trained) + 5 (level) = 9 [capture #526]. The screen lists the skills marked capture.

Projectile Launcher: an unarmed ranged Strike with the propulsive trait: attack uses Dex; the d4 follows the construct's dice increase (`1d4` to `2d4`); damage adds half Str (`4 / 2 = 2`).

#### Prototype construct, level 5 (variant: the export without the Advanced Construct Companion feat and `inventorMods`)

Ability modifiers: Str 3 = +3; Dex 3 = +3; Con 2 = +2; Int -4 = -4; Wis 1 = +1; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 30 (6 x level 5) + 10 (Con +2 x level 5) = 50 | **50** | capture #526 |
| AC | 10 (base) + 3 (Dex) + 2 (unarmored trained) + 5 (level) = 20 | **20** | capture #526 |
| Fortitude | 2 (Con) + 2 (trained) + 5 (level) = 9 | **9** | capture #526 |
| Reflex | 3 (Dex) + 2 (trained) + 5 (level) = 10 | **10** | capture #526 |
| Will | 1 (Wis) + 2 (trained) + 5 (level) = 8 | **8** | capture #526 |
| Perception | 1 (Wis) + 2 (trained) + 5 (level) = 8 | **8** | capture #526 |
| Strike: Fist | 3 (Str) + 2 (trained) + 5 (level) = 10 | **+10** | capture #526 |
| Strike: Fist damage | 1d8 + Str 3 | **1d8+3 bludgeoning** | capture #526 |
| Strike: Spike (agile, finesse) | 3 (Str) + 2 (trained) + 5 (level) = 10 | **+10** | capture #526 |
| Strike: Spike damage | 1d6 + Str 3 | **1d6+3 piercing or slashing** | capture #526 |
| Speed, size | row {"land":25} | **land 25; Small or Medium** | rules |

Skills (reference; `skills: []` on the sheet): Acrobatics 3 (Dex) + 2 (trained) + 5 (level) = 10 [capture #526]; Athletics 3 (Str) + 2 (trained) + 5 (level) = 10 [capture #526]; Intimidation 0 (Cha) + 0 (untrained) = 0 [rules]; Stealth 3 (Dex) + 0 (untrained) = 3 [rules]; Survival 1 (Wis) + 0 (untrained) = 1 [rules]. The screen lists the skills marked capture.

### 4.3 `inventor-construct-modifications` (Inventor 15), rules

`inventorMods`: `Initial Modification: Wonder Gears` (level 1), `Breakthrough Modification: Durable Construction` (level 7), `Revolutionary Modification: Resistant Coating` (level 15); `feats`: Advanced Construct Companion (4), Incredible Construct Companion (8); special `Jolt (Electricity)` is an **Offensive Boost**. Wonder Gears changes only skills (text, not applied); Resistant Coating has no resistance field (text, not applied): both are in the known-unapplied list, so the card note reads "Situational modifications are listed as text and not included in the numbers" and **no** `construct_mod_unknown` warning fires. Durable Construction is applied: max HP + level, its own breakdown line.

#### Incredible construct with Durable Construction, Wonder Gears, Resistant Coating, Offensive Boost, level 15

Ability modifiers: Str 3 +1 Advanced +2 Incredible = +6; Dex 3 +1 Advanced +2 Incredible = +6; Con 2 +1 Advanced +2 Incredible = +5; Int -4 = -4; Wis 1 +1 Advanced +2 Incredible = +4; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 90 (6 x level 15) + 75 (Con +5 x level 15) + 15 (Durable Construction (level)) = 190 | **190** | rules |
| AC | 10 (base) + 6 (Dex) + 2 (unarmored trained) + 15 (level) = 33 | **33** | rules |
| Fortitude | 5 (Con) + 4 (expert) + 15 (level) = 24 | **24** | rules |
| Reflex | 6 (Dex) + 4 (expert) + 15 (level) = 25 | **25** | rules |
| Will | 4 (Wis) + 4 (expert) + 15 (level) = 23 | **23** | rules |
| Perception | 4 (Wis) + 4 (expert) + 15 (level) = 23 | **23** | rules |
| Strike: Fist | 6 (Str) + 2 (trained) + 15 (level) = 23 | **+23** | rules |
| Strike: Fist damage | 2d8 + Str 6 + 2 (incredible) | **2d8+8 bludgeoning plus 1d6 electricity** | rules |
| Strike: Spike (agile, finesse) | 6 (Str) + 2 (trained) + 15 (level) = 23 | **+23** | rules |
| Strike: Spike damage | 2d6 + Str 6 + 2 (incredible) | **2d6+8 piercing or slashing plus 1d6 electricity** | rules |
| Speed, size | row {"land":25} | **land 25; Small, Medium or Large** | rules |

Both Strikes are magical (Incredible). Skills (reference): Acrobatics and Athletics are expert from Incredible.

### 4.4 `clockwork-reanimator-construct` (Fighter 8), rules

`feats`: Clockwork Reanimator Dedication, Advanced Reanimated Companion; `inventorMods` is empty (Pathbuilder offers no modifications). Title `Construct companion`, subtitle `Clockwork Reanimator`, key `pets:construct-companion#1` (the only construct). It is advanced (all three routes use the standard construct rules; the archetype constructs get no modifications and are not undead).

#### Advanced reanimated construct, level 8

Ability modifiers: Str 3 +1 Advanced = +4; Dex 3 +1 Advanced = +4; Con 2 +1 Advanced = +3; Int -4 = -4; Wis 1 +1 Advanced = +2; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 48 (6 x level 8) + 24 (Con +3 x level 8) = 82 | **82** | rules |
| AC | 10 (base) + 4 (Dex) + 2 (unarmored trained) + 8 (level) = 24 | **24** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 8 (level) = 15 | **15** | rules |
| Reflex | 4 (Dex) + 4 (expert) + 8 (level) = 16 | **16** | rules |
| Will | 2 (Wis) + 4 (expert) + 8 (level) = 14 | **14** | rules |
| Perception | 2 (Wis) + 4 (expert) + 8 (level) = 14 | **14** | rules |
| Strike: Fist | 4 (Str) + 2 (trained) + 8 (level) = 14 | **+14** | rules |
| Strike: Fist damage | 2d8 + Str 4 | **2d8+4 bludgeoning** | rules |
| Strike: Spike (agile, finesse) | 4 (Str) + 2 (trained) + 8 (level) = 14 | **+14** | rules |
| Strike: Spike damage | 2d6 + Str 4 | **2d6+4 piercing or slashing** | rules |
| Speed, size | row {"land":25} | **land 25; Small, Medium or Large** | rules |

### 4.5 `lightning-surgeon-construct` (Fighter 8), rules

`feats`: Lightning Surgeon Dedication (the remaster name of Lepidstadt Surgeon), `Rise, My Creature!`, `Let My Creature Live!`. The dedication alone gives no card; `Rise, My Creature!` creates it and `Let My Creature Live!` advances it. Subtitle `Lightning Surgeon`. Numbers identical to 4.4 (same standard rules); the Surgeon text (Medicine to Repair, electricity Athletics bonus) is card text only.

#### Advanced surgeon construct, level 8

Ability modifiers: Str 3 +1 Advanced = +4; Dex 3 +1 Advanced = +4; Con 2 +1 Advanced = +3; Int -4 = -4; Wis 1 +1 Advanced = +2; Cha 0 = +0.

| Stat | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| HP | 10 (Construct HP) + 48 (6 x level 8) + 24 (Con +3 x level 8) = 82 | **82** | rules |
| AC | 10 (base) + 4 (Dex) + 2 (unarmored trained) + 8 (level) = 24 | **24** | rules |
| Fortitude | 3 (Con) + 4 (expert) + 8 (level) = 15 | **15** | rules |
| Reflex | 4 (Dex) + 4 (expert) + 8 (level) = 16 | **16** | rules |
| Will | 2 (Wis) + 4 (expert) + 8 (level) = 14 | **14** | rules |
| Perception | 2 (Wis) + 4 (expert) + 8 (level) = 14 | **14** | rules |
| Strike: Fist | 4 (Str) + 2 (trained) + 8 (level) = 14 | **+14** | rules |
| Strike: Fist damage | 2d8 + Str 4 | **2d8+4 bludgeoning** | rules |
| Strike: Spike (agile, finesse) | 4 (Str) + 2 (trained) + 8 (level) = 14 | **+14** | rules |
| Strike: Spike damage | 2d6 + Str 4 | **2d6+4 piercing or slashing** | rules |
| Speed, size | row {"land":25} | **land 25; Small, Medium or Large** | rules |

### 4.6 Other modifications and Paragon (synthetic), rules

| Modification (Advanced construct, level 5) | Rule | Value | Tag |
| --- | --- | --- | --- |
| Accelerated Mobility | Speed 40 | **land 40** | rules |
| Amphibious Construction | swim 25 | **swim 25** | rules |
| Increased Size | size Large | **Large** | rules |
| Climbing Limbs | climb = half land (25 / 2 = 12, to a multiple of 5) | **climb 10** | rules |
| Flight Chassis | fly 25 | **fly 25** | rules |
| Miracle Gears | Int +2 (the Gears' skill effects stay text) | **Int -2** | rules |
| Durable Construction | HP = 10 (Construct HP) + 30 (6 x level 5) + 15 (Con +3 x level 5) = 55 + level 5 | **HP 60** | rules |

Paragon (variant, level 14): Str/Dex/Con/Wis = Prototype +1 (Advanced) +2 (Incredible) +1 (Paragon); HP `10 (Construct HP) + 84 (6 x level 14) + 84 (Con +6 x level 14) = 178`; AC `10 (base) + 7 (Dex) + 4 (unarmored expert) + 14 (level) = 35` (unarmored expert); Fortitude `6 (Con) + 6 (master) + 14 (level) = 26`; Strike `7 (Str) + 4 (expert) + 14 (level) = 25`, damage `3d8 + Str 7 + 4 (paragon)`: all `rules`. Both Paragon-route feat names (Inventor "Paragon Companion", Reanimator "Paragon Reanimated Companion", Surgeon "A Miracle of Science!") give the same numbers.

### 4.7 Two construct routes on one character (synthetic)

A Fighter with Clockwork Reanimator Dedication and Lightning Surgeon (`Rise, My Creature!`) gives two cards ordered Inventor, Reanimator, Surgeon: `pets:construct-companion#1` (subtitle `Clockwork Reanimator`) and `pets:construct-companion#2` (`Lightning Surgeon`). Each applies only its own route's advancement feats (`Advanced Reanimated Companion` advances card #1 only); `inventorMods` and Offensive Boost go to the Inventor card only. No warning.

## 5. Followers, swarms and hordes (no numbers)

Minimal cards: title and subtitle, rules text, **no stat numbers, no HP tracker, no warning**, note "no numbers in v1" (full follower stat blocks need the follower type, which the export does not carry).

| Export or case | Detected from | Cards (key order: followers, swarm, horde) | Tag |
| --- | --- | --- | --- |
| `captain-followers` (Fighter 10) | `Captain Dedication` feat; one `Additional Follower` | **2 follower cards**: title `Follower` (key `pets:follower#1`) and title `Follower 2` (key `pets:follower-2#1`), subtitle none. Count = 1 + one `Additional Follower` = 2 (maximum 4). Every card shows the same follower-feat text: Additional Follower, Experienced Follower, Veteran Follower, plus the special `Direct Follower`. Pathbuilder showed two followers on its own Pets screen (HP 108, AC 29 for the Shieldbearer, ...) that the export does not carry; none of those numbers is shown. | rules (count) |
| `swarmkeeper-swarm` (Fighter 8) | `Swarmkeeper Dedication` | **1 swarm card**: title `Swarm`, key `pets:swarm#1`; text: it uses your defenses, damage to it goes to you, resistance and weakness equal to your level (8 here: resistance to physical damage 8, weakness to area and splash 8), plus the archetype abilities (`Pyre Ant Sting`, `Mobile Swarm`, `Swarm Forth`, `Bite and Sting`) as text. | rules |
| `necrologist-horde` (Wizard 12) | `Necrologist Dedication` | **1 horde card**: title `Undead horde`, key `pets:undead-horde#1`; text: it uses your AC, saves and defenses; resistance 12 to physical damage and weakness 12 to area and splash; Huge, Speed 20, mindless and undead; plus `Shambling March`, `Preserve the Horde`, `Raise the Horde`, `Mobbing Assault` as text. | rules |

Resistance and weakness equal the master's level: `swarmkeeper-swarm` 8, `necrologist-horde` 12 (Swarmkeeper and Necrologist text, pinned Foundry pack).

### Synthetic Captain plus Necrologist

Followers = 1 + each `Additional Follower` in `feats`, at most 4; with Necrologist the horde takes one slot (the Necrologist text: "you can count your horde as one" follower), and there is **never fewer than one follower card**. Follower cards are numbered `Follower`, `Follower 2`, ...; the horde card follows the follower cards, then familiars.

| Case | Arithmetic | Value | Tag |
| --- | --- | --- | --- |
| Captain + 0 Additional Followers | 1 + 0 = 1 | **1 follower card** | rules |
| Captain + 1 Additional Follower | 1 + 1 = 2 | **2 follower cards** | rules |
| Captain + 3 Additional Followers | 1 + 3 = 4 | **4 follower cards** | rules |
| Captain + 0 Additional Followers + Necrologist | 1 + 0 = 1; horde takes a slot: max(1, 1 - 1) = 1 | **1 follower card + 1 horde card** | rules |
| Captain + 1 Additional Follower + Necrologist | 1 + 1 = 2; horde takes a slot: max(1, 2 - 1) = 1 | **1 follower card + 1 horde card** | rules |
| Captain + 3 Additional Followers + Necrologist | 1 + 3 = 4; horde takes a slot: max(1, 4 - 1) = 3 | **3 follower cards + 1 horde card** | rules |
| Captain + 5 Additional Followers | 1 + 5 = 6, capped at 4 | **4 follower cards** | rules |

Case 5 (captain with five `Additional Follower`) exceeds the cap of four.

## 6. Card inventory: every committed export

The cards each export must produce (title, subtitle, key), in display order (eidolon, construct, animal companions, followers, swarm, horde, familiars). Exports not listed produce no pet card and no pet warning. Used by the detection tests (ticket "function: detection ...").

| Export | Cards |
| --- | --- |
| `animal-companions-incredible` | animalCompanion: title `Nimble Horse`, subtitle `Mature Horse, Incredible (Nimble)`, key `pets:nimble-horse#1`<br>animalCompanion: title `Savage Beetle`, subtitle `Mature Beetle, Incredible (Savage)`, key `pets:savage-beetle#1`<br>animalCompanion: title `Indomitable Bear`, subtitle `Mature Bear, Incredible (Indomitable)`, key `pets:indomitable-bear#1`<br>animalCompanion: title `Genie-Touched Wolf`, subtitle `Mature Wolf, Incredible (Genie-Touched (Djinni))`, key `pets:genie-touched-wolf#1` |
| `animal-companions-mature` | animalCompanion: title `Dusty`, subtitle `Mature Horse`, key `pets:dusty#1`<br>animalCompanion: title `Mature Beetle`, subtitle `Mature Beetle`, key `pets:mature-beetle#1`<br>animalCompanion: title `Mature Bear`, subtitle `Mature Bear`, key `pets:mature-bear#1`<br>animalCompanion: title `Mature Wolf`, subtitle `Mature Wolf`, key `pets:mature-wolf#1` |
| `anya` | eidolon: title `Eidolon`, subtitle `Beast (legacy)`, key `pets:eidolon#1` |
| `captain-followers` | follower: title `Follower`, subtitle none, key `pets:follower#1`<br>follower: title `Follower 2`, subtitle none, key `pets:follower-2#1` |
| `clockwork-reanimator-construct` | construct: title `Construct companion`, subtitle `Clockwork Reanimator`, key `pets:construct-companion#1` |
| `cy-an-copperbottom` | construct: title `Construct companion`, subtitle `Inventor`, key `pets:construct-companion#1` |
| `inventor-advanced-construct` | construct: title `Construct companion`, subtitle `Inventor`, key `pets:construct-companion#1` |
| `inventor-construct-modifications` | construct: title `Construct companion`, subtitle `Inventor`, key `pets:construct-companion#1` |
| `inventor-construct-test` | construct: title `Construct companion`, subtitle `Inventor`, key `pets:construct-companion#1` |
| `lightning-surgeon-construct` | construct: title `Construct companion`, subtitle `Lightning Surgeon`, key `pets:construct-companion#1` |
| `many-pets-oracle` | animalCompanion: title `Giant Widow (Nyame)`, subtitle `Young Scorpion`, key `pets:giant-widow-nyame#1`<br>animalCompanion: title `Orb Weaver (Asase)`, subtitle `Young Beetle`, key `pets:orb-weaver-asase#1`<br>animalCompanion: title `Obaara`, subtitle `Young Riding Tarantula`, key `pets:obaara#1`<br>familiar: title `Familiar (Spider Mask (Adaze))`, subtitle `Familiar`, key `pets:familiar-spider-mask-adaze#1` |
| `necrologist-horde` | horde: title `Undead horde`, subtitle none, key `pets:undead-horde#1` |
| `pet-feat-familiar` | familiar: title `Familiar`, subtitle `Pet`, key `pets:familiar#1` |
| `summoner-dedication-eidolon` | eidolon: title `Eidolon`, subtitle `Beast`, key `pets:eidolon#1` |
| `summoner-dragon-eidolon` | eidolon: title `Eidolon`, subtitle `Dragon`, key `pets:eidolon#1` |
| `summoner-eidolon-format-test` | eidolon: title `Eidolon`, subtitle `Dragon`, key `pets:eidolon#1` |
| `summoner-eidolon-level5` | eidolon: title `Eidolon`, subtitle `Dragon`, key `pets:eidolon#1` |
| `swarmkeeper-swarm` | swarm: title `Swarm`, subtitle none, key `pets:swarm#1` |
| `taraan-skyseeker` | familiar: title `Elemental Wisp (Earth) (Erudite (Eru))`, subtitle `Elemental Wisp (Earth)`, key `pets:elemental-wisp-earth-erudite-eru#1` |
| `witch-familiar-perception` | familiar: title `Familiar`, subtitle `Familiar`, key `pets:familiar#1` |
| `witch-familiar-skilled-resistance` | familiar: title `Familiar`, subtitle `Familiar`, key `pets:familiar#1` |
| `yggostrus` | eidolon: title `Eidolon`, subtitle `Dragon (legacy)`, key `pets:eidolon#1` |

No pet cards (and no pet warning) from: `dwarf-fighter-barbarian-resiliency`, `dwarf-fighter-toughness`, `lithrei-woeborn`, `solanum-calabash`.

Note: the familiar rows above give the Pet-feat subtitle `Pet` only for `pet-feat-familiar` (the `Pet` feat and no feat or special containing "Familiar"; `taraan-skyseeker` has `Familiar` among its specials and feats, so its pet is a real familiar). Companion subtitles for incredible companions are shown as the two structured components; see Gap G1.

## 7. Warning codes: triggers and goldens

Nine codes (`SPEC.md`, "Warnings"). Each needs a test; none fires on a clean committed export (every export in section 6 and the Druid, Oracle, Summoner, Inventor and Captain exports is clean). Triggers with the entry that exercises them:

| Code | Trigger | Exercised by |
| --- | --- | --- |
| `eidolon_unrecognized` | a special shaped `<X> Eidolon` that names no table type | 3.9 (`Frobnicator Eidolon`, synthetic) |
| `pet_animal_unknown` | `animal` not in the base table (Cu Sith, Giant Dragonfly, Unicorn, anything else) | 1.4 minimal cards (synthetic) |
| `pet_advancement_unsupported` | unrecognised specialization string, or `incredible: true` with blank or unrecognised `incredibleType` (Unseen, blank) | 1.4 minimal cards (synthetic) |
| `eidolon_type_unsupported` | Elemental or Swarm eidolon | 3.9 (synthetic) |
| `pet_type_unexpected` | `pets[]` entry whose `type` is not `Animal Companion` (the array fixes the kind) | synthetic: `type: "Familiar"` in `pets[]` |
| `pet_unparsed` | a pet entry that cannot be parsed (not an object, missing required fields): skipped | synthetic: `pets: [null]` |
| `barding_unknown` | `armor` not in the barding aliases: `ac: null` | 1.4 minimal cards (synthetic) |
| `construct_mod_unknown` | `inventorMods` name in neither the applied nor the known-unapplied list: shown as text | synthetic: selection `Frobnicator` |
| `pet_feat_unassigned` | a fixed-effect feat with several candidate companions and no identifiable single fit | 1.4 feats (synthetic: Chiardmar Steed with no horse) |

## 8. Gaps and notes for the implementing tickets

- **G1. Subtitle for incredible companions.** `SPEC.md` gives the subtitle as `<Maturity> <animal>` "from `animal`, `mature`, `incredible`"; #513 adds "plus `Incredible (<incredibleType>)`". The exact string (word for an incredible maturity, separator) is not pinned. With no nickname the whole `name` is the title (`Nimble Horse`), so the card can say the same thing twice (noted on #525). The golden pins title and key only for these cards; the subtitle test should be written against the final rule.
- **G2. Celestial and Fiendish Mount.** Named in the spec as an applied feat; the pinned Foundry remaster pack has no feat of that name (`Auspicious Mount` and the Faithful Steed specialization exist; the legacy champion 20 text is only in the survey and AoN). HP +40 is quoted; the fly Speed value and the darkvision/weakness details are not in a pinned source, so no Speed golden is given.
- **G3. No `noGrowth` row.** Jimothy is excluded from the committed tables, so the `noGrowth` size rule has no table-backed golden. Goblin Dog (`optionalGrowth`) is covered.
- **G4. Rank-reading of the "from its type" rule** is the species-only reading (#531 decision 4); the one number it changes is Bully on an Indomitable or Savage companion (Athletics +26, not +28).
- **G5. Pathbuilder deviations resting on code, not screens.** The Alchemist and Pet-feat familiar-attribute deviations come from reading Pathbuilder's client bundle (#534), not from a capture; they are tagged "(code)" and carry the value the code implies.
- **G6. Eidolon gear fields.** No committed export carries eidolon gear; the gear golden (3.7) is synthetic and the mapping of export fields (worn-armor `pot`/`res`, handwraps in `weapons`, a Perception item bonus in `mods`) is decided by the eidolon ticket.
- **G7. Eidolon skills and damage.** Not shown in v1 (the eidolon card has attack bonuses only); the screens show skills (the summoner's rank plus the eidolon's attribute) and weapon-specialization damage (+2 from level 7), which no golden pins.
- **G8. Animal Trainer** ambiguity: "instead of one of the three skill increases for mature" does not say which; decision 8 on #531 reads it as the species skill. The Animal Trainer rows are `rules` and depend on that reading.
- **G9. Familiar ability tags** (Familiar, Master, untagged) come from a committed ability-name list owned by the familiar ticket; only the four Oracle tags are recorded here (capture #510).
- **G11. Racer swim and fly forms.** #525 reports that Pathbuilder changes no Speed for `Racer (Swimming)` and `Racer (Flying)`, but the screen was a Beetle, which has neither Speed, so the Crocodile and Bird rows carry the reported Pathbuilder behaviour, not a screen of those animals.
- **G10. Level 11 and level 4 variants and the level 12 Druid variant** are test-code variants, not exports: each names its override above.

