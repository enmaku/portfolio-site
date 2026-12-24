# Rune rules the rune editor left open

Research for wayfinder ticket #693 (map #639, CritCrafter Desktop). Date: 2026-12-24. Builds on #672 (`research/rune-rules`, `docs/research/rune-rules.md`) and the rune editing prototype #673 (take A, the slot board, on `prototype/critcrafter-editor-layout`, `src/features/critcrafter/runes-prototype/`). Which runes go dormant is out of scope here (#703, #704).

## Sources and method

- **Paizo text (ORC)**: GM Core, Player Core, Player Core 2 and the widened books, read as Foundry carries it (`packs/pf2e/**` descriptions, each tagged with `system.publication` licence, remaster flag and book title) at the pinned commit `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc`, the same commit as the ingest and #672. Local checkout: `~/code/foundry-pf2e`.
- **Foundry code** at the same commit, read-only from raw GitHub files in a scratchpad: `src/module/item/physical/runes.ts`, `helpers.ts`, `materials.ts`, `src/module/item/weapon/document.ts`, `src/module/item/armor/document.ts`, `src/module/actor/character/automatic-bonus-progression.ts`. Nothing was run.
- **Archives of Nethys as an oracle only**, through its search index, for GM Core general rules that no Foundry entry carries (runes, materials, prices, ABP) and for page numbers. Those claims are marked *(book p. N, checked on AoN)*. Author from the book, not from AoN.
- Marks: **(read)** read in the source this session; **(search)** a negative result from a pack or code search; **(inferred)** my reading where the book is silent; **(unverified)**.

## Short answer

1. **Extra and named slots.** Inside the boundary there are five kinds: (a) the champion's **blessed armament** rune, a free extra rune from a fixed list, outside the count; (b) the inventor's **Rune Capacity**, +1 slot on the innovation, cap 4; (c) **orichalcum** weapons and armor, "four property runes instead of three" (GM Core pp. 228, 240); (d) the construct inventor's **Runic Keystone**, one slot on a construct innovation that is neither weapon nor armor; (e) temporary outside-the-count runes from class feats and spells (Ghostly Resonance, Maelstrom Flow, Runic Impression). Restrictions: shields (none), specific items (none), explorer's clothing (no light/medium/heavy-only runes), magus staves (Student of the Staff, Fused Staff), and suppression by form (Shifting, Verdant Weapon). Only (b) and (c) change the slot count, so only they affect dormancy.
2. **Potency-scaled features under ABP.** GM Core's ABP text is **silent**. Foundry zeroes the items' potency, striking and resilient runes under ABP, so every feature that reads them gets 0 (armor specialization falls to its base number; Quietus Strikes never reaches 2; Runic Optimization adds nothing). Features worded as "weapon damage dice" do follow ABP's devastating attacks. The table below lists 12 boundary features or feature pairs. **Owner decision**: recommend treating ABP's attack and defense potency as the potency value, and devastating attacks as the striking rank, which matches the editor's existing slots = ABP potency rule.
3. **Material and level limits.** Yes: **low-grade precious material holds runes up to 8th level, standard-grade up to 15th, high-grade any** (GM Core p. 253). In GM Core only cold iron (weapons and armor) and silver (weapons) come in low grade. Foundry does not enforce it **(search)**. Other limits the editor should check or warn about: one fundamental of each type, usage lines, shields, specific items, explorer's clothing, invested runed armor against the 10-item limit, rarity access, and Holy/Unholy opposed runes. Removing a rune has no book process; the book way is a transfer into a runestone.
4. **Prices.** *Upgrade costs the price difference*: **confirmed** (GM Core p. 223; tables p. 224 agree). *Value = base price + every rune*: **correct it**. GM Core prices magic weapons and armor **without the base item** ("The Prices here are for all types of weapons. You don't need to adjust the Price from a club to a greataxe", p. 240; armor p. 229). A runed weapon or armor is worth the sum of its runes, plus the precious material's price if it has one; the base price counts only if it is higher than that sum. Shields: base price plus reinforcing rune. Runestones: 3 gp plus the rune (explicit, p. 269). *Level = highest of base item and runes*: **confirmed** (p. 224); include the precious material grade's level. Selling at half Price: confirmed (p. 222).
5. **Runesmith Dedication.** *Pathfinder Impossible Magic* p. 90, **ORC, remaster** (Foundry `publication`: `license: ORC, remaster: true`), multiclass archetype dedication, level 2, common. It does **not** touch etched property runes. Its "etch" is the runesmith's own rune system: separate runes, one sustained at a time, rising to 3. It grants neither Magical Crafting, Runic Crafter, nor Runic Optimization. The only path to property runes is indirect: Advanced Rune Magic at character level 8+ can take the runesmith feat **Ghostly Resonance**, which grants ghost touch outside the slot count while a divine or occult runesmith rune sits on the weapon. **Owner decision**: is it in the boundary? This is the same question for every multiclass dedication of a widened-book class (Inventor, Gunslinger, Summoner, Necromancer, Runesmith, Exemplar, Animist, Guardian, Commander, Psychic, Thaumaturge, Kineticist).

## 1. Extra and named property-rune slots

### The general rule

"The number of property runes a weapon or armor can have is equal to the value of its potency rune... Since the striking and resilient runes are fundamental runes, they don't count against this limit. A shield can't have property runes, only a reinforcing rune." *(GM Core p. 224, checked on AoN)*

### Features and materials inside the boundary

| Source | What it adds or restricts | What it may hold | Tied to | Moves with a transfer? | Counts toward dormancy? |
| --- | --- | --- | --- | --- | --- |
| **Blessed armament** (champion, *Player Core 2* p. 86, Blessing of the Devoted) **(read)** | One property rune granted to one chosen weapon or handwraps of mighty blows. "This rune doesn't count toward the weapon's number of property runes. It can be used even if the weapon already has its maximum number of property runes." | Fearsome, Ghost Touch, Returning, Shifting, Vitalizing. **Radiant Armament** (10th, PC2 p. 97) adds Astral, Brilliant, and Holy or Unholy if the champion is sanctified that way. **Armament Paragon** (20th, PC2 p. 99) adds Animated, Greater Fearsome, Grievous, Keen, Greater Vitalizing, and with Radiant Armament also Greater Astral and Greater Brilliant. | The chosen armament. Armament and rune change in daily preparations; Radiant Armament allows a 10-minute rune change, Armament Paragon a single action. | No. It is granted, not etched: the champion moves it by choosing a different armament at daily preparations, at no cost. | No. It sits outside the count and never makes an etched rune dormant. It needs no potency rune: it works "even if the weapon already has its maximum", which includes a maximum of 0 **(inferred)**. Duplicate rule: only the highest copy of the same rune applies (GM Core p. 225) **(inferred to apply to a granted copy)**. |
| **Blessed Shield** (champion, PC2) **(read)** | Not a property slot: the shield "gains" the reinforcing rune of the champion's level (minor from the start, lesser 7, moderate 10, greater 13, major 16, supreme 19), or +1 Hardness if it already has that rune. | Reinforcing only. | The shield in the champion's hands. | No (granted). | n/a |
| **Rune Capacity** (inventor 15th revolutionary modification, *Guns & Gears (Remastered)* p. 15) **(read)** | "Your innovation can have one more property rune than a normal item of its kind (to a maximum of four property runes with a +3 potency armor)" (weapon version: "+3 potency weapon"). | Any property rune the innovation could take as ordinary armor or weapon (Armor and Weapon Innovation: "fundamental and property runes added to it in the same way as ordinary armor/weapon"). | The innovation. The capacity belongs to the item, not to a rune. | The etched runes move as usual. The extra capacity does not. | **Yes**: slots = potency + 1, capped at 4. A +0 innovation therefore gets 1 slot by the wording **(inferred; ambiguous)**. With orichalcum it still caps at 4 **(inferred)**. Foundry does not model it: the class feature has no rule elements and `getPropertyRuneSlots` ignores it **(read)**. |
| **Runic Keystone** (construct innovation revolutionary modification, G&G (Remastered) p. 15) **(read)** | A construct innovation can "hold a property rune, even though it isn't a weapon or suit of armor". | One property rune, armor or weapon. An armor rune affects the construct; a weapon rune affects its unarmed attacks under the normal usage rules. Runes that change the item's shape or look (Raiment) do nothing. | The construct innovation. | Etched runes transfer as usual. | It is a fixed 1 slot with no potency rune involved **(inferred)**. |
| **Orichalcum** weapon and armor (*GM Core* p. 240 weapon, p. 228 armor, checked on AoN) | "Orichalcum weapons can have four magic property runes instead of three." Armor: "can be etched with four magic property runes instead of three". Also, etching Quickstrike on an orichalcum weapon costs half Price; moving it to another weapon first costs the other half. | Any property rune. | The item (its material). | The material stays with the item, so the extra slot never moves. | **Yes**. Foundry reads this as +1 slot at every potency (`runes.ts` L24-L35: `fromMaterial + fromPotency`) **(read)**. The book only names the +3 case. **Owner decision (minor)**: recommend Foundry's "potency + 1". Orichalcum is rare and item level 18 (weapon) or 20 (armor), so it seldom comes up. |

### Temporary runes outside the count (not etched, never in a slot)

| Source | Effect |
| --- | --- |
| **Ghostly Resonance** (runesmith 4, *Impossible Magic* p. 49) **(read)** | While a divine or occult runesmith rune is etched or traced on the weapon, it has Ghost Touch; "this doesn't count toward the weapon's limit on property runes". |
| **Maelstrom Flow** (magus 10, *Lost Omens Rival Academies* p. 83) **(read)** | Improvised weapon gains Astral, Corrosive, Extending or Frost for 1 minute; "doesn't count against the number of property runes". |
| **Runic Impression** (magus focus 4, *Impossible Magic* p. 179) **(read)** | Grants a rune. If that exceeds the maximum, "one of the existing property runes (your choice) is suppressed until the spell ends". For #703/#704, note that the book lets the player choose here. |
| **Runelord personal rune** (wizard class archetype, *Rival Academies* p. 114) **(read)** | "isn't a property rune and doesn't count against the weapon's limit". Whether class archetypes are in the boundary is a separate question. |

### Restrictions and suppression inside the boundary

- **Shields**: reinforcing only (GM Core p. 224). **Specific items**: "can't gain property runes, but you can add or improve their fundamental runes" (GM Core p. 225). **Explorer's clothing**: armor runes, but none that need light, medium or heavy armor (GM Core p. 224). All three are already in the prototype.
- **Student of the Staff** (magus 4, *Impossible Magic* p. 20) **(read)**: property runes are inscribed into the spellbook "using the same process as transferring a rune" and imparted to a prepared staff "up to the limit imposed by the staff's weapon potency rune". Shifting can't be inscribed. So a magic staff gets potency-many slots, filled from the spellbook.
- **Fused Staff** (magus 8, *Impossible Magic* p. 21) **(read)**: staff and weapon share fundamentals (the higher of each); the staff's property runes are suppressed while fused.
- **Shifting** (GM Core p. 238) and **Verdant Weapon** (druid, *Player Core* p. 128) **(read)**: runes that can't apply to the current form are suppressed, not lost. Verdant Weapon moves runes to a new seed for free.
- **Ikons** (exemplar, *War of Immortals* p. 28) **(read)**: ikons take runes as their item type. One body or worn ikon may take runes that work like handwraps for unarmed attacks; no ikon may have both those and armor or weapon runes.
- **Reinforced Chassis** (automaton, G&G (Remastered) p. 40) **(read)**: the chassis takes armor runes as medium plate armor.
- **Handwraps of Mighty Blows** (GM Core p. 290): a property rune applies only to unarmed attacks it could apply to (#672).

Outside the boundary (Unsupported on import): Soulforger Bounding Spirit, Wild Hunter Living Weapon, Mind Smith keepsake, mythic Warshard Rune and Autonomous Arms, and Mythic Weapon/Armor Potency, which allows four property runes **(read)**.

### What the slot board needs

- The slot count stays one number per item: potency (or ABP potency), +1 for orichalcum, +1 for Rune Capacity, capped at 4 when Rune Capacity applies. Runic Keystone is a fixed 1.
- The **blessed armament** rune is a separate, named tile outside the count, marked as granted, with no Move, Upgrade or Remove. It is changed from the champion's daily-preparation choice, not bought, and it has no price or item value.
- Temporary runes (Ghostly Resonance, Maelstrom Flow, Runic Impression) are play-time effects, not item state. Leave them off the board.

## 2. Potency-scaled features under automatic bonus progression

### What the book says

ABP (GM Core p. 83, checked on AoN): "Remove all potency runes, striking runes, and resilient runes. Items that normally grant an item bonus to statistics or damage dice no longer do." Attack potency applies "to attack rolls with all weapons and unarmed attacks", and devastating attacks: "your weapon and unarmed Strikes deal two damage dice instead of one" (4th; three at 12th, four at 19th). Neither the ABP text nor any feature below says what "the value of the armor's potency rune" means under ABP **(search: no such sentence in the GM Core ABP pages, p. 83)**.

### What Foundry does

`AutomaticBonusProgression.cleanupRunes` sets `runes.potency = 0` and `runes.striking`/`runes.resilient = 0` on every weapon and armor when ABP is on **(read)**. Rule elements that read `@armor.system.runes.potency` or `@weapon.system.runes.striking` therefore get 0. Weapon damage dice, on the other hand, come from `ABP.getStrikingDice` (`weapon/document.ts` L443-L454) **(read)**. So features written as "weapon damage dice" follow ABP, while features written as "potency rune" or "striking rune" lose their bonus.

### Boundary features affected

Found by searching every remastered feat, class feature, spell, heritage, ancestry feature and action for potency, striking and resilient rune wording and rule-element paths **(search; regex, hand-checked)**.

| Feature | Source | Scales with | Under ABP in Foundry |
| --- | --- | --- | --- |
| Armor specialization effects (all four Player Core groups) | *Player Core* p. 272; granted by class features such as Armor Expertise | `1 + armor potency` (medium), `2 + potency` (heavy); chain `4/6 + potency` | potency read as 0 |
| Armor Specialist (sentinel) | *Player Core 2* p. 215 | armor specialization | 0 |
| Quietus Strikes (duskwalker) | *Player Core 2* p. 49 | 1 extra damage, 2 "if the Strike has a +3 potency rune" | never 2 |
| Disarming Intercept (guardian 6) | *Battlecry!* p. 43 | item bonus = "the value of your armor's potency rune" | 0 (it is also an item bonus, which ABP's own sentence removes) |
| Core Cannon (automaton 17) | *Guns & Gears (Remastered)* p. 43 | item bonus to energy blasts from "the highest potency rune" on handwraps or weapon | 0 |
| Eidolon (summoner) | *Impossible Magic* p. 63 | AC from the summoner's armor potency, saves from resilient | 0 (separate question: whether ABP potency reaches the eidolon) |
| Student of the Staff (magus 4) | *Impossible Magic* p. 20 | staff slots = staff's potency rune | 0 slots |
| Runic Optimization, Greater Runic Optimization (runesmith) | *Impossible Magic* p. 43 | +2/3/4 (greater +4/6/8) "with weapons bearing a striking rune" | nothing |
| Spinning Crush (gunslinger) | *Guns & Gears (Remastered)* p. 110 | 4d6, rising to 6d6/8d6/10d6 with striking, greater, major | stays 4d6 |
| Waterfowl Stance (monk 2) | *Rival Academies* p. 80 | 1d6, 2d6 with greater striking, 3d6 with major | stays 1d6 |
| Enchanting Shot (eldritch archer) | *Player Core 2* p. 199 | 2d6, 3d6 "if your weapon has a greater striking rune", 4d6 with major | the text names the rune, but Foundry reads weapon dice, so it follows ABP |
| Fused Staff (magus 8) | *Impossible Magic* p. 21 | shares the higher potency and striking rune | nothing to share |

Already fine under ABP: features worded as "weapon damage dice" (Dread Marshal Stance, Mountain Strategy, Telluric Power, exemplar ikons and others), because devastating attacks set the dice. Mountain Stance, Scaly Hide and Scales of Steel only say their item bonus stacks with armor potency on explorer's clothing, so ABP changes nothing for them.

### Recommendation (owner decision)

Treat ABP attack potency as the weapon's potency value, ABP defense potency as the armor's potency value, ABP save potency as the resilient value, and devastating attacks as the striking rank, wherever a feature reads them. The editor already sets slots = ABP potency, and ABP's stated aim is to replace item bonuses with innate ones (GM Core p. 83), so reading 0 would quietly nerf armor specialization and runesmiths. This deliberately differs from Foundry. The breakdowns should say "ABP potency" where the number comes from.

## 3. Material and level limits

### Precious material grades cap rune levels

"Low-grade items can be used in the creation of magic items of up to 8th level, and they can hold runes of up to 8th level. Standard-grade items can be used to create magic items of up to 15th level and can hold runes of up to 15th level. High-grade items use the purest form of the precious material, and can be used to Craft magic items of any level holding any runes. Using purer forms of common materials is so relatively inexpensive that the Price is included in any magic item." *(GM Core p. 253, Crafting with Precious Materials, checked on AoN)*. Raising an item's grade is a Craft upgrade that costs the Price difference (same page).

- GM Core weapon materials and grades (p. 240, checked on AoN): adamantine, dawnsilver and duskwood in standard (11) and high (17); cold iron and silver in low (2), standard (10) and high (16); orichalcum high only (18). Armor (p. 228): adamantine, dawnsilver and duskwood standard (12) and high (19); cold iron low (5), standard (11) and high (18); orichalcum high (20); silver armor is not in GM Core. Shields: p. 233.
- What a low-grade item can't take: +2 or +3 weapon potency (10, 16), greater or major striking (12, 19), +2 or +3 armor potency (11, 18), greater or major resilient (14, 20), and property runes above 8th. Standard grade can't take +3 potency (16, 18), major striking (19), major resilient (20), or property runes above 15th.
- Common materials have no cap.
- Foundry does not enforce this: no grade check in `runes.ts` or `materials.ts` **(search)**. Pathbuilder: **unverified**.
- Recommendation: treat it as an eligibility reason in the picker ("Low-grade cold iron: runes up to 8th level"), hidden behind Show ineligible like the other reasons, plus a warning on imported items that break it.

### Other GM Core limits to check or warn about

| Rule | Source | Editor |
| --- | --- | --- |
| One fundamental of each type; etching a stronger one upgrades it | GM Core p. 225 | already modelled (one tile per fundamental) |
| Usage line decides where a rune goes; transferring to an item that can't take it is an automatic critical failure | GM Core pp. 224-225 | already modelled (usage reasons) |
| Shields: reinforcing only. Specific items: no property runes. Explorer's clothing: no category-restricted runes | GM Core pp. 224-225 | already modelled (specific items warn) |
| Runed armor gains the invested trait; at most 10 invested items a day | GM Core pp. 224, 219 | **new**: count runed armor toward the 10 and warn past it |
| Uncommon and rare runes need access; rare runes can't normally be bought | GM Core p. 223 (Item Rarity) | already a picker reason |
| Holy and Unholy can't share a weapon | item Usage lines (#672) | usage reason |
| Crafting: the item must be your level or lower, 9th+ needs master and 17th+ legendary in Crafting, plus formulas | *Player Core* p. 237; GM Core p. 223 | not applied: the owner chose no Craft option and no crafting checks (#673) |
| Buying above your level | no rule. GM Core p. 48 leaves what can be bought to the GM | the picker's level reason is a convenience, not a rule |
| Removing a rune | **no book process** **(search)**. The book way is to transfer it to a runestone (3 gp plus 10% of the rune's Price, 1 day) and sell or keep the stone | the prototype's "Remove" is a house shortcut. Fine, but don't describe it as a rules action |
| Specific items: fundamentals can be added or improved | GM Core p. 225 | allow fundamental upgrades on specific items |

## 4. Prices

### Upgrade costs the price difference: confirmed

"You can also upgrade an item or rune to a stronger version... The cost for this upgrade is the full difference in Price between the items, and the Crafting check uses a DC for the item's new level. You don't have to upgrade step by step either" *(GM Core p. 223, Multiple Types, checked on AoN)*. Property runes upgrade "in the same way you would upgrade a fundamental rune" (p. 225). Tables 11-6 and 11-7 (p. 224) list 65 / 900 / 1,000 / 8,000 / 30,000 gp for the weapon steps and 340 / 900 / 3,100 / 19,500 / 46,000 gp for the armor steps, each equal to the price difference. The book frames this as Crafting cost; using it as the buy price for an upgrade is consistent with "buy at Price" **(inferred)**.

### Item value: correct the base-price part

The prototype's `itemValue` (`runeRules.js` L83-L103) adds the base item's price to every rune's. GM Core doesn't:

- "A magic weapon is a weapon etched with only fundamental runes... The Prices here are for all types of weapons. You don't need to adjust the Price from a club to a greataxe or the like. These weapons are made of standard materials" *(GM Core p. 240)*: +1 is 35 gp, the rune's own Price, and +1 striking is 100 gp = 35 + 65. Magic armor says the same for "leather armor to full plate" *(p. 229)*: +1 is 160 gp, +1 resilient 500 = 160 + 340.
- Precious-material weapons and armor have their own Price per grade (plus a per-Bulk amount) in place of the base item's (pp. 228, 240).
- Runestone: "The Price listed is for an empty stone; a stone holding a rune adds the Price of the rune" *(p. 269)*: here the book does add.
- No GM Core sentence states the property-rune case. Summing the runes is the only reading consistent with transfers, swaps and the upgrade tables **(inferred)**.

Foundry's `computePrice` (`physical/helpers.ts` L17-L49) **(read)** matches this reading. It drops the base price once an item has runes or a precious material, prices it at material value + the sum of rune prices, keeps the base price if that is higher, then adds a shield's reinforcing rune on top of the shield's own price. Specific items keep their listed price.

**Rule to use** for an item that is not specific:

- weapon or armor: `value = max(base price, material price + Σ rune prices)`, counting every etched rune (fundamental, property, dormant, not counted), except fundamentals ABP set aside;
- shield: `value = shield price (or precious-material shield price) + reinforcing rune price`;
- runestone: `3 gp + the rune's price`;
- specific item: its listed price, plus the price difference of any fundamental added or upgraded beyond its built-in runes **(inferred; Foundry ignores the upgrade)**;
- orichalcum Quickstrike: the half Price paid **(inferred from the p. 240 text)**.

**Level**: "The level of an item with runes etched onto it is equal to the highest level among the base item and all runes etched on it" *(GM Core p. 224)*: confirmed. For a precious-material item the base item's level is its grade's level (cold iron low 2, standard 10, high 16), and Foundry takes that maximum too (`helpers.ts` L61) **(read)**.

**Selling**: "they can sell it for half its Price" *(GM Core p. 222; Player Core p. 441)*: confirmed.

The difference is small for most gear (a longsword is 1 gp, full plate 30 gp), but it shows on every runed item's value and sell price.

## 5. Runesmith Dedication

| Fact | Value | Source |
| --- | --- | --- |
| Book | *Pathfinder Impossible Magic*, p. 90 | Foundry `publication.title` **(read)**; page checked on AoN |
| Licence | **ORC**, `remaster: true` | Foundry `feats/archetype/runesmith/level-2/runesmith-dedication.json` **(read)** |
| Traits, level, rarity | archetype, dedication, multiclass; feat 2; common; prerequisite Intelligence +2 | same |
| What it grants | trained in runesmith class DC and Crafting; a runic repertoire of two 1st-level runesmith runes; etch runesmith runes (sustain 1, 2 at 9th, 3 at 17th; oldest fades); Solitary Invocation | same |
| Follow-ups | Basic Rune Magic (4, a 1st- or 2nd-level runesmith feat), Advanced Rune Magic (6, repeatable, runesmith level = half character level), Tracing Studies (6, Trace Rune), Expanded Repertoire (10), Runic Expertise (12), Greater Expanded Repertoire (18) | Foundry `feats/archetype/runesmith/` **(read)** |

**Does it touch etched property runes?** No, not directly. The runesmith's runes are a separate system: they go on creatures and objects, are invoked, and use their own levels (class feature Runes, *Impossible Magic* p. 43) **(read)**. The class features that touch item runes are Runic Crafter (Magical Crafting plus fundamental-rune formulas) and Runic Optimization (damage by striking rank). Both belong to the class and are not granted by the dedication **(read)**. The one indirect path: Advanced Rune Magic can take **Ghostly Resonance** (runesmith 4) once the character is 8th level, granting ghost touch outside the slot count (section 1). Of the 53 runesmith class feats, only Ghostly Resonance mentions property runes **(search)**.

**Boundary facts for the owner.** The boundary (`src/features/critcrafter/CONTEXT.md`) is Player Core 1 and 2, GM Core variant rules, and every remastered class (features, class feats, focus spells) and ancestry wherever published. Multiclass dedications are archetype feats, not class feats. The Player Core books' dedications come in with their books (16 of them **(read)**). The widened books hold 12 more, all `remaster: true` and ORC except Kineticist (OGL): Commander, Guardian (Battlecry!); Psychic, Thaumaturge (Dark Archive Remastered); Gunslinger, Inventor (Guns & Gears); Necromancer, Runesmith, Summoner (Impossible Magic); Animist, Exemplar (War of Immortals); Kineticist (Rage of Elements). Magus Dedication in Foundry is still the legacy Secrets of Magic entry (OGL). Whatever is decided for Runesmith Dedication should apply to all of them. If they are in, the runesmith rune list #671 already plans to author covers it, and nothing rune-editor-specific changes beyond Ghostly Resonance.

## Owner decisions

1. **ABP and potency-scaled features**: read ABP potency and devastating attacks as the rune values (recommended), or follow Foundry (0)?
2. **Runesmith Dedication**, and with it every widened-book multiclass dedication: in the boundary or Unsupported?
3. **Orichalcum slot** (minor): potency + 1 at every potency (Foundry, recommended) or only a 4th slot at +3?
4. **Rune Capacity on a +0 innovation** (minor): 1 slot by the wording, or none until it has a potency rune?

## Open questions

- Pathbuilder's handling of material grades, orichalcum and Rune Capacity is **unverified**; no committed export has them.
- Whether ABP's potency reaches an eidolon's AC and saves (summoner) is a summoner question, outside this ticket.
- Class archetypes (Runelord) and the boundary: not decided here.
