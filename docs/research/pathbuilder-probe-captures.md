# Pathbuilder probe captures: runes, staves, gear details, variants and pets

Wayfinder task [#678](https://github.com/enmaku/portfolio-site/issues/678) (map #639). Captured 2026-12-23 from
Pathbuilder 2e Web, version "Feylines (112.0)", Remaster on. Every character is throwaway (default Human choices);
nothing in the files belongs to the owner's own characters. Files are the `json.php` body exactly as exported,
re-indented with two spaces. Which captures needed the owner's paid account is listed at the end.

Checks the claims marked unverified in:

- `research/rune-rules:docs/research/rune-rules.md` (#672), section 6
- `research/variant-rules:docs/research/variant-rules.md` (#674)
- `research/gear-export-projection:docs/research/gear-export-projection.md` (#676), sections 1 and 7

## Files

| File | State |
| --- | --- |
| `pathbuilder-probe-captures/probe-gear-fighter-20.json` | Four weapons (striking, greater, major, handwraps Fist), three armors (worn +2 greater resilient, unworn +1 resilient over-slot, unworn +3 major resilient), a steel shield with Reinforcing (Moderate), handwraps, staff, wand, worn items, two containers, an item nested via a container item, an un-invested ring, coins, "Add generic caster for staves etc?" on with no bonus spells. |
| `pathbuilder-probe-captures/probe-gear-fighter-20-bonus-spells.json` | Same character after setting the generic caster's "Bonus Spells" to +1 at rank 1 and +2 at rank 3, and putting Fireball in one rank 3 slot. Only `spellCasters` differs. |
| `pathbuilder-probe-captures/variants-*.json` | See "Variants". |
| `pathbuilder-probe-captures/pets-*.json` | See "Pets". |

How each thing was made in the app:

- Weapons: Add Weapon > Give, then Runes > Potency / Striking / property rune > Give. Longsword: +1, Weapon Striking,
  Flaming, then Frost (the app warns "This item contains an illegal amount of property runes" and allows it), a
  custom damage line "1 damage bonus Acid", and "Custom weapon name" `Probe Blade`. Battle Axe: +2, Weapon Striking
  (Greater), Shock. Bastard Sword: +3, Weapon Striking (Major), Keen. Fist (Add Weapon > Unarmed): +2, Weapon Striking
  (Greater), Ghost Touch.
- Handwraps: `Handwraps of Mighty Blows (+2 Greater Striking)` is a Magic Items > Worn Items gear entry. Its text says
  "[Pathbuilder - apply runes to your chosen unarmed attack in the weapons tab as necessary]": the runes are typed onto
  the Fist weapon row by hand, which is what the Fist above is.
- Armor: Defense > Change (worn), Stow Additional Armor (unworn, goes to the gear tab), Swap in the gear item dialog to
  wear it and add runes. Energy-Resistant is picked per type from the property-rune list (`Energy Resistant - Fire`,
  `Energy Resistant (Greater) - Cold`, ...).
- Shield: Defense > Change (shield) > Steel Shield, Runes > Reinforcing (Moderate). The shield rune dialog offers only
  the six Reinforcing grades (no potency, no resilient).
- Gear: Add Gear > Give. Doubling Rings' "Invested" checkbox unticked in the Equipment Information dialog. Containers:
  Add Container `Probe Pack` (Backpack? ticked) and `Probe Pouch` (Spacious Pouch ticked); Rope, Bedroll and the
  `Spacious Pouch I` item moved into Probe Pack, Healing Potions (qty 2) into Probe Pouch. Coins set to 3 pp, 47 gp,
  8 sp, 5 cp.

## Runes (#672)

| Claim | Result |
| --- | --- |
| `weapons[].str` values, assumed `striking` / `greaterStriking` / `majorStriking` by `functions/critcrafter/derived/gear.js` | **Confirmed**: `"striking"`, `"greaterStriking"`, `"majorStriking"`, `""` when none. |
| `weapons[].pot` 0-3 | **Confirmed**: 1, 2, 3, and 2 on the Fist. |
| `armor[].res` resilient string | **Confirmed and extended**: `"resilient"`, `"greaterResilient"`, `"majorResilient"`, `""` when none. |
| `weapons[].runes` display names | **Confirmed**: `["Flaming", "Frost"]`, `["Shock"]`, `["Keen"]`, `["Ghost Touch"]`. |
| Weapon with more property runes than slots | **Pathbuilder allows it** (warning only) and exports all of them: +1 longsword with `runes: ["Flaming", "Frost"]`. Nothing marks which is dormant. |
| Energy-Resistant's chosen type | **Stored in the rune name**: `runes: ["Energy Resistant - Electricity"]`, `["Energy Resistant - Fire", "Energy Resistant (Greater) - Cold"]`. No separate type field. The alias table needs one entry per type and grade (8 names). |
| Shield reinforcing rune, "no reinforcing field seen" | **Corrected**: it is in the shield row's `runes`: `{name: "Steel Shield", prof: "shield", pot: 0, res: "", runes: ["Reinforcing (Moderate)"], display: "", worn: true}`. No hardness, HP or BT field anywhere in the export. |
| Handwraps of mighty blows | **Not a weapon row and not linked**: the handwraps are an `equipment` tuple (`["Handwraps of Mighty Blows (+2 Greater Striking)", 1, "Invested"]`); the runes live only on the separate `Fist` weapon row the user edits (`prof: "unarmed"`, `pot: 2`, `str: "greaterStriking"`, `runes: ["Ghost Touch"]`). Pathbuilder does not apply the handwraps' runes by itself. |
| `weapons[].extraDamage` meaning (unverified) | **Resolved**: the property runes' extra dice and custom damage lines, as display strings: `["1d6 Fire", "1d6 Cold", "+1 Acid"]`, `["1d6 Electricity"]`; `[]` for Keen and Ghost Touch. `increasedDice` stays `false` (it is the Options "Increase Dice" checkbox). |
| `weapons[].attack` includes potency | **Confirmed**: Longsword 32 = 28 (legendary at 20) + 3 Str + 1 potency; Battle Axe 33; Bastard Sword 34. |
| `acTotal.acItemBonus` includes armor potency | **Confirmed**: worn +2 breastplate gives `acItemBonus: 6` (4 + 2). `acTotal: 43` = 10 + 26 + 1 + 6; the raised shield is **not** in `acTotal`, it is `shieldBonus: "2"` (a string). |
| Resilient folded into save `mods` | **Confirmed**, worn armor only: `mods.{Fortitude,Reflex,Will}["Item Bonus"] = 2` from the worn greater resilient (the unworn major resilient armor does not count). |
| ABP export (`pot` 0 under ABP) | **Corrected**: Pathbuilder writes the ABP values into `pot` / `str` / `res`; see "Variants". |

New finding: `build.resistances` is `["fire 5", "cold 10", "electricity 5"]`, the Energy-Resistant runes of **all**
armor rows, including the two unworn ones (only electricity 5 is on the worn breastplate). Pathbuilder's own Defense
tab shows the same sum. An import must not take `resistances` as worn-armor resistances.

## Staves and wands (#676 open questions 2 and 3)

| Claim | Result |
| --- | --- |
| Is a rules staff a `weapons[]` row, an `equipment[]` row, or both? | **Equipment only**: `["Staff of Fire", 1, "Invested"]`. Staves come from Magic Items > Staves; the weapon picker has plain staves (`Staff (1d4 B)`, `Bo Staff`) but no rules staves. Nothing adds a weapon row. |
| Wand | **Equipment only**: `["Wand of Smoldering Fireballs (3rd-rank spell)", 1, "Invested"]`. Remaster wands are named per spell and rank; there is no generic "Magic Wand" entry in the picker. |
| Staves and wands add spells | **Confirmed they do not**: with the generic caster on, the `Other Spells (Staves etc)` caster is empty until spells are typed in. |
| `Other Spells` shape | **Confirmed**: `magicTradition: "arcane"`, `spellcastingType: "prepared"`, `ability: "cha"`, `proficiency: 0`, `prepared: []`, `blendedSpells: []`, `spells` ranks 0-10. |
| Why `perDay` reads `[1,1,0,…]` | **Resolved**: `perDay` is the caster's **"Bonus Spells" setting per rank** (a +0 to +30 dropdown per rank in the Spells tab), nothing else. Fresh: `[0,0,0,0,0,0,0,0,0,0,0]`. After +1 at rank 1 and +2 at rank 3: `[0,1,0,2,0,…]`. The fixtures' `[1,1,0,…]` means their owner set +1 at ranks 0 and 1. A spell typed into a slot lands in `spells[rank].list` (`["Fireball"]` at rank 3). |

## Gear details (#676)

| Claim | Result |
| --- | --- |
| Weapon nickname in `display` | **Confirmed**: Options > "Custom weapon name" `Probe Blade` → `display: "Probe Blade"`, verbatim, no rune text or suffix; `name` stays `Longsword`. |
| Generated weapon label | **Confirmed format**: `+2 Striking (Greater) Shock Battle Axe`, `+3 Striking (Major) Keen Bastard Sword`, `+2 Striking (Greater) Ghost Touch Fist`. Note Pathbuilder writes `Striking (Greater)`, not "Greater Striking". |
| Armor has no nickname | **Confirmed**: the armor Options dialog has Potency, Resilient, Material, Bulk Override and Armored Skirt only. Label format: `+2 Armor Resilient (Greater) Energy Resistant - Electricity Breastplate` (with the word "Armor"). |
| `armor[].name` is the worn armor's name on every row (bug) | **Confirmed**: all three body-armor rows have `name: "Breastplate"` (the worn one) while `prof` (`medium`, `heavy`, `medium`) and `display` (`... Full Plate`, `... Chain Mail`) are the row's own. Shields are unaffected (`name: "Steel Shield"`). |
| Shield `display` | **Confirmed** `""` even with a rune. |
| Equipment tuple lengths 2 to 4 | **Confirmed**: `["Doubling Rings", 1]` (2), `["Backpack", 1, "Invested"]` (3), `["Spacious Pouch I", 1, "<uuid>", "Invested"]` (4). |
| `"Invested"` means invested | **Corrected**: `"Invested"` is the row's `invested` flag, which defaults to true for **every** item, so it is exported on items that cannot be invested at all: Backpack, Rope, Bedroll, Healing Potion, Staff of Fire, Wand. Only an investable item shows the checkbox, and unticking it drops the marker (`["Doubling Rings", 1]`). An import must read `"Invested"` only on items with the invested trait. |
| Worn non-armor items | **No worn or held state exists** in Pathbuilder for gear: the Equipment Information dialog has Location, Bulk Override, Amount and (investable items only) Invested. Bracers of Missile Deflection and Doubling Rings export like any other row. Worn-ness can only be inferred from the item's usage in the rules data. |
| Containers | **Confirmed**: `equipmentContainers` keyed by UUID, `{containerName, bagOfHolding, backpack, augmentations}`. "Spacious Pouch" ticked → `bagOfHolding: true`; "Backpack?" ticked → `backpack: true`. The container dialog has a name and those two boxes only. |
| No nesting | **Confirmed**: a container has no parent. "Nesting" is only possible as an item inside a container (`Spacious Pouch I` row in Probe Pack); the separate Probe Pouch container is not linked to that item. |
| Coins | **Confirmed**: `money: {cp: 5, sp: 8, gp: 47, pp: 3}` integers. |
| Weapons and armor carry no container field | **Confirmed** (stowed armor rows have no location in the export). |

## Variants (#674)

The free tier locks Character Options > Advanced Options ("Unlock full app to enable advanced options!"; a click opens
"Login and Upgrade App"). These captures were therefore made **in the owner's signed-in (paid) Pathbuilder**, in a
page of their own, on a throwaway `CC Probe – Variants` (Human Fighter, default choices) with a +1 striking longsword
and +1 resilient breastplate. One variant was on at a time; each toggle is per character and asks for confirmation
("... will substantially change your character's power level ... Proceed?"). The character was deleted afterwards.

| File | State |
| --- | --- |
| `variants-0-baseline.json` | Level 5, no variant. |
| `variants-1-abp-level5.json` | Level 5, Automatic Bonus Progression on. |
| `variants-2-abp-level10.json` | Level 10, ABP on. |
| `variants-3-abp-off-level10.json` | Level 10, ABP turned off again (the baseline for the rest). |
| `variants-4-pwl-level10.json` | Level 10, Proficiency Without Level on. |
| `variants-5-free-archetype-level10.json` | Level 10, Free Archetype on, Archer Dedication in the level 2 slot. |
| `variants-6-ancestry-paragon-level10.json` | Level 10, Ancestry Paragon on, Cooperative Nature in the level 1 paragon slot. |

| Claim (`variant-rules.md` unless noted) | Result |
| --- | --- |
| No variant switch reaches the export | **Confirmed**: every capture has the same 39 `build` keys as the baseline; no `abp`, `freeArchetype`, `ancestryParagon` or `addLevelToProficiency` key. |
| ABP: `weapons[].pot` would be 0 under ABP, `attack` would include potency (heuristic); `rune-rules.md`: "write `pot`, `str`, `res` ... 0 and `""` under ABP, unverified" | **Corrected**: Pathbuilder **overwrites** the fundamental-rune fields with the ABP values for the level, ignoring the runes actually on the items. Level 5: weapon `pot: 1, str: "striking"`, armor `pot: 1, res: ""`, `display: "+1 Breastplate"`. Level 10: weapon `pot: 2, str: "striking"`, `display: "+2 Striking Longsword"`, `attack: 19`; armor `pot: 1, res: "resilient"`. The items' own runes (+1 striking, +1 resilient) cannot be recovered from an ABP export. |
| ABP detectable only "by the numbers" | **Corrected, a direct signal exists**: save bonuses move from `mods.<Save>["Item Bonus"]` to `mods.<Save>["Potency Bonus"]`, and ABP adds `mods.Perception["Potency Bonus"]` (level 10) and `mods["Kineticist Impulse Attack"]["Potency Bonus"]` (from level 5). `"Potency Bonus"` keys in `mods` mean ABP. |
| ABP off restores the old numbers | **Pathbuilder bug**: after turning ABP off, `mods.<Save>` keeps a stale `"Potency Bonus": 1` beside `"Item Bonus": 1` (and the app's own saves stay 1 too high, Fortitude +19 instead of +18). It persists through later exports of the same character (files 3 to 6). An import that sees both keys should not add them. |
| PwL: `acTotal.acProfBonus` equals the rank, `attack` lacks the level (heuristic, untested) | **Confirmed**: level 10 `acProfBonus: 2` (12 without the variant), `acTotal: 18` (28), longsword `attack: 8` (18). `proficiencies` ranks are identical to the baseline. Pathbuilder applies no -2 untrained (not visible here: all values shown are trained or better). |
| Free Archetype: slot key `Free Archetype <level>`, category `Archetype Feat` | **Confirmed**: `["Archer Dedication", null, "Archetype Feat", 2, "Free Archetype 2", "standardChoice", null]`. Empty slots are not exported at all, and turning the variant off drops the picked feat from the export. |
| Ancestry Paragon: slot key `Ancestry Paragon <level>`, odd-level schedule | **Confirmed**: `["Cooperative Nature", null, "Ancestry Feat", 1, "Ancestry Paragon 1", "standardChoice", null]`. With the variant on, the planner shows paragon slots at levels 1, 3, 7, 11, 15 and 19 (normal ancestry feats at 5, 9, 13, 17). |
| Gradual Ability Boosts, Stamina, Dual Class, Skill Paragon | **Not captured** (out of the ticket's list). |

## Pets (#677)

Also locked on the free tier ("Animal Companions, Eidolons, Constructs and Familiars are only available in the fully
unlocked version of this app"), so captured **in the owner's signed-in Pathbuilder** on throwaway characters, deleted
afterwards.

| File | State |
| --- | --- |
| `pets-druid-companion-familiar.json` | `CC Probe – Pets`, Human Druid 3, Animal Order (the app creates a Young Badger companion by itself) and the Pet general feat at level 3 (a familiar, no abilities picked). |
| `pets-summoner-eidolon.json` | `CC Probe – Eidolon`, Human Summoner 1, Beast Eidolon. The Pets tab shows the eidolon with full numbers. |

| Claim | Result |
| --- | --- |
| `pets[]` animal companion shape | **Confirmed**: `{type: "Animal Companion", name: "Young Badger", equipment: [], animal: "Badger", mature: false, incredible: false, incredibleType: "Nimble", specializations: [], armor: "Unarmored"}`. The default `name` is `"<Age> <Animal>"`; `incredibleType` is `"Nimble"` even when not incredible. |
| Animal Order grant | **New**: the order's companion appears in `feats` as `["Animal Companion", null, "Awarded Feat", 1]` (no slot key). |
| `familiars[]` shape, Pet feat exported like a familiar | **Confirmed**: `{type: "Familiar", name: "Familiar", equipment: [], specific: null, abilities: []}`; `feats` has `["Pet", null, "General Feat", 3, "General Feat 3", "standardChoice", null]`. |
| Eidolons are not exported | **Confirmed**: `pets: []`, `familiars: []`; the eidolon shows only in `specials` (`"Beast Eidolon"`, `"Manifest Eidolon"`, `"Act Together"`, `"Share Senses"`, `"Beast's Charge"`, ...). No eidolon key anywhere in `build`. |

Earlier committed fixtures agree: `animal-companions-incredible.json` and `many-pets-oracle.json` show filled
`specializations` (`["Racer (Swimming)", "Ambusher"]`), `incredibleType` values (`"Savage"`, `"Genie-Touched
(Djinni)"`), barding names in `armor` and pet equipment as `[name, qty]` tuples (`[["Hosteling Statuette", 1]]`);
`taraan-skyseeker.json` shows a specific familiar (`specific: "Elemental Wisp (Earth)"`). Constructs, followers,
swarms and hordes are not in either array (fixtures README, captures #509, #526, #529, #535).

## Where each capture came from, and settings touched

- **Free tier, isolated browser context** (fresh storage, no sign-in): `probe-gear-fighter-20*.json`. "Add generic
  caster for staves etc?" (per character) was turned on for that character. A click on a variant toggle there opened
  the upgrade dialog and changed nothing. The context was discarded.
- **Owner's signed-in (paid) Pathbuilder**, in a page opened for this task only: `variants-*.json` and `pets-*.json`.
  Only per-character variant toggles were changed. App-wide options were read before and not changed (Remaster On;
  App Options: dice buttons on, cursed items on, backup warnings disabled, the rest off; New Character Options all
  off). The three throwaway characters (`CC Probe – Variants`, `CC Probe – Pets`, `CC Probe – Eidolon`) were deleted
  from Load Character after checking each name in the confirmation prompt. The shared Export JSON slot
  (`prefJsonID`) was reused as usual.
- `json.php` rate-limits: repeated fetches within a minute or two returned **429** with a Cloudflare "Just a moment..."
  page. Fetch each export once and keep the result in the page.

## ABP on more gear, skill potency and custom buffs (#680)

Wayfinder task [#680](https://github.com/enmaku/portfolio-site/issues/680). Captured 2026-12-23 in the owner's
signed-in (paid) Pathbuilder, "Feylines (112.0)", Remaster on, in a page opened for this task only. Throwaway
`CC Probe – ABP Gear`, Human Fighter 10, default choices. The character and the custom buff were deleted afterwards.

| File | State |
| --- | --- |
| `abp-gear-0-baseline-level10.json` | ABP off. Worn `+2 Armor Resilient (Greater) Full Plate`; unworn `+1 Armor Resilient Breastplate` (stowed to the gear tab); Steel Shield with Reinforcing (Moderate), worn; `+1 Striking Longsword`, `+2 Striking (Greater) Battle Axe`, plain `Dagger`. |
| `abp-gear-1-abp-on-level10-fresh-toggle.json` | Same, right after turning ABP on, at level 10. No level change, no ABP skill picked. |
| `abp-gear-2-abp-level10-relevelled-skill-potency.json` | Level set to 9 and back to 10, then the ABP skill slots picked: 1st +1 (level 3) Athletics, 2nd +1 (level 6) Diplomacy, 1st +2 (level 9) Athletics. |
| `abp-gear-3-abp-level10-custom-buff.json` | Same, with one custom buff `CC Probe Buff A` active (effects below). |
| `abp-gear-4-abp-off-level10-custom-buff.json` | ABP turned off again (and level set 9 → 10), buff still active. |

### ABP on unworn armor, a second weapon and a shield

| Question | Result |
| --- | --- |
| Second and third weapon | **Every weapon row is overwritten**, whatever its own runes: at level 10 all three read `pot: 2, str: "striking", display: "+2 Striking <name>", attack: 19`, the plain Dagger included, and the +2 greater striking Battle Axe is *lowered* to striking. `runes` (property runes) are untouched. |
| Unworn armor | **Overwritten too**: the stowed breastplate (own runes +1 resilient) and the worn full plate (own runes +2 greater resilient) both read `pot: 1, res: "resilient"`, `display: "+1 Armor Resilient <name>"`. Worn armor is lowered from its own +2 to ABP's +1 (`acItemBonus` 8 → 7, `acTotal` 30 → 29). |
| Shield | **Unchanged**: `{pot: 0, res: "", runes: ["Reinforcing (Moderate)"], display: ""}` in every capture. ABP does not touch shields. |
| Are the items' own runes lost? | **Only in the export**: turning ABP off restores every row's own `pot` / `str` / `res` (file 4). Pathbuilder keeps the real runes internally. An ABP export still cannot tell them apart. |
| `armor[].name` bug | Still there: the stowed breastplate row has `name: "Full Plate"` (the worn armor's name), `display` and `prof` its own. |

### Skill potency

| Question | Result |
| --- | --- |
| How the planner offers it | With ABP on, the level planner adds slots: `1st ABP Skill +1` (level 3), `2nd ABP Skill +1` (6), `1st ABP Skill +2` (9), `2nd ABP Skill +2` and `3rd ABP Skill +1` (13), `3rd ABP Skill +2` and `4th ABP Skill +1` (15), `1st ABP Skill +3` and `5th ABP Skill +1` (17), `2nd ABP Skill +3`, `4th ABP Skill +2` and `6th ABP Skill +1` (20). Each is a skill picker ("Choose a skill to gain a +1 potency bonus."). An upgrade slot is a free pick; it isn't limited to skills that already have a potency bonus. |
| `mods` label | **Confirmed `mods.<Skill>["Potency Bonus"]`** with the current value, not one entry per slot: `Athletics: {"Potency Bonus": 2}` (picked at 3 and 9), `Diplomacy: {"Potency Bonus": 1}`. The skill key is the display name, as for other `mods`. Untrained skills get it too (Athletics is untrained here). |
| Where the picks are stored | **In `specials`**, as bare skill names in slot order (`"Athletics"`, `"Diplomacy"`, `"Athletics"` among the class features), with `"Not Selected"` for an empty slot at or below the character's level. There is no ABP key. An import that reads `specials` must not take a skill name there for a feature. |
| Save potency after turning ABP on | **Pathbuilder bug**: right after ABP is switched on at level 10, saves get **no** potency (file 1: no save `mods`, app shows Fortitude +17). Setting the level to 9 and back to 10 adds `Fortitude/Reflex/Will: {"Potency Bonus": 1}` (file 2, Fortitude +18). Perception and the `Kineticist Impulse Attack` potency are there from the start. |
| Stale potency after turning ABP off | **Wider than saves**: in file 4 (ABP off, level set again) the saves keep `"Potency Bonus": 1` beside `"Item Bonus": 2`, and **Athletics keeps `"Potency Bonus": 2`** too. Diplomacy, Perception and Kineticist lose theirs. The app adds the stale values to its own numbers (Fortitude +20 = 17 + 2 + 1; Athletics +7). So a non-ABP export can carry `"Potency Bonus"` on skills as well as saves. |
| Item bonuses under ABP | **Dropped**: with ABP on, the buff's skill `Item Bonus` lines (Stealth +2, Athletics +3) are not in `mods` and not in the app's numbers. With ABP off they reappear (`Stealth: {"Item Bonus": 2, ...}`, `Athletics: {"Item Bonus": 3, ...}`). |

### Custom buffs (Pathbuilder's custom-modifier feature)

The feature is **Add Custom Buff** (button above Hero Points). A buff has a name, a description and a list of
effects. Effect kinds: Proficiency Bonus (a target: any skill, Lore, save, Perception, armor category, weapon
category or tradition), All Skills Bonus, Speed Bonus, AC Bonus, Weapon To Hit Bonus, Weapon Damage Bonus, HP Bonus,
Add Temporary HP, Set Proficiency, Add Resistance, Add Size Change, Initiative Bonus, Ability Modifier Bonus, Add Max
Dex Armor Cap, Add Spell Attack Bonus, Add Innate Spell, Add Focus Spell. Bonus types: Status, Circumstance,
Untyped, Item. Values -50 to +50. **The buff list is shared by all the user's characters** (the owner's own buffs
showed in it); a character switches buffs on from that list.

Buff used: Stealth +2 Item; Will +1 Status; Perception +2 Circumstance; Athletics +1 Untyped; Athletics +3 Item; AC
+1 Status; Weapon To Hit +1 Status; Weapon Damage +2 Status; All Skills +1 Circumstance; Initiative +1 Untyped.

| Question | Result |
| --- | --- |
| `mods` labels | **The bonus type's own name**: `"Item Bonus"`, `"Status Bonus"`, `"Circumstance Bonus"`, `"Untyped Bonus"`, the same strings as Pathbuilder's own mods. Nothing marks a line as user-made. |
| Keys | The target's display name: `Stealth`, `Will`, `Perception`, `Lore: Alcohol`. **All Skills** is expanded into one entry per skill and Lore (`Acrobatics` ... `Thievery`, `Lore: Alcohol`). Whether it reaches Perception can't be told here: Perception's own +2 circumstance would hide a +1 of the same type. |
| Several types on one key | One entry per type on the same key: `Athletics: {"Item Bonus": 3, "Circumstance Bonus": 1, "Untyped Bonus": 1, "Potency Bonus": 2}` (ABP off, with the stale potency). Two lines of the **same** type on one key were not tested. |
| AC bonus | Written as `mods` on **every armor category**: `"Light Armor"`, `"Medium Armor"`, `"Heavy Armor"`, `"Unarmored"`, each `{"Status Bonus": 1}`. **Not** in `acTotal` (29 in the export, 30 in the app). |
| Weapon to-hit bonus | Written on **every weapon category**: `"Simple Weapons"`, `"Martial Weapons"`, `"Advanced Weapons"`, `"Unarmed Attacks"`, each `{"Status Bonus": 1}`, **and** already included in each `weapons[].attack` (19 → 20). Adding the `mods` line to `attack` again would double it. |
| Weapon damage bonus | **No `mods` line**; it is only folded into `weapons[].damageBonus` (5 → 7). |
| Initiative bonus | **Not exported at all** (no `Initiative` key; Pathbuilder exports no initiative). |
| Buff name and description | **Not exported**: nothing in `build` names the buff or says one is active. |
