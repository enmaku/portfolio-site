# What the PF2e rules say about every pet-shaped thing

Research for issue #528 (parent map #508, CritCrafter Pets tab). Throwaway branch `research/pet-rules-survey`; not for merge.

## Evidence and method

Rules text was read on Archives of Nethys (AoN) through its public search index on 2026-12-01, as an oracle only; no AoN data is committed. Claims about rules carry an AoN link (`R:n` means `https://2e.aonprd.com/Rules.aspx?ID=n`, `F:n` means `Feats.aspx?ID=n`, and so on for the other pages).

- Unmarked rules statements are **[Rule]**: published text, read.
- **[Code]** Pathbuilder's shipped client bundle, read and not executed.
- **[Capture]** numbers recorded on a ticket from Pathbuilder's screens.
- **[Inferred]** deduced, not shown directly. **[Judgment]** my reading or recommendation.

Licence tags (ORC or OGL) come from the `publication` field of Foundry `pf2e` documents for the same book **[Inferred]**; they were not checked against each book's licence page. OGL: Core Rulebook (CRB), Advanced Player's Guide (APG), Secrets of Magic (SoM), Book of the Dead, Grand Bazaar, Dark Archive, Rage of Elements (RoE), World Guide, Legends, Treasure Vault (first printing), the pre-Remaster adventure paths, and the first printing of Guns & Gears (G&G). ORC: Player Core (PC1), Player Core 2 (PC2), GM Core, G&G Remastered, Howl of the Wild (HotW), War of Immortals, Divine Mysteries, Tian Xia Character Guide, Battlecry!, Impossible Magic (IM, which holds the remastered Summoner and the Necromancer), Draconic Codex, Hellfire Dispatches, Feybound, High Seas, Rival Academies, Shining Kingdoms, Cheliax, and the remastered Dark Archive and Treasure Vault.

Pathbuilder values the export carries are trusted as sent. Everything CritCrafter derives follows the rules (map #508 Notes). Barding's check penalty, Speed penalty and Strength requirement stay unapplied by owner decision; this report does not reopen that.

## Headline findings

1. **The core formulas are right.** Companion advancement (#520) and the familiar and construct base formulas (#521) match the text. Every advanced companion number captured on #525, including the Indomitable Bear and Genie-Touched Wolf, equals the rules, apart from the deviations that ticket already recorded and the barding exception.
2. **#522 is wrong for constructs.** A construct companion cannot be healed by effects that heal living creatures; only Repair and the like restore it (R:1609). Several construct familiars say the same in as many words. Character rests should not heal them.
3. **#521 takes eidolon save and Perception ranks from the character.** For the Summoner class the rules give the eidolon its own fixed schedule (R:3683). The two differ whenever a feat raises the character's rank alone. Sharing the character's ranks is the Summoner Dedication rule.
4. **Detection and numbers miss whole routes**: construct companions from Clockwork Reanimator and Lepidstadt Surgeon; familiars that use Int or Con instead of a spellcasting attribute; the Summoner Dedication's reduced eidolon attribute; companion feats that change numbers without any export flag; mindless undead companions, which cannot gain most skills.
5. **A Pet general feat pet probably arrives as a familiar** in `familiars[]` **[Code]** but follows the plain pet rule (3 + level, no spellcasting attribute).
6. **Kinds the map has not considered**: followers (Captain), swarms (Swarmkeeper) and undead hordes (Necrologist), plus a set of things that should be ruled out (thralls, summons, bonded animals, hirelings, squadmates, the inventor's light mortar).

## 1. Per-kind table

| Kind | Books (licence) | Exported by Pathbuilder | How numbers derive | How it advances |
| --- | --- | --- | --- | --- |
| Animal companion (all classes and archetypes that grant one) | CRB, APG, SoM (OGL); PC1, PC2, HotW and later (ORC). AoN lists 123 entries, 104 distinct names | Yes, `pets[]` | Level = yours. HP = type HP + (6 + Con) x level. Trained in unarmed, unarmored, barding, saves, Perception, Acrobatics, Athletics, one type skill. Item bonuses only to Speed and AC (AC max +3) (R:2114) | Young, Mature, Nimble or Savage (or Indomitable, Genie-Touched, Unseen), then up to three specializations |
| Undead companion | Book of the Dead, AP #181 (OGL), some later | Yes, as an animal companion **[Inferred]** | As animal companion; undead trait and immunities; mindless ones train only Acrobatics and Athletics (R:1690) | Same feats (Beastmaster line); specializations restricted if mindless |
| Elemental, plant, fungus, construct-trait companions; mobility chairs | RoE (OGL), PC1, HotW, Shining Kingdoms (ORC), Treasure Vault | Yes, as an animal companion **[Inferred]** | As animal companion plus per-entry immunities, resistances and weaknesses (R:1993) | Same |
| Familiar, including specific familiars | CRB, APG and others (OGL); PC1, PC2 and later (ORC). AoN lists 50 specific familiar entries, 42 names | Yes, `familiars[]` | HP 5 x level; AC and saves copy yours before circumstance and status; Perception, Acrobatics, Stealth = level + max(3, spellcasting attribute); other skills = level; Speed 25; Tiny (F:5186, R:2122) | Ability count only (witch, Enhanced and Incredible Familiar, archetypes); a few specifics change numbers |
| Pet (general feat) | PC1 (ORC) | Probably yes, in `familiars[]`, unmarked **[Code]** | As familiar but always 3 + level; two pet abilities; may be aquatic (swim 25, no land Speed) (F:5186) | No |
| Eidolon (Summoner, Summoner Dedication) | SoM, Book of the Dead, RoE (OGL); IM, Battlecry! (ORC). 26 entries, 15 types | No | Your level; shares your HP; type attributes plus Str/Dex preset; own proficiency schedule; shares your skill ranks; gear bonuses from your invested items (R:3683, R:3684) | Class features, attribute boosts at 5/10/15/20, +1 at 17, evolution feats |
| Construct companion | G&G (OGL, remaster ORC); AP #180 (OGL); Rival Academies (ORC) | No; chosen modifications appear in `inventorMods` | HP 10 + (6 + Con) x level; fixed base attributes; trained unarmed, unarmored, saves, Perception, Acrobatics, Athletics; item bonuses only to Speed (R:1600-1614) | Advanced, Incredible, Paragon; modifications at 1/7/15; Offensive Boost at 9 |
| Follower | Battlecry! (ORC), one more type in AP #223 | No (Pathbuilder models it, exporter skips it) **[Code]** | Type stat block; HP = type HP + (6 + Con) x level; trained in listed attacks, kit armor, Perception, saves, skills (R:3425) | Novice, Experienced, Veteran, Exceptional through Captain feats |
| Swarm (Swarmkeeper) | HotW (ORC) | No | Uses your defenses; damage goes to you; resistance and weakness = your level (F:5463) | Archetype feats add abilities |
| Undead horde (Necrologist) | Battlecry! (ORC) | No | Your AC, saves and defenses; damage goes to you; resistance and weakness = your level (F:7964) | Archetype feats |
| Thrall (Necromancer) | IM (ORC) | No | Level -1, 1 HP, fails every check; not a minion ([class](https://2e.aonprd.com/Classes.aspx?ID=75)) | Temporary |
| Summoned or spell-made creature | Core books | No | Bestiary or spell stat block ([Summoned](https://2e.aonprd.com/Traits.aspx?ID=706), [Minion](https://2e.aonprd.com/Traits.aspx?ID=653)) | Spell rank |
| Bonded Animal and ordinary mounts | PC1 (ORC) and others | No **[Inferred]** | The animal's own bestiary statistics (F:5127) | A bonded animal of level -1 is a minion; the level limit rises to 3 (master Nature) and 11 (legendary) |
| Generic or "Other" companion | Not a rules kind; a Pathbuilder custom slot | No **[Code]** | Whatever the player enters | Not applicable |
| Light mortar (Munitions Master innovation) | Battlecry! (ORC) | No **[Inferred]** | A siege weapon: HP 10 + (2 + Int) x level, AC = inventor class DC, Hardness 5 to 20 ([page](https://2e.aonprd.com/Innovations.aspx?ID=4)) | By level |
| Hirelings, squadmates, NPC companions | CRB, Battlecry!, Kingmaker | No | Not derived (hirelings are a service; [squadmates](https://2e.aonprd.com/Classes.aspx?ID=66) are allies) | Not applicable |

## 2. Rules by kind

### 2.1 Animal companions

**Young** (R:2114, R:2115): as in the table above. Untrained skills use the attribute alone. A companion is a minion (2 actions when commanded). It can be ridden by a smaller rider; without the mount special ability it then uses only its land Speed and cannot move and Support in one turn (R:3417). Each type has a Support benefit, and an advanced maneuver learned at the third step.

**Advancement**, applied in order:

| Step | Attributes | Ranks | Damage | Other |
| --- | --- | --- | --- | --- |
| [Mature](https://2e.aonprd.com/Rules.aspx?ID=2117) | Str, Dex, Con, Wis +1 | Perception and saves expert; Intimidation, Stealth, Survival trained, expert if trained from its type | 2 dice | Medium or smaller grows |
| [Nimble](https://2e.aonprd.com/Rules.aspx?ID=2118) | Dex +2; Str, Con, Wis +1 | Acrobatics expert | +2 | magical; maneuver |
| [Savage](https://2e.aonprd.com/Rules.aspx?ID=2119) | Str +2; Dex, Con, Wis +1 | Athletics expert | +3 | grows; magical; maneuver |
| [Indomitable](https://2e.aonprd.com/Companions.aspx?ID=3&Type=Advancement) (World Guide, megafauna) | Con +2; Str, Dex, Wis +1 | Athletics and barding expert | +3 | grows; magical; maneuver |
| [Genie-Touched](https://2e.aonprd.com/Companions.aspx?ID=4&Type=Advancement) (Legends, rare) | Wis +2; Str, Dex, Con +1 | Acrobatics expert (djinni, efreeti) or Athletics expert (marid, shaitan) | +3 (fire if efreeti) | resistance 5; magical and elemental trait; maneuver; no growth |
| [Unseen](https://2e.aonprd.com/Companions.aspx?ID=9&Type=Advancement) (Dark Archive) | Wis +2; Str, Dex, Con +1 | Stealth expert | +3, plus 1d4 precision vs off-guard | maneuver |
| [First specialization](https://2e.aonprd.com/Rules.aspx?ID=2120), once | Dex +1, Int +2 | unarmed expert; saves and Perception master | 3 dice; extra 2 to 4, or 3 to 6 | |

**Specializations** (R:2120): Ambusher (Stealth up; Dex +1; unarmored expert), Bully (Athletics and Intimidation up; Str +1, Cha +3), Daredevil (Acrobatics master; Dex +1; unarmored expert), Racer (+10 status to one of Speed, swim or fly; Fortitude legendary; Con +1), Tracker (Survival up; Wis +1), Wrecker (Athletics master; Str +1). "Up" means "expert, or master if it was already expert from its type".

Further specializations:

| Specialization | Source | Fixed number changes |
| --- | --- | --- |
| Auspice (F:5923) | PC2, champion | Int +2, Wis +1, Religion expert, HP +20 (25 at 18, 30 at 20; 5 more if celestial or fiend, with weakness 5), fly = land Speed |
| Peerless Mascot (F:7825) | Battlecry!, commander | Int +2, Wis +1, Warfare Lore expert, HP +20/25/30, climb and swim = land Speed (all three equal the highest Speed if one was higher) |
| Spirit-blessed (F:7592) | Divine Mysteries | None beyond the one-time bonuses (adds ghost touch) |
| [Shade](https://2e.aonprd.com/Companions.aspx?ID=12&Type=Specialized) | SoM | Darkvision, resistance 5 (all but force), unarmored expert |
| [Deep Diver](https://2e.aonprd.com/Companions.aspx?ID=7&Type=Specialized), [Steadfast Strider](https://2e.aonprd.com/Companions.aspx?ID=8&Type=Specialized), [Wildfire Scorcher](https://2e.aonprd.com/Companions.aspx?ID=9&Type=Specialized), [Wind Chaser](https://2e.aonprd.com/Companions.aspx?ID=10&Type=Specialized) | Legends, genie-touched only | Speeds, resistances, ranks and one attribute each |

Specialized Companion can be taken up to three times (F:4756; Beastmaster F:6275, which names "nimble and savage" companions).

**Granting routes** that all end in the same companion (the export's booleans describe them): Druid and Ranger (F:4708), Champion Faithful Steed (F:5885), Cavalier (F:6286), Beastmaster (F:6267), Commander's Companion (F:7793), Mammoth Lord (F:3443), Animal Trainer (F:1201), Undead Master (F:3492), Drake Rider, Unicorn Rider (F:9547), Wylderheart (F:7715), Rivethun Involutionist (F:7590), Apocalypse Rider (F:7304). Beastmaster, Mammoth Lord and Undead Master allow several.

**Feats that change companion numbers with no export flag:**

| Feat | Effect |
| --- | --- |
| Animal Trainer line (F:1201, F:1203) | Performance replaces the type skill when young; Performance expert, master, legendary instead of other increases; different maneuver |
| Fell Rider (F:5582) | Trained in Intimidation |
| Chorus Companion (F:5420) | Trained in Performance, or expert |
| Stealthy Companion (F:4900) | Ambusher's Stealth master, or legendary |
| Nidalese Horselord Dedication (F:8937) | Horse Speed +5; darkvision |
| Chiardmar Steed (F:9512) | Horse +5 status Speed (does not stack with Racer's status bonus) |
| Celestial Mount (F:261), Fiendish Mount (F:1694), legacy champion 20 | HP +40, darkvision, weakness 10, fly Speed |
| Beast Lord Dedication (F:7345) | One companion's Int rises to +0, or by 1 |
| Billowing Wings (F:5433) | Extra ranged unarmed attack (1d4, air, propulsive) |
| Demon-Hunting Companion (F:7715), Rough Rider (F:4445) | Scent against fiends only; wolf gains mount |

**Per-animal exceptions to carry as row data**: Goblin Dog may stay Medium at Mature; Jimothy never grows; Gigantic Megafauna Companion makes a megafauna Huge (F:3452) and Mammoth Lord may start it Medium; Riding Tarantula gains mount at 8th; Wyvern's mount changes at 14th and its poison is 1 + 1 per die; several poison and precision riders scale with specialization; fire and water elementals have level-equal weaknesses or resistances.

**Items**: companions normally use only companion items, two invested (R:3209). Barding (R:2220): light AC +1, Dex cap +5; heavy +3, cap +3. Speed item bonuses exist ([Alacritous Horseshoes](https://2e.aonprd.com/Equipment.aspx?ID=3013), +5 or +10); the map keeps pet equipment as plain text. Collars and the [Hosteling Statuette](https://2e.aonprd.com/Equipment.aspx?ID=1325) (the companion becomes a petrified Tiny figure) change no number on the card in normal use.

**Legacy and remaster**: AoN's current CRB Nimble text (R:156) does **not** raise unarmored defense; its note on the Shade specialization says a third-printing errata removed that. The one difference recorded on #517 and #520 belongs to an older printing.

### 2.2 Familiars and pets

- Base: the Pet feat plus the familiar changes (F:5186, R:2121-2124). Saves and AC equal yours before circumstance and status bonuses and penalties; never item bonuses on its own checks; HP 5 x level; low-light vision; Speed 25 (or aquatic swim 25).
- Perception, Acrobatics, Stealth: "you can have your familiar use your spellcasting attribute modifier + your level instead of 3 + your level if it's higher". The rules do not say which attribute a character with two uses, or whether a focus-only caster has one. Legacy CRB used Charisma for non-casters (R:161).
- Overrides: [Alchemical Familiar](https://2e.aonprd.com/Feats.aspx?ID=5760) uses **Intelligence** and has the construct ability; [Elemental Familiar (Kineticist)](https://2e.aonprd.com/Feats.aspx?ID=4183) uses **Constitution**.
- Ability count only: two per day by default; [Enhanced Familiar](https://2e.aonprd.com/Feats.aspx?ID=4717) four, [Incredible Familiar](https://2e.aonprd.com/Feats.aspx?ID=5004) six. A witch adds two, one of them a fixed patron ability, and one more at 6, 12 and 18 ([PC1](https://2e.aonprd.com/Classes.aspx?ID=38)).
- Fixed-number abilities: Tough (+2 HP per level), Flier and Climber (25), Burrower (5), Amphibious, Fast Movement (one Speed 25 to 40, choice), Skilled (level + attribute for a chosen skill), Resistance (two types, half level, min 1), Greater (3 + half level) and Major Resistance (level), senses (darkvision, scent, echolocation, tremorsense, wavesense). Elemental and Construct add immunities; Construct requires Tough.
- Master abilities change no familiar number. Levitator and Jet add ways of moving, not a new Speed type.
- Familiar Master Dedication and the ancestry grant feats (rat, hyena, Animal Accomplice and the like) add no formula; a witch's patron ability (such as Familiar of Flowing Script) is a hex-triggered effect with no number on the card.
- Specific familiars that change numbers: **Spellslime AC is 10 + level**, not yours ([Ooze Defense](https://2e.aonprd.com/Familiars.aspx?ID=165)); Spirit Guide +10 HP and an unarmed attack ([Bound to Mortal](https://2e.aonprd.com/Familiars.aspx?ID=188)); Aeon Wyrd has no land Speed (ID=155); Talking Head moves 15 without Flier (ID=84); Elemental Scamp and Wisp gain an ability by element; Gennayn's Diplomacy adds the attribute (ID=102); Poppet, Clockwork and Aeon Wyrd have level-equal weaknesses.
- Feats: [Corgi Mount](https://2e.aonprd.com/Feats.aspx?ID=9637) makes it Small; Undead, Glyph, Leshy, Draconic, Spirit and Elemental familiar feats add traits, immunities, resistances or ability counts, not new formulas. Zombie's Out of Hand gives a severed limb familiar statistics (F:3563).

### 2.3 Eidolons

- Types: IM prints 13 (Aberrant, Angel, Anger Phantom, Beast, Construct, Demon, Devotion Phantom, Dragon, Fey, Ooze, Plant, Psychopomp, Undead); ten of them also have a SoM printing and Undead one in Book of the Dead; Elemental (RoE) and Swarm (Battlecry!) are the other two.
- HP: one pool, yours.
- Attributes (IM): key attribute +4, the other +2; Str key gives AC item +2, Dex cap +3; Dex key gives +1, cap +4; other four from the type (R:3684). Four boosts at 5, 10, 15, 20; one modifier +1 at transcendence (17).
- **SoM (legacy) types have their own two arrays**, differing from IM in more than Con/Int/Wis/Cha (legacy Dragon Con +3 against IM +1; its Dex array is Str +1, Dex +4). Pathbuilder's two data sets carry different Dragon Eidolon rows, one tagged Legacy with Breath Weapon and one with Dragon Breath **[Code]**. The committed fixture `yggostrus.json` carries `Breath Weapon`, so it is probably a legacy eidolon **[Inferred]**.
- Proficiencies (R:3683 and [class features](https://2e.aonprd.com/Classes.aspx?ID=77)): Fortitude and Will expert, Reflex and Perception trained at 1; Perception expert 3; unarmed expert 5; Reflex expert 9; unarmored expert 11, Fortitude master 11; unarmed master 13; Will master 15; unarmored master 19. Skills: yours.
- Gear: item bonuses to Perception and skills from items you invest; your armor potency adds to its AC item bonus; resilient to its saves; runes from your handwraps, or from one invested magic weapon, to its Strikes.
- Strikes (R:3685): primary 1d8 or 1d6 with a trait set (only one option is finesse), secondary 1d6 agile finesse. Weapon specialization +2/+3/+4 at 7, +4/+6/+8 at 15.
- Summoner Dedication (F:9307): trained unarmed and unarmored; **shares your** Perception, save and skill ranks; **key attribute +3 instead of +4 until level 5**. Expert Combat Eidolon (F:9312): unarmed expert; unarmored expert if yours is; your weapon specialization.
- Evolution feats with fixed numbers: Alacritous Action (+10 Speed), Amphibious Form, Burrowing Form (15), Airborne Form (fly = Speed), Expanded Senses, Vibration Sense, Energy Heart and Dual (resistance half level; Energy Resistance makes it level), Resilient Shell (physical 5, 6 at 17), Ever-Vigilant Senses (+2 circumstance Perception), Hulking and Towering Size (size and reach), Ranged Combatant (extra propulsive attack), Advanced Weaponry (trait). Damage type choices are not structured in the export; `yggostrus.json` shows its choice as a bare special.
- Type quirks: [Ooze](https://2e.aonprd.com/Eidolons.aspx?ID=23) Speed 20, motion sense, no vision; Elemental and Swarm keep paired arrays that differ in more than Str and Dex; IM adds Aberrant.

### 2.4 Construct companions

- Prototype (R:1600-1611): Str +3, Dex +3, Con +2, Int -4, Wis +1, Cha +0; HP 10 + (6 + Con) x level; Speed 25; Small or Medium; d8 bludgeoning and d6 agile finesse. Immune to healing among much else.
- [Advanced](https://2e.aonprd.com/Rules.aspx?ID=1612): Str, Dex, Con, Wis +1; 2 dice; Perception and saves expert; Intimidation, Stealth, Survival trained (expert if already trained from an innovation modification); **size may become Small, Medium or Large**.
- [Incredible](https://2e.aonprd.com/Rules.aspx?ID=1613): those four +2; +2 damage; magical; Athletics and Acrobatics expert. No further new skills.
- [Paragon](https://2e.aonprd.com/Rules.aspx?ID=1614): those four +1; unarmed and unarmored expert; Athletics, Acrobatics, saves, Perception master; 3 dice; extra damage 4. No further new skills.
- Initial modifications ([innovation](https://2e.aonprd.com/Innovations.aspx?ID=2)): as #521 lists them, plus Manual Dexterity (no number) and Wonder Gears (skills).
- Later: Durable Construction (**max HP + level**), Climbing Limbs (climb = half land Speed), Flight Chassis (fly 25), Marvelous and Miracle Gears (skill ranks, Int +2), Antimagic Construction (+2 circumstance vs spells), Resistant Coating (resistance 5), Turret Configuration (launcher 1d6, 60 feet, while transformed), Advanced Weaponry, Runic Keystone, Wall Configuration.
- [Offensive Boost](https://2e.aonprd.com/Classes.aspx?ID=19) (inventor 9, construct innovation): +1d6 on the construct's Strikes, type by choice.
- Grant routes: Construct Innovation; Prototype Companion (F:3048); Clockwork Reanimator Dedication (F:3645), advanced by "Advanced/Incredible/Paragon Reanimated Companion"; Lepidstadt Surgeon "Rise, My Creature!" (F:7474), then "Let my Creature Live!", "Behold My Creation!", "A Miracle of Science!". Pathbuilder knows both archetypes **[Code]**; no export was examined.

## 3. Differences from the settled tickets

"Contradiction" means the rules say otherwise; "gap" means the decision is silent; "choice" means the rules leave it open.

### #514 derived pets

| # | Type | Rules | Suggested change |
| --- | --- | --- | --- |
| 1 | Gap | Constructs also come from Clockwork Reanimator and Rise, My Creature! | Add both to construct detection |
| 2 | Gap | Dedication eidolons differ (2.3) | Detect Summoner Dedication; confirm its special strings by export |
| 3 | Gap | Followers, swarms and hordes are derived pets too (section 6) | Owner scope call |

No contradiction found: shared HP, evolution trait detection and the two remaster presets match the rules.

### #519 schema

| # | Type | Rules | Suggested change |
| --- | --- | --- | --- |
| 1 | Contradiction (narrow) | Spellslime AC is 10 + level | Send an `ac` Stat with `acFromMaster: false`; the shape settled on #519 allows it |
| 2 | Gap | Resistances, weaknesses, immunities and reach have no fields | Keep as ability text in v1, and say so |
| 3 | Gap | Four `kind` values cannot name a pet-feat pet, follower or swarm | Decide with scope; a pet-feat pet can be `familiar` with a different subtitle |

### #520 animal companions

| # | Type | Rules | Suggested change |
| --- | --- | --- | --- |
| 1 | Correction | "Legacy Nimble also raises unarmored defense" is not in the current CRB text | Remove the stated difference; computation unchanged |
| 2 | Contradiction | Mindless undead train only Acrobatics and Athletics, so Mature grants them no other skills and some specializations are barred (R:1690) | Flag mindless rows in the table |
| 3 | Contradiction (narrow) | "Capped at Large" fails for Gigantic Megafauna (Huge), Goblin Dog (may stay Medium), Jimothy (no growth) | Row flags; apply or note the Huge feat |
| 4 | Gap | The feats in 2.1 change numbers the export flags do not show | Pick which to apply; at least Animal Trainer, Fell Rider, Stealthy Companion, Celestial and Fiendish Mount |
| 5 | Choice | "Expert, or master if already expert **from its type**": species only, or also Nimble/Savage? Incredible Companion calls those "types" too (F:4737). It changes Bully on a Savage or Indomitable companion by 2 Athletics | Owner picks; I recommend species only, as in the Mature rule **[Judgment]** |
| 6 | Extension | Indomitable and Genie-Touched are fully specified and now match captures; Unseen, Auspice, Peerless Mascot and Spirit-blessed are fully specified too | Reconsider "unsupported"; Auspice and Peerless change max HP |
| 7 | Gap | If supported: Indomitable, Genie-Touched and Unseen also teach the maneuver, and the first two make attacks magical; some support texts name only "nimble or savage" | Show the maneuver for all; keep support prose verbatim |

Confirmed: order of application, HP, AC with barding, attack and damage composition, Racer (nothing is added to a Speed the animal lacks), untrained skills, no master bonuses.

Related, from #516: its OGL Section 15 note names four books (CRB, SoM, G&G, RoE). Companion rows also come from other OGL books (APG, Grand Bazaar, Book of the Dead, adventure paths and more), and any newly supported advancement adds World Guide, Legends or Dark Archive. Build the list from the rows' own tags.

### #521 familiars and derived pets

| # | Type | Rules | Suggested change |
| --- | --- | --- | --- |
| 1 | Contradiction | Summoner class eidolons use their own schedule, not the character's save and Perception ranks | Compute from level for the class (including `dualClass`); share ranks only for the dedication |
| 2 | Contradiction | Dedication: key attribute +3 below level 5 | Apply it |
| 3 | Gap | Expert Combat Eidolon raises dedication ranks ("both stay trained" is incomplete) | Apply it |
| 4 | Gap | Legacy eidolons have other arrays | Decide: remaster for all (as #520 did for companions) or both, keyed on the initial ability special. For all-remaster, say so in the about text |
| 5 | Scope | Evolution feats with fixed numbers are listed but not applied. Allowed under the "base, before evolutions" label | Confirm the label is enough, or apply the fixed ones |
| 6 | Note | One attack number per preset overstates a non-finesse primary Strike in the Dex preset (it uses Str +2) | Label as "finesse and ranged Strikes", or show two |
| 7 | Gap | Alchemical familiar uses Int, kineticist familiar Con | Add overrides |
| 8 | Choice | Highest of several casting attributes; focus-only casters ignored | Keep highest; decide focus-only |
| 9 | Gap | Pet-feat pets use 3 + level, no spellcasting attribute, pet abilities only | Detect (Pet feat and no familiar grant) |
| 10 | Gap | Spirit Guide HP, Spellslime AC, corgi size, Aeon Wyrd and Talking Head speeds, Resistance values ("quirks are not applied") | Apply the fixed ones, which now fall under rules-over-Pathbuilder |
| 11 | Gap | Offensive Boost, Durable Construction (max HP), Climbing Limbs, Flight Chassis | Apply; "later modifications are not applied" gives a wrong max HP with Durable Construction. Pathbuilder applies it **[Code]** |
| 12 | Contradiction (narrow) | After advancement construct size may be Large | Show "Small, Medium or Large" unless fixed |
| 13 | Gap | Reanimator and Surgeon feat names | Add to the advancement lists |

Confirmed: familiar AC, saves, HP, Perception formula with minimum 3; eidolon presets; Ooze Speed 20; construct base block and advancements.

### #522 table state

| # | Type | Rules | Suggested change |
| --- | --- | --- | --- |
| 1 | **Contradiction** | Construct companions are immune to healing, and living-creature healing cannot restore them (R:1609). Applying this to rest is my reading, a firm one | Rests do not heal construct pets; keypad Heal stays (it stands for Repair) |
| 2 | Contradiction (narrow) | The Clockwork familiar, and the legacy Poppet and Aeon Wyrd, recover only by Repair; the Construct familiar ability (which the remastered Poppet and Aeon Wyrd have) is immune to healing | Same rule when `abilities` or `specific` marks a construct |
| 3 | Gap | Gray Bladeling recovers only by void healing | Same, as a table flag |
| 4 | Gap | Max HP changes in #520 item 6 and #521 item 11 | Clamping already covers it |

The CONTEXT.md **Rest** entry and the layout doc's pet topper text on `feature/critcrafter-viewer-v1` repeat the blanket rule. Eidolon and swarm or horde shared HP match the rules.

### #523 warnings

No contradiction. Adopting section 6 or the feat lists may need a code for "pet feature recognised but not applied".

### #526 capture gaps, checked against text

| #526 finding | Rules |
| --- | --- |
| Advanced construct trained in Intimidation, Stealth, Survival | **Confirmed**; expert if already trained from a modification. Incredible and Paragon add no new skills |
| Projectile Launcher gets the dice increase and half Str | **Confirmed**: it is an unarmed attack with propulsive. Incredible and Paragon extra damage applies too |
| Eidolon Weapon Specialization adds damage | **Confirmed**: +2/+3/+4, doubled at 15 |
| Familiar Perception, Acrobatics, Stealth = level + attribute | **Confirmed**, with minimum 3 and the overrides above |
| Patron ability only in `specials` | Rules **confirm** it is a real, always-selected familiar ability |

### Where a decision or capture leaned on Pathbuilder

| Item | Pathbuilder | Rule-correct |
| --- | --- | --- |
| Specialized one-time bonuses (#525) | Given to a companion with no specialization | Only with a specialization (#520 already right) |
| Mature Bear Survival (#525) | Expert | Trained |
| Racer (Swimming/Flying) (#525) | No Speed changes | +10 status to that Speed when the animal has it |
| Heavy barding Speed (#525) | Reduced by 5 on a Beetle meeting Str, which is the rule | CritCrafter ignores it (accepted exception) |
| Scorpion stinger (#510) | Capture records the words "plus poison" and no die | Plus 1d4 poison, 2d4 specialized (#520 already right) |
| Eidolon ranks (#521, #526) | Character's ranks | Class schedule; no capture distinguishes them |
| Familiar "master-derived constants checked against Pathbuilder" (#516) | | Check against F:5186 and R:2122 instead |
| Companion tables "reproduce Pathbuilder" (#517) | | Agreement is a cross-check; verify advancement rows against text |

The #509 level 1 eidolon and construct numbers, the #510 companion and familiar numbers (apart from the poison die and the familiar Perception reading already corrected on #521), the #519 skill ranks and all #526 numbers agree with the rules where checked.

## 4. #525 captures against the rules

#525 is closed. Its comparison left Indomitable, Genie-Touched and the four specializations captured on them open. Result (AC / HP / attack, damage / Fort, Ref, Will, Perception / Speed):

| Pet | Rules | Pathbuilder |
| --- | --- | --- |
| Horse, Beetle, Bear 6 (Mature) | as captured | all numbers match; only Bear Survival differs (rules +10) |
| Horse, Beetle 12 (Nimble, Savage) | as captured | match, skills included |
| Horse 16 Nimble, unspecialized | 34 / 168 / +23, 2d6+7 / +24, +25, +23, +23 / 40 | 34 / 168 / +25, 3d6+7 / +26, +28, +25, +25 / 40 (differs) |
| Beetle 16 Savage, Racer (Swimming) + Ambusher, light | 34 / 200 / +26, 3d8+12 / +30, +27, +25, +25 / 35 | match, skills included; unarmored AC 35 matches |
| Same, heavy barding | AC 34, Speed 30 by rules, 35 in CritCrafter | AC 34, Speed 30 |
| **Bear 16 Indomitable, Bully + Daredevil** | 36 / 184 / +26, 3d8+12 / +27, +28, +25, +25 / 35, Large | **all match** |
| **Wolf 16 Genie-Touched (Djinni), Tracker + Wrecker** | 34 / 166 / +26, 3d8+11 / +26, +28, +27, +27 / 40, Medium | **all match** |

What those matches show: Indomitable's attributes, +3 doubled to +6 and growth (Small to Large); Genie-Touched's attributes, damage and lack of further growth; Daredevil's Dex and unarmored expert (in AC); Bully's Str; Tracker's Wis; Wrecker's Str.

**Not captured, rules only** (skills in the order Acrobatics, Athletics, Intimidation, Stealth, Survival):

- Bear 16: +28, +26, +25, +24, +21. Athletics is +28 under the wider "from its type" reading.
- Wolf 16: +26, +27, +18, +24, +27. Also resistance 5 to acid, and magical and air traits.
- Mature Wolf 6 (in the fixture, no screen): AC 22, HP 60, +12, 2d8+3, Fort +13, Ref +14, Will +12, Perception +12, Speed 40; skills +12, +11, +8, +12, +12.

Pathbuilder export strings, and `incredibleType` persisting, are settled by #525. Unseen cannot be exported at all (section 5, #529).

## 5. Notes for #524 (tests and goldens)

- Goldens are rule-derived values with the rule cited; captures are cross-checks. Keep a short list of known deviations (section 3) so nobody "fixes" a golden to match a screen.
- The two `animal-companions-*.json` fixtures are now committed on `feature/critcrafter-viewer-v1`. There is no level 12 export for the level 12 captures: use a synthetic build.
- Goldens that must not follow the screen: Horse 16 unspecialized, Mature Bear Survival, heavy-barding Speed (CritCrafter exception), swim and fly Racer.
- Synthetic builds for rules no fixture covers: swim Racer on an animal with a swim Speed; Bully on a Savage companion; mindless undead Mature; goblin dog size; Animal Trainer; legacy champion mount HP; Summoner with a raised save from a non-class feat; Summoner Dedication below and at 5; legacy dragon eidolon (`yggostrus.json`); construct with Durable Construction, and a Reanimator or Surgeon construct; alchemical, kineticist, spellslime and pet-feat familiars; a rest with a construct pet (HP unchanged).
- Export strings for the routes no earlier fixture covered were captured on #529 (Pathbuilder 112.0, remaster mode, new test characters; fixtures in `docs/critcrafter/fixtures/pathbuilder-exports/` on `feature/critcrafter-viewer-v1`):
  - **Pet general feat** (`pet-feat-familiar.json`): exported exactly like a familiar, `familiars: [{type: "Familiar", name: "Familiar", equipment: [], specific: null, abilities: ["Tough", "Climber"]}]`. The only way to tell it apart is `feats` containing `["Pet", null, "General Feat", 3, ...]`. Pathbuilder offers it the full familiar-ability list, labelled "Familiar Ability".
  - **Skilled and Resistance** (`witch-familiar-skilled-resistance.json`): `abilities: ["Skilled", "Resistance", "Greater Resistance"]`. The chosen skill (Diplomacy) and damage types (fire, cold) are not in the export anywhere. A card can name the ability but cannot compute the skill or say which resistances.
  - **Later construct modifications** (`inventor-construct-modifications.json`): `inventorMods` gets one row per slot, `{ref: "Initial Modification", selection: "Wonder Gears", level: 1}`, `{ref: "Breakthrough Modification", selection: "Durable Construction", level: 7}`, `{ref: "Revolutionary Modification", selection: "Resistant Coating", level: 15}`. No sub-choices exist in Pathbuilder for these three.
  - **Offensive Boost**: not labelled. The choice is a bare `specials` entry in the form `Jolt (Electricity)` (options: Ignition (Fire), Jolt (Electricity), Momentum (Bludgeoning), Saws (Slashing), Spike (Piercing), Vitriol (Acid)). No `Offensive Boost` string appears.
  - Advancement feats: `Advanced Construct Companion` and `Incredible Construct Companion` as `Class Feat` rows (levels 4 and 8).
  - **Clockwork Reanimator** (`clockwork-reanimator-construct.json`): `pets: []`, `inventorMods: []`; only `feats` rows `Clockwork Reanimator Dedication` and `Advanced Reanimated Companion` (Pathbuilder also lists Incredible and Paragon Reanimated Companion). Pathbuilder's Pets screen shows a Prototype Construct with no modification slots.
  - **Lepidstadt Surgeon is called Lightning Surgeon in Pathbuilder's remaster data** (`lightning-surgeon-construct.json`): `feats` rows `Lightning Surgeon Dedication`, `Rise, My Creature!`, `Let My Creature Live!` (later: `Behold My Creation!`, `A Miracle of Science!`); nothing else. Pathbuilder shows an Advanced Construct after Let My Creature Live!.
  - **Summoner Dedication** (`summoner-dedication-eidolon.json`): `pets: []`; `specials` gets `Manifest Eidolon` and the type as `Beast Eidolon`; `feats` has `Summoner Dedication` and `Expert Combat Eidolon`; no `spellCasters` entry without the spellcasting feats. The detector that reads `<Type> Eidolon` from `specials` works for the dedication too; `Summoner Dedication` in `feats` is what marks the +3 key attribute and dedication ranks.
  - **Unseen**: not offered. Pathbuilder's remaster advancement picker is a fixed list (Nimble, Savage, Indomitable, Genie-Touched (Djinni), (Efreeti), (Marid), (Shaitan)), and `incredibleType` is read from that list by index, so Unseen can never appear in a remaster export. Unseen exists only in the legacy data set; legacy mode was not switched on (it is an app-wide setting), so a legacy export is still unseen.
- Fixtures already include `taraan-skyseeker.json`, a dual-class two-caster familiar, useful for the "highest attribute" choice.

## 6. Pet kinds the map has not considered

Recommendations only; the owner decides. The map's "all pet kinds" decision makes the first three worth an explicit answer.

| Kind | Recommendation | Why |
| --- | --- | --- |
| Pet general feat pet | **v1** | Likely already in `familiars[]`; without detection a spellcaster's pet gets wrong numbers |
| Construct from Reanimator or Surgeon | **v1** (same kind) | Same companion, different feat names |
| Mount, steed, beast-lord and similar archetype companions | **v1** (already covered) | Exported as animal companions **[Inferred]** |
| Follower | **Fog** | Real derived pet with a full block; not exported; type choice has no known export trace; needs a new table |
| Swarm and undead horde | **Fog** | Cheap card (shares your defenses and HP); rare |
| Severed limb, spirit guide ally and similar familiar variants | Out of scope beyond what `familiars[]` carries | Niche or temporary |
| Thralls | Out of scope | 1 HP, temporary, not a minion |
| Summons, spell-made creatures | Out of scope | Temporary; bestiary or spell blocks |
| Bonded Animal | Out of scope | Bestiary statistics, not derived; not exported |
| Light mortar | Out of scope | Equipment (siege weapon) |
| Hirelings, squadmates, NPC companions, ordinary mounts | Out of scope | Not character-derived |
| Generic or "Other" companion | Out of scope | Not a rules kind and not exported |

## 7. Recommended tracker changes

No issue was edited.

**Create:**

1. *Construct rests (correct #522)*: "Which pets does a character rest heal, given that construct companions and construct familiars recover only by Repair-like means, and how does the function mark them in the sheet?" Needs a sheet field or an equivalent.
2. *Eidolon rules corrections*: "Do eidolon ranks come from the class schedule, how are dedication +3 and Expert Combat Eidolon applied, are legacy eidolons computed with legacy arrays, and which fixed evolution feats are applied?"
3. *Familiar and pet overrides*: "How does the function tell a pet-feat pet from a familiar, which attribute overrides and specific-familiar numbers does it apply, and does a focus-only caster have a spellcasting attribute?"
4. *Companion corrections*: "Which unflagged feats, mindless restrictions and size exceptions are applied, which further advancements and specializations become supported, and how is 'from its type' read?"
5. *Construct completeness*: "Which grant routes, later modifications and Offensive Boost does the construct card apply?"
6. *Scope*: "Are followers, swarms and hordes v1, fog or out of scope?"
7. *Export strings capture* (owner or browser task): the strings listed in section 5.

Items 1 to 5 could be one grilling ticket if the owner prefers.

**Update:** #524 (section 5; make it depend on 1 to 4). **Close:** #528. **No need to reopen:** #525, #526.

**Map edits:** add #528 to Decisions so far; add the construct-rest and eidolon-rank corrections; note that the CRB/PC1 Nimble difference is gone; add followers, swarms and hordes to Not yet specified (or per item 6); add the other rows of section 6 to Out of scope; correct the fact that the new fixtures may be uncommitted.

## Not covered or unverified

- AoN was searched by category, trait and phrase. A pet-changing option phrased unlike those searches, mainly in adventure paths, may be missed. The feat lists are not proven complete.
- Of 123 companion entries, per-entry special rules were scanned by pattern; base statistics were not checked row by row against the planned source module.
- Familiar abilities in AoN (194 entries, 136 names) were not reconciled with the 117-document `familiarAbility` corpus.
- Eidolon type abilities (symbiosis, transcendence) were skimmed, not tabulated; legacy and remaster arrays were compared only where printed above.
- Follower type blocks, Swarmkeeper, Necrologist, Drake Rider and Kingmaker companion rules were read only as far as needed to classify them.
- Pathbuilder statements marked **[Code]** or **[Inferred]** have no export behind them. No Pathbuilder session was run for this report.
- Licence tags are inferred from Foundry publication data.

## Sources

- Archives of Nethys 2e (`https://2e.aonprd.com/`), public search index, read 2026-12-01.
- Issues #508 to #528 and their resolution comments.
- Reports on `research/pet-export-shapes`, `research/pet-base-data`, `research/pet-programmatic-sources`.
- Fixtures in `docs/critcrafter/fixtures/pathbuilder-exports/`.
- Pathbuilder client bundle and data capture in the local `pathbuilder-clone` probe folder (oracle only).
