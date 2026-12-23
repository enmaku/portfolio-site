# Rune rules the desktop editor must model, and where each comes from

Research for wayfinder ticket #672 (map #639, CritCrafter Desktop). Date: 2026-12-23. Builds on #655 (`research/foundry-rule-element-coverage`), #658 (`research/foundry-rules-table-locations`), #671 (`research/widened-boundary-coverage`), #646 / #657 (export shape, data model) and the Gear decision #668 (the Runes menu entry is a placeholder; rune UI is #673).

## Sources and method

- **Foundry pf2e** at the pinned commit `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (2026-11-22), the same commit as the ingest and #655/#658. Code (`src/`) was read from a sparse, read-only fetch in a scratchpad; pack JSON from the local `packs/` checkout at the same commit. Nothing was run from either. Paths below are repo-relative; line numbers apply to that commit only.
- **Paizo text** as Foundry carries it: per-entry descriptions in `packs/pf2e/equipment/*.json`, all tagged `license: ORC, remaster: true, title: Pathfinder GM Core` for the 73 boundary runes. These are the book's words, so book claims below cite the item (and the GM Core page where known).
- **Archives of Nethys as an oracle only.** I used it to check general rune rules that no Foundry entry carries (property-rune slots, transferring, dormant runes, investiture, upgrade tables) and to find the GM Core page numbers. Those are marked *(GM Core p. N, checked on AoN)*. They must be authored from the book, not copied from AoN; the page numbers tell the author where to look.
- **Pathbuilder**: no new probes. Existing committed exports in `docs/critcrafter/fixtures/pathbuilder-exports/` and the reverse-engineering notes in `~/code/pathbuilder-clone/docs/03-character-model.md` (export shape only, no rules data used).
- Marks: **(read)** read in the source this session; **(measured)** computed from pack JSON; **(search)** a negative result from `rg`; **(unverified)** not confirmed.

## Short answer

1. **Fundamental runes** (weapon potency +1..+3, striking/greater/major, armor potency +1..+3, resilient/greater/major, shield reinforcing minor..supreme) are fully tabulated in Foundry code (`src/module/item/physical/runes.ts` L191-L443): level, price, bonus, dice, hardness/HP increase and caps. They drive attack, damage dice, AC, saves and shield hardness/HP/BT. Mythic rank-4 rows are outside the boundary.
2. **Property-rune slots = the potency rune's value** (GM Core p. 224). Shields take no property runes, only reinforcing (GM Core p. 224). Specific magic items can't gain property runes but can have fundamentals added or upgraded (GM Core p. 225). Duplicate runes: only the highest-level etching of the same rune applies (GM Core p. 225); Energy-Resistant is the explicit exception (one per damage type, item text).
3. **Runes without a slot go dormant, they are not destroyed** (GM Core p. 225, transferring). Foundry instead truncates the list (`armor/document.ts` L104-L106, `weapon/document.ts` L440): the editor must not copy that; it keeps dormant runes and shows them.
4. **Usage restricts where a rune goes** (melee only, thrown, slashing, light armor, not with the opposed holy/unholy rune, and so on). Foundry carries it as the item's `system.usage` value on every rune entry (21 distinct `etched-onto-*` values; 13 used by the 73 GM Core runes). Foundry does not enforce it in code (**search**: labels only, `src/scripts/config/usage.ts` L205-L228) and two keys are named backwards (below). Putting a rune where it can't go is an automatic critical failure on the transfer check (GM Core p. 225).
5. **Etching** is the Craft activity (formula, magic-item crafting, Craft requirements such as "expert in Crafting" on potency runes, one rune at a time, no effect until done; price = rune price). **Upgrading** costs the price difference, DC of the new level (GM Core p. 223). **Transferring or swapping** costs 10% of the rune's price (free from a runestone), takes 1 day, DC by the rune's item level, swaps only fundamental-for-fundamental or property-for-property (GM Core p. 225). An item's level becomes the highest of the base item and its runes (GM Core p. 224). Armor with any rune gains the invested trait and must be invested (GM Core p. 224). None of these process rules exist in Foundry; they are hand-authored rules (most are costs and times the editor shows, not computes on the sheet).
6. **Automatic Bonus Progression** (GM Core p. 83) removes potency, striking and resilient runes and gives level-based potency bonuses plus devastating attacks, skill potency and attribute apex. Foundry implements attack, defense, perception, save and striking-dice schedules (`src/module/actor/character/automatic-bonus-progression.ts`) but **not skill potency or attribute apex**. **GM Core says nothing about property-rune slots under ABP**; Foundry offers two settings, "Allow Property Runes" (slots = ABP attack or defense potency) and "Disallow Property Runes" (strips them). The editor needs an owner decision here.
7. **Class and feat interactions inside the boundary**: champion blessed armament grants a property rune that needs no slot (and Blessed Shield grants a reinforcing rune by level); inventor Rune Capacity adds a slot and Runic Keystone lets an innovation hold one; automaton Reinforced Chassis and exemplar ikons take armor or handwraps runes; summoner eidolons use the summoner's armor and handwraps runes; magus Fused Staff shares fundamentals and suppresses the staff's property runes; Student of the Staff and Raise a Tome store runes in a spellbook; druid Verdant Weapon carries runes between seeds; armor specialization resistance is `1 + potency rune value`. The **runesmith's runes are a separate system** (repertoire, etched and traced runes on creatures and objects, invocations) that has no entries in the packs (#671) and must be hand-authored whole.
8. **Foundry vs hand-authored**: Foundry has the fundamental numbers, ABP schedules, rune levels, prices, traits, usage, and structured extra damage dice for 33 weapon property runes. Hand-author: armor property rune numbers (resistance, item bonuses, Bulk and Strength changes), the general rune rules (slots, dormancy, duplicates, etching, transfer, upgrade, investiture), ABP skill potency and attribute apex, the ABP-slot decision, a remaster-name-to-Foundry-slug alias table (Foundry code still uses legacy slugs for some remastered runes), class interactions and the runesmith rune list.
9. **Pathbuilder export**: weapons carry `pot` (0-3), `str` (striking, string), `runes` (array of property-rune display names), `mat`, `grade`, `extraDamage`, `increasedDice`; armor and shields carry `pot`, `res` (resilient, string), `runes`, `mat`, `grade`, `worn`. Resilient shows again as `Item Bonus` on the three saves in `mods`; armor potency is folded into `acTotal.acItemBonus`. Seen in a real export: `res: "resilient"`, `runes: ["Raiment"]`, `["Merciful"]`. **Not seen** in any committed export: a non-empty `str`, a reinforcing rune on a shield, Energy-Resistant's chosen type, handwraps, ABP. There is no ABP or variant flag in the export at all.

## 1. Fundamental runes

All numbers **(read)** in `src/module/item/physical/runes.ts`; the meaning sentences **(read)** in the GM Core rune entries in `packs/pf2e/equipment/`.

| Rune | Levels | Prices (gp) | Effect | Foundry location |
| --- | --- | --- | --- | --- |
| Weapon potency +1/+2/+3 | 2 / 10 / 16 | 35 / 935 / 8,935 | item bonus to attack = value; property slots = value | L273-L310 |
| Striking / greater / major | 4 / 12 / 19 | 65 / 1,065 / 31,065 | weapon damage dice 2 / 3 / 4 | L311-L346; dice applied `item/weapon/document.ts` L449-L456 |
| Armor potency +1/+2/+3 | 5 / 11 / 18 | 160 / 1,060 / 20,560 | item bonus to AC +value; property slots = value | L191-L227; applied `armor/document.ts` L146 (only when invested) |
| Resilient / greater / major | 8 / 14 / 20 | 340 / 3,440 / 49,440 | item bonus to all saves +1/+2/+3 | L228-L262 |
| Reinforcing minor, lesser, moderate, greater, major, supreme | 4 / 7 / 10 / 13 / 16 / 19 | 75 / 300 / 900 / 2,500 / 8,000 / 32,000 | Hardness +3/+3/+3/+5/+5/+7 (max 8/10/13/15/17/20), HP +44/+52/+64/+80/+84/+108 (max 64/80/104/120/136/160); BT rises with HP (item text: "BT increases by 22 (maximum ... 32 BT)" for minor) | L352-L443 |

- Upgrading a fundamental costs the price difference (item text on Weapon Potency (+1) and Striking; GM Core p. 223 for the general rule). The GM Core upgrade tables (p. 224, checked on AoN) list 65 / 900 / 1,000 / 8,000 / 30,000 gp for the weapon steps and 340 / 900 / 3,100 / 19,500 / 46,000 for the armor steps, which equal Foundry's price differences.
- "An item can have only one fundamental rune of each type" and etching a stronger one upgrades it (GM Core p. 225, checked on AoN).
- Potency runes have the Craft requirement "You are an expert in Crafting" (item text, read).
- Reinforcing BT is in the item text only, not in Foundry's table (Foundry derives BT as half HP elsewhere; **unverified** whether that matches every row).
- Foundry also has rank-4 "mythic" rows (level 20, 70,000 gp, `traits: ["mythic"]`); mythic is outside the boundary, so ignore them.
- Armor potency counts only when the armor is invested: "If a suit of armor has any runes, it has the invested trait" (GM Core p. 224, checked on AoN). Foundry matches (`armor/document.ts` L118-L131 adds `invested`; L146 adds potency to AC only if `isInvested`). The invested armor counts against the investment limit (**unverified**: the AoN page did not say; check the book's Investing rules).

## 2. Property runes

### What is in the boundary

73 GM Core rune entries **(measured)**: 12 fundamental, 6 reinforcing, 55 property (35 weapon, 20 armor counting each tier as one entry). Usage values on those 73: `etched-onto-a-weapon` 29, `etched-onto-armor` 19, `etched-onto-a-shield` 6, `etched-onto-melee-weapon` 5, `etched-onto-lm-nonmetal-armor` 3, `etched-onto-light-armor` 2, `etched-onto-med-heavy-armor` 2, `etched-onto-piercing-or-slashing-melee-weapon` 2, and one each of `-bludgeoning-weapon`, `-slashing-melee-weapon`, `-thrown-weapon`, `-weapon-wo-holy-rune`, `-weapon-wo-unholy-rune`.

Other books' runes (Treasure Vault (Remastered) 26, Impossible Magic 20, Lost Omens titles, Rage of Elements and so on) are outside the boundary: per #665 only classes and ancestries from those books are in. They arrive on imports (the committed `many-pets-oracle.json` has Treasure Vault's Merciful and Pacifying) and must round-trip as Unsupported entries.

### Rules

- **Slots**: "The number of property runes a weapon or armor can have is equal to the value of its potency rune." Striking and resilient don't count (GM Core p. 224, checked on AoN; also in each potency rune's text: "the weapon can be etched with one property rune", read).
- **Shields**: "A shield can't have property runes, only a reinforcing rune" (GM Core p. 224, checked on AoN).
- **Explorer's clothing** takes armor runes but not runes that need light, medium or heavy armor (GM Core p. 224, checked on AoN).
- **Specific magic items** "can't gain property runes", but fundamentals can be added or improved (GM Core p. 225, checked on AoN). In Foundry 44 boundary weapons and armor carry built-in `system.runes` **(measured)** (for example Searing Blade `potency 2, striking 2, property [flaming]`). Note: the export above shows Pathbuilder letting a user put Ready on a Wasp Guard (a specific armor); warn-and-allow covers that.
- **Duplicates**: "If a suit of armor or a weapon has multiple etchings of the same rune, only the highest-level one applies" (GM Core p. 225, checked on AoN). Exception in the Energy-Resistant text (read): several may be etched, each to a different damage type, and each applies. Foundry's `prunePropertyRunes` (`runes.ts` L38-L49) drops a rune when its greater, major or true version is present and treats each energy type as a separate slug, which matches.
- **Dormant runes**: transferring a potency rune can leave property runes on an item that can't use them; "These property runes go dormant until transferred to an item with the necessary potency rune" or one is etched (GM Core p. 225, checked on AoN). So a rune without a slot stays on the item, inactive. The user picks which are active only implicitly (**unverified** whether the book says which of several runes go dormant; the editor needs a rule, for example "the most recently added are dormant" or "the user chooses").
- **Upgrading a property rune** to a higher tier works like upgrading a fundamental (GM Core p. 225, checked on AoN).
- **Usage restrictions** come from each rune's Usage line. Handwraps apply property runes only when they could apply to the unarmed attack used (Handwraps of Mighty Blows text, read).
- **Opposed runes**: Holy needs a weapon without an unholy rune and vice versa. Foundry's usage keys are swapped relative to their labels: Holy has `etched-onto-weapon-wo-holy-rune`, whose label is "...WOUnholyRune" (`usage.ts` L225-L226). Read the label, not the key.
- **Craft requirements** such as "You are holy" (Holy) or "Supply a casting of ..." are etching requirements, not wearing requirements; but Holy and Unholy also impose Enfeebled 2 on a wielder of the opposed sanctification (item text).
- **Orichalcum**: Foundry adds a slot for an orichalcum weapon or armor (`runes.ts` L24-L35). The GM Core orichalcum entries Foundry carries do not say so (read: chunk, ingot, Sky Hammer), and no orichalcum weapon or armor base item is in the boundary **(search)**. Treat as **unverified** for the remaster; the only boundary text that relies on a fourth slot is inventor Rune Capacity ("to a maximum of four property runes with a +3 potency armor").
- **Precious-material grades** limiting rune levels: not found in the AoN-checked rune rules **(search)**; **unverified** whether GM Core's materials section still limits runes by grade.

### What property runes change on the sheet

From the 55 GM Core property-rune texts (read). Everything not listed is prose or an activation for the sheet.

| Effect | Runes | In Foundry code? |
| --- | --- | --- |
| Extra damage dice on Strikes | Flaming, Frost, Shock, Thundering, Corrosive (1d6 each), Decaying (1d4 void), Astral (1d6 spirit), Brilliant (1d4 fire, plus situational), Wounding (1d6 persistent bleed), Holy / Unholy (1d4 spirit, 2d4 against the opposed), Vitalizing (1d6 / 2d6 persistent vitality against undead), and their greater versions (same dice; crit riders grow) | Yes: `damage.additional` on 33 weapon slugs **(measured)** with predicates; crit notes as `notes` |
| Splash damage equal to weapon dice | Shockwave | Yes |
| Critical on 19 | Keen | No structured field (note only) **(unverified)** |
| Resistance | Energy-Resistant 5, Greater 10, to a crafter-chosen type | **No** (`ARMOR_PROPERTY_RUNES` holds level, price, rarity, traits only, `runes.ts` L445-L1030) |
| Item bonus to a skill | Shadow +1/+2/+3 Stealth; Slick +1/+2/+3 Acrobatics to Escape and Squeeze | **No** |
| Status bonus to saves | Antimagic +1 against magical effects (situational) | **No** |
| Armor Bulk +1 and Strength requirement +1 | Fortification, Greater Fortification | **No** |
| Faster donning | Ready, Greater Ready | No (prose) |
| Quickened (restricted to Strikes with the weapon) | Quickstrike | No |
| Gains a trait | Holy, Unholy (Strikes gain holy / unholy); Astral and Ghost Touch (ghost touch effects) | Holy/Unholy via `strikeAdjustments` |

So the hand-authored property-rune numbers are small: about 10 armor rune tiers with a number (Energy-Resistant 2, Shadow 3, Slick 3, Fortification 2, plus Antimagic as a listed situational line), and the Keen and Quickstrike lines if the sheet shows them. This is lower than #655's 20 to 30 estimate because the weapon dice are already structured in code.

### Foundry slugs are not remaster names

Foundry's code keys use legacy slugs for some remastered runes **(read)**: Vitalizing is `disrupting`/`greaterDisrupting`, Quickstrike is `speed`, Spell Reservoir is `spellStoring` (**unverified** match), and Energy-Resistant is four per-type slugs (`acidResistant`, `greaterFireResistant` and so on). Animated and Forgefather's Seal have no code entry **(search)**. The editor should key runes by the pack entry (stable content id per #657) and keep a small alias table to Foundry code slugs and to Pathbuilder display names.

## 3. Etching, transferring, upgrading: costs and times

None of this is in Foundry code or rule elements **(search)**; it is book text (GM Core pp. 223-225, checked on AoN) and must be authored with citations.

| Action | Requirement | Price | Time | Check |
| --- | --- | --- | --- | --- |
| Etch a rune | Craft activity; the rune's formula (priced as an item formula of the rune's level); able to craft magic items (Magical Crafting); item in your possession; the rune's Craft requirements | the rune's Price | as Craft (4 days minimum, more days lower the cost) | Crafting at the rune's level DC |
| Upgrade a rune | as Craft; formula rules below | difference in Price | as Craft | DC of the new level |
| Transfer one rune or swap a pair | able to craft magic items | 10% of the rune's Price (higher of the two when swapping); free from a runestone | 1 day (extra days give the usual discount) | DC by the transferred rune's item level (higher of the two) |
| Transfer to an item that can't take it | — | — | — | automatic critical failure |
| Runestone | GM Core item, level 1, 3 gp empty; one rune per stone; destroyed when the rune leaves (item text, read) | stone + rune Price | | |

- One rune at a time; the rune has no effect until the Craft activity is complete (GM Core p. 225).
- Formula conflict to check in the book: the Weapon Potency and Striking entries say "You must have the formula of the stronger rune" to upgrade (item text, read), while the general upgrading rule says a formula for a lower version covers a higher one, with exceptions (GM Core p. 223, as summarised by AoN; **unverified**).
- Doubling Rings (GM Core) replicate fundamentals from the gold-ring weapon onto the iron-ring weapon and suppress the latter's; Handwraps of Mighty Blows take weapon runes for unarmed attacks and are treated as brawling-group melee weapons for runes (item text, read).
- The runesmith's Runic Crafter grants Magical Crafting and the fundamental rune formulas at their levels, plus a property-rune formula at 4th and every 2 levels (Impossible Magic class feature, read). This touches the export's `formula` list.

For the editor this is mostly bookkeeping: whether it charges coins and logs days is a UI decision (#673); the rules only fix the numbers.

## 4. Automatic Bonus Progression

GM Core p. 83 (checked on AoN; Table 4-11 levels below match Foundry where Foundry has them).

| Bonus | Levels | Foundry |
| --- | --- | --- |
| Attack potency +1/+2/+3 (attack rolls with all weapons and unarmed) | 2 / 10 / 16 | `getAttackPotency` L137-L139 |
| Devastating attacks: 2 / 3 / 4 weapon damage dice | 4 / 12 / 19 | `getStrikingDice` L20-L22 (extra dice 1/2/3) |
| Defense potency +1/+2/+3 to AC | 5 / 11 / 18 | `getDefensePotency` L141-L143 |
| Perception potency +1/+2/+3 | 7 / 13 / 19 | `abpValues` L145-L170 |
| Save potency +1/+2/+3 | 8 / 14 / 20 | `abpValues` |
| Skill potency: one skill +1 at 3; two at 6; +2/+1 at 9; ...; at 20 two +3, two +2, two +1; retrain one assignment in 1 week | 3, 6, 9, 13, 15, 17, 20 | **missing** (Foundry's setting hint says "Skill potency must currently be managed manually") |
| Attribute apex: one attribute +1 or to +4, whichever is higher | 17 | **missing** |

- The bonuses are a new **potency** bonus type. "Remove all potency runes, striking runes, and resilient runes"; "Items that normally grant an item bonus to statistics or damage dice no longer do"; apex items don't raise attributes; reinforcing runes may be removed with shields upgraded automatically (GM Core p. 83). Foundry suppresses non-negative item-type FlatModifiers from equipment (`suppressRuleElement` L133-L135) and zeroes the runes (`cleanupRunes` L112-L127).
- **Property runes under ABP**: GM Core's ABP text has no sentence about property runes or slots (checked on AoN; it mentions only that eliminating runes entirely loses runes like flaming or holy). Foundry's `getPropertyRuneSlots` uses ABP attack or defense potency as the slot count when ABP is on, under the "ABP: Allow Property Runes" setting; "ABP: Disallow Property Runes" (internally `ABPRulesAsWritten`) clears them (`variant-rules.ts` L60-L70, `static/lang/en.json` L4132-L4134). This is the one rune rule that needs an owner decision; recommend Foundry's "allow, slots = ABP potency" as the default, since without it ABP characters lose every property rune.
- Specialization effects that scale with the potency rune (armor specialization resistance `1 + potency`, Quietus Strikes) read 0 under ABP in Foundry because the rune is zeroed. **Unverified** whether GM Core intends ABP potency to count; flag for the variant-rules ticket (#674).
- The Settings panel already has the ABP toggle (#668); the skill-potency picks are new per-level choices in the planner (they belong with #674/#675).

## 5. Runes from classes, feats and other rule changers

Searched every remastered feat, class feature, heritage, ancestry feature, action and spell for rune mentions **(measured; regex, not hand-audited)**. In the boundary (Player Core 1 and 2, GM Core, and the classes and ancestries of the widened books):

| Entry | Source | Rune rule | Foundry rules? |
| --- | --- | --- | --- |
| Blessed Armament / Blessing of the Devoted | Player Core 2 champion | Grants one property rune from a list (Fearsome, Ghost Touch, Returning, Shifting, Vitalizing) that "doesn't count toward the weapon's number of property runes" and works at maximum runes; changed in daily preparations. Blessed Shield gives the reinforcing rune for the level (minor 3, lesser 7, moderate 10, greater 13, major 16, supreme 19), or +1 Hardness if already there | ChoiceSet/GrantItem only; no rune effect |
| Radiant Armament (10), Armament Paragon (20) | Player Core 2 champion | Add Astral, Brilliant, Holy/Unholy, then Animated, Greater Fearsome, Grievous, Keen, Greater Vitalizing to the list | none |
| Armor Expertise (class feature), Armor Specialist (sentinel) | Player Core 1, 2 | Armor specialization resistance `1 + armor potency rune` | Resistance rule elements reading `@armor.system.runes.potency` |
| Quietus Strikes | Player Core 2 (duskwalker) | Extra damage 2 instead of 1 with a +3 potency rune | FlatModifier reading `runes.potency` |
| Enchanting Shot | Player Core 2 (eldritch archer) | Damage dice by striking rank | DamageDice reading weapon dice |
| Mountain Stance; Scaly Hide | Player Core 2 | Item bonus to AC stacks with armor potency on explorer's clothing, mystic armor, bands of force | rule elements |
| Verdant Weapon | Player Core 1 druid | Runes carry between seeds at no cost; inapplicable ones suppressed | ItemAlteration |
| Ghostly Weapon (spell) | Player Core 1 | Gives Ghost Touch effects | none |
| Rune Capacity, Runic Keystone (Revolutionary Innovation) | Guns & Gears inventor | One more property rune on the innovation; a non-weapon, non-armor innovation can hold a property rune | none |
| Armor and Weapon Innovation | Guns & Gears inventor | Take runes as ordinary armor or weapons | — |
| Reinforced Chassis | Guns & Gears automaton | Chassis takes armor runes as medium plate armor | ItemAlteration |
| Divine Spark and Ikons | War of Immortals exemplar | Ikons take runes as their item type; one body or worn ikon may take handwraps-style runes, and no ikon may have both | none |
| Haft Striker Stance | War of Immortals (shared class feat) | The haft shares the main weapon's fundamental runes | none |
| Eidolon | Impossible Magic summoner | Eidolon uses the summoner's armor potency and resilient (or bands of force) and the handwraps' fundamental and property runes, or an invested magic weapon's | GrantItem only (the viewer already does part of this, `functions/critcrafter/pets/eidolon.js` `gearOf`) |
| Fused Staff (8), Student of the Staff (4), Raise a Tome (1) | Impossible Magic magus | Staff and weapon share fundamentals (higher of each), staff property runes suppressed; property runes and reinforcing runes inscribed into the spellbook by the transfer process, imparted to a prepared staff up to its potency limit | partial |
| Runic Optimization (7), Greater Runic Optimization | Impossible Magic runesmith | +2/+3/+4 damage by striking rank | FlatModifier `min(1+@weapon.system.runes.striking,4)` |
| Runesmith Runes, Runic Repertoire, Runic Crafter | Impossible Magic runesmith | Separate rune system (below) | GrantItem only |
| Disarming Intercept | Battlecry! guardian | Item bonus to Athletics = armor potency value | FlatModifier |

**The runesmith's runes are not property runes.** Runesmith runes are known in a runic repertoire (4 at level 1 rising to 12 at 17, from a 20-row table in the Runic Repertoire description), applied by etching (up to a maximum of 2 rising to 6, during daily preparations or 10 minutes; the oldest fades past the maximum) or tracing (an action), and invoked for an effect. They target creatures and objects, have their own levels and traits, and live as table state plus repertoire choices, not as item runes. #671 found no rune entries in any pack **(search, confirmed here: the only runesmith actions are Trace Rune, Invoke Rune and Solitary Invocation)**. The whole list (names, levels, etched and invoked effects) is hand-authored from Impossible Magic.

Not in the boundary but showing the same shape (Unsupported if imported): Mind Smith, Runelord, Battle Harbinger, Rivethun and similar archetype feats from the widened books, and the Runesmith Dedication archetype (whether multiclass dedications of a boundary class count as "the class" is a boundary question for the map, not decided here).

Rule elements reach rune state through `@weapon.system.runes.*`, `@armor.system.runes.*` and roll options such as `item:rune:property:ghost-touch` (24 non-bestiary entries reference them, **measured**). The engine's item model therefore needs Foundry-shaped rune fields (potency, striking, resilient, reinforcing, property slugs) so those rule elements run unchanged.

## 6. How Pathbuilder's export records runes

From the committed exports (read) and `pathbuilder-clone/docs/03-character-model.md` §5 (the saved-character shape: `potency`, `itemStriking`, `itemResilient`, `listPropertyRunes`, `material`, `improvementLevel`).

| Export field | Meaning | Evidence |
| --- | --- | --- |
| `weapons[].pot` | weapon potency 0-3 | `many-pets-oracle.json` +1 sword cane `pot: 1`, `taraan-skyseeker.json` Wordreaper `pot: 1` |
| `weapons[].str` | striking rune as a string | always `""` in every committed export; the viewer assumes `striking` / `greaterStriking` / `majorStriking` (`functions/critcrafter/derived/gear.js` L14) **(unverified)** |
| `weapons[].runes` | property runes as display names | `["Merciful"]`, `["Pacifying"]` |
| `weapons[].display` | full display name with runes | `"+1 Merciful Exquisite Sword Cane"` |
| `weapons[].mat`, `grade` | material, SF2e grade | `null`, `""` everywhere |
| `weapons[].extraDamage`, `increasedDice` | extra damage strings, dice change | always `[]`, `false` **(unverified meaning)** |
| `weapons[].attack` | full attack including potency | Wordreaper `7` includes `pot 1` (#646 inventory) |
| `armor[].pot`, `res` | armor potency, resilient string | `pot: 1, res: "resilient"` on `+1 Armor Resilient Raiment Explorer's Clothing` |
| `armor[].runes` | property runes | `["Raiment"]`, `["Ready"]` |
| `armor[].name` vs `display` | base item vs specific item | `name: "Explorer's Clothing", display: "Wasp Guard"` |
| `armor[]` with `prof: "shield"` | shields share the array | Caster's Targe; no reinforcing field seen **(unverified)** |
| `acTotal.acItemBonus` | armor potency already folded in | `acItemBonus: 1` with `pot: 1` |
| `mods.Fortitude/Reflex/Will["Item Bonus"]` | resilient rune bonus | `1` each with `res: "resilient"` |

- No ABP or other variant flag is exported (no such key in any of the 26 committed exports, **measured**; Pathbuilder's save has `abp`, per `03-character-model.md` §2.2). An ABP character's export therefore can't be told apart from a runeless one except by the numbers (**unverified**: no ABP export exists).
- For round-trip: write `pot`, `str`, `res` from the fundamental runes (0 and `""` under ABP, **unverified** that Pathbuilder does the same), `runes` as Pathbuilder display names (alias table), `display` composed the same way, and fold potency and resilient into `attack`, `acItemBonus` and save `mods` as Pathbuilder does. On import, unknown rune names stay as Unsupported strings on the item (#657).
- Still-wanted captures (the fixtures README already lists "runes on gear"): a weapon with striking and greater striking, handwraps with runes, a shield with a reinforcing rune, Energy-Resistant with a type, a weapon at maximum runes plus one, and an ABP character. One throwaway character covers all of them.

## Foundry vs hand-authored, in one table

| Fact | Foundry | Hand-author from the book |
| --- | --- | --- |
| Fundamental rune levels, prices, bonuses, dice, reinforcing hardness/HP | code (`runes.ts`) | reinforcing BT check; cite the book as primary (Foundry's tables carry AoN URL comments, #658) |
| Property rune level, price, rarity, traits, usage | code and pack | — |
| Weapon property rune damage dice and crit notes | code (33 slugs) | — |
| Armor property rune numbers | none | Energy-Resistant, Shadow, Slick, Fortification, Antimagic (about 10 rows) |
| Slots, shields, specific items, duplicates, dormancy, usage enforcement | slots and pruning in code (truncates instead of dormancy); usage as data only | the rules themselves |
| Etch, upgrade, transfer, runestone, investiture, item level | none | prices, times, DCs, requirements |
| ABP attack, AC, Perception, saves, devastating attacks | code | — |
| ABP skill potency, attribute apex, property-rune slots under ABP | none | schedules plus an owner decision |
| Remaster name to Foundry slug to Pathbuilder name | partial | alias table |
| Class and feat interactions | some rule elements | the rest (blessed armament rune outside slots, Rune Capacity, ikons, Fused Staff, eidolon sharing) |
| Runesmith runes | none | the whole list plus repertoire and etched maximum tables |

Rough size: 2 to 4 person-days for rune data and rules (the remaining armor numbers, the general rules, aliases), 1 day for ABP gaps, 2 to 4 days for the runesmith list (already in #671's estimate), so no increase over #655 and #671 beyond about a day.

## Open questions

1. **ABP and property runes**: allow (slots = ABP potency, Foundry's option) or strip? GM Core is silent. And does potency-scaled specialization (armor specialization, Quietus Strikes) use ABP potency?
2. **Which runes go dormant** when an item has more property runes than slots: does the book say, or does the user choose?
3. **Orichalcum extra slot** and **material grade limits** in the remaster: confirm against GM Core's materials section.
4. **Upgrade formula rule**: item text needs the stronger rune's formula, the general rule may not; check GM Core pp. 223-225.
5. **Pathbuilder shapes not yet seen**: `str` values, shield reinforcing, Energy-Resistant type, handwraps, ABP export, `extraDamage`. Needs one throwaway capture.
6. **Blessed armament rune outside slots** and **Rune Capacity** need a slot model with named extra slots, not just a count.
7. Whether runesmith multiclass (Runesmith Dedication) is in the boundary.
8. Investment limit counting for runed armor (rules check).
