# Which property runes go dormant: the rules and what other tools do

Research for [#703](https://github.com/enmaku/portfolio-site/issues/703) (map #639). It feeds the
grilling ticket [#704](https://github.com/enmaku/portfolio-site/issues/704). It builds on
`docs/research/rune-rules.md` on branch `research/rune-rules` (#672) and the rune-editor prototype
(#673).

**Gist:** the rules say property runes without a slot go dormant, but never say which ones when only
some lose their slot. The nearest rule is that the owner decides which runes to move and which to
leave. No tool models dormancy. Foundry keeps the first N runes in list order and hides the rest.
Pathbuilder and Wanderer's Guide keep every rune active and only check the limit when a rune is
added. No real Pathbuilder export holds more property runes than slots.

## Sources and how they were used

| Source | Version read | Trust |
| --- | --- | --- |
| GM Core pp. 224-225 (Runes; Transferring Runes) | via Archives of Nethys, Rules IDs 3162 and 3166, as an oracle | text checked on AoN; quote from the book when authoring |
| Core Rulebook p. 580 (legacy Runes) | AoN Rules ID 733 | same |
| Gamemastery Guide p. 196 and GM Core p. 83 (ABP) | AoN Rules IDs 1356, 1357, 2741 | same |
| Paizo FAQ and errata | `cdn.paizo.com/pathfinder/faq` (paizo.com itself answered 403) | read; see the errata section for limits |
| Foundry pf2e | `foundryvtt/pf2e` `v14-dev` at `909e0d0` (2026-12-23) | code read, not run |
| Pathbuilder 2e | web bundle `Pathbuilder2eWebRemastered112.0.js` from the public CDN | minified code read, not run; no account used |
| Pathmuncher fixtures | `MrPrimate/pathmuncher` at `0a049ef`, `tests/fixtures/pathbuilder/` (261 exports) | measured with `rune-dormancy/survey_property_runes.py` |
| This repo's exports | `docs/critcrafter/fixtures/pathbuilder-exports/` (26 exports) | measured, same script |
| Wanderer's Guide | `wanderers-guide/wanderers-guide` `main` at `e9659d3` (2026-12-22), GPL-3.0 | read for behaviour only; nothing copied |

## 1. What the rules say

### GM Core (remaster)

- **Slots.** "The number of property runes a weapon or armor can have is equal to the value of its
  potency rune." A +1 weapon can hold a second rune "if the +1 weapon potency rune were upgraded to a
  +2 weapon potency rune." Striking and resilient don't count against the limit (GM Core p. 224).
- **Dormancy.** "If you transfer a potency rune, you might end up with property runes on an item that
  can't benefit from them. These property runes go dormant until transferred to an item with the
  necessary potency rune or until you etch the appropriate potency rune on the item bearing them."
  (GM Core p. 224-225, Runes and Transferring Runes.)
- **Choice on transfer.** "If an item can have two or more property runes, you decide which runes to
  swap and which to leave when transferring." (GM Core p. 225, Transferring Runes.)
- **Duplicates.** "If a suit of armor or a weapon has multiple etchings of the same rune, only the
  highest-level one applies." (GM Core p. 224.) The book doesn't say whether the unused copy still
  takes a slot.

**Answer to bullet 1: the text is silent on which runes go dormant.** It names one trigger
(transferring a potency rune away) and one case it covers fully: with no potency rune, every property
rune is dormant. For a partial loss it names no rule: not newest, not oldest, not owner's choice,
not GM's choice. Losing a +2 potency rune for a +1 by swapping leaves two runes and one slot, and the
book doesn't say which one stays active.

The closest text is the transfer sentence: the owner decides which property runes move and which
stay. Read together, a table can say the owner picks which runes are active. That is a reading, not
a rule. The book also never says whether the owner can change which rune is dormant later without
Crafting. Dormancy is described only as lasting "until" a transfer or a new potency rune.

### Player Core

The remaster put the rune rules in GM Core's Treasure Trove chapter. A search of AoN found no Player
Core rules page on property-rune slots or dormancy (search only; Player Core's text wasn't read).

### Legacy Core Rulebook and Gamemastery Guide

- The Core Rulebook (p. 580) has the same three sentences as GM Core, word for word: the slot rule,
  "These property runes go dormant until transferred…", and "you decide which runes to swap and which
  to leave when transferring." The remaster didn't change the dormancy rule.
- Automatic Bonus Progression (Gamemastery Guide p. 196; GM Core p. 83) says only "Remove all potency
  runes, striking runes, and resilient runes" and that eliminating runes entirely loses runes "like
  flaming or holy". It says nothing about property-rune slots or dormancy under ABP. That gap is
  already flagged in `rune-rules.md` §4 and #693. Any ABP slot count is a house rule, and so is any
  dormancy that comes from it.

### Errata and FAQ

- The Paizo FAQ page (`cdn.paizo.com/pathfinder/faq`, read in two parts) has no entry mentioning
  dormant runes, transferring runes or property-rune slots for GM Core, the Core Rulebook or the
  Gamemastery Guide. Its rune entries are about other books: Rival Academies' personal rune doesn't
  count against the property-rune limit; Guns & Gears innovations and combination weapons; Dark
  Archive rune renames. The only "dormant" on the page is the feat Dormant Eruption.
- The GM Core remaster errata posts on paizo.com couldn't be fetched (403). A search snippet quotes
  one GM Core p. 225 erratum: remove "have the formula for the rune" from The Etching Process. It
  doesn't touch dormancy.
- AoN's GM Core pages carry errata through 2026-02-06, and they still have the dormancy sentences
  unchanged.
- **Verdict:** no errata, FAQ or official clarification says which runes go dormant (as far as the
  readable sources show).

## 2. What the tools do

### Foundry pf2e: first N in list order; the rest are hidden, and on armor, deleted on the next edit

- **Slot count:** `getPropertyRuneSlots` (`src/module/item/physical/runes.ts` L24-L35) returns the
  potency rune's value, plus 1 for orichalcum. Under ABP it returns the ABP attack or defense potency
  for the actor's level. An unowned item, or one on a loot actor, gets level 20, so no limit.
- **Which are active:** in data preparation, Foundry cuts the list to the slot count:
  `runes.property.length = Math.min(runes.property.length, getPropertyRuneSlots(this))`
  (`weapon/document.ts` L440, `armor/document.ts` L103-L106). This changes the prepared data only,
  not the stored source. **The first N runes in list order are active, and the rest do nothing.**
  There is no "dormant" concept: no code or language string uses the word.
- **Display:** the item sheet shows only `getPropertyRuneSlots` rune selects (`weapon/sheet.ts`
  L29-L38, `armor/sheet.ts` L26-L34). Runes past the slot count aren't shown anywhere.
- **Weapons keep them; armor loses them.** `WeaponSheetPF2e._updateObject` (`weapon/sheet.ts`
  L217-L233) writes back the stored value for any slot the form didn't send, so hidden runes survive.
  `ArmorSheetPF2e._updateObject` (`armor/sheet.ts` L64-L78) rebuilds the list from the selects the
  form sent. So once armor has at least one visible slot, the next sheet submit deletes the hidden
  runes for good. At potency 0 no select is sent and the list is left alone. (Read from the code, not
  run in Foundry.)
- **Price and level:** `getRuneValuationData` (`runes.ts` L51-L64) reads the cut-down prepared list,
  so Foundry leaves runes past the slot count out of the item's price and level. GM Core says nothing
  about how dormant runes are valued.
- **ABP:** `AutomaticBonusProgression.cleanupRunes` (`actor/character/automatic-bonus-progression.ts`
  L112-L126) zeroes the fundamentals. Under "ABP: Disallow Property Runes" (`ABPRulesAsWritten`) it
  also empties the property list in prepared data. Under "Allow", slots rise with level (weapons at
  2/10/16, armor at 5/11/18), so a low-level ABP character's runes go inactive and come back as they
  level up, again by list order.

### Pathbuilder 2e: no dormancy; it warns when a rune is added over the limit, and it keeps everything

Read from the minified web bundle 112.0 (the newest version on the CDN on 2026-12-24; 112.1-112.11
and 113.0-120.0 returned 404). Names below are the bundle's minified ones.

- **Free-slot count** (`Ej.a9e`): it starts from the item's potency, or the ABP potency when ABP is
  on (`b9e`), and subtracts one per listed rune. A rune named Saggorak… takes two slots. Orichalcum
  adds one slot, but the bundle adds it both before and after the loop, so orichalcum seems to give
  two (looks like a Pathbuilder bug, not confirmed in the app). Armor (`c9e`) adds a slot for
  "Djezet Armor (High-Grade)".
- **On adding a rune** (`tE`'s add handler): if a specific item is involved it warns "This rune may
  be illegal…". Then, if free slots are below 0, it shows an "Alert!" dialog: "This item contains an
  illegal amount of property runes. The number of property runes a weapon or armor can have is equal
  to the value of its potency rune. Some property runes take more than one property rune slot." The
  rune is still added; this is a warning, not a block.
- **On lowering or removing potency** (`clq`, `blq`): it sets the potency value and refreshes. The
  property-rune list isn't touched, and the limit isn't re-checked.
- **Applying effects**: the loops that apply rune effects and list rune actions iterate every listed
  rune with no slot check (`SA.ka8` loop, armor `n40`). The bundle has no "dormant" string.
  **Inferred:** Pathbuilder counts every listed rune, including ones past the limit.
- **Export**: weapons and armor carry `pot` and `runes` (the names in list order). Nothing marks a
  rune as active or dormant, because Pathbuilder has no such state.

### Pathbuilder exports: none in the corpus have more property runes than slots

`docs/research/rune-dormancy/survey_property_runes.py` checks every `build.weapons` and `build.armor`
entry in a folder of exports for `len(runes) > pot`. Its outputs are saved next to it.

| Corpus | Exports | Weapons / armor entries | With property runes | Over the limit |
| --- | --- | --- | --- | --- |
| Pathmuncher `tests/fixtures/pathbuilder/` | 261 | 9 / 10 | 0 / 1 | 1, but not really (below) |
| This repo `docs/critcrafter/fixtures/pathbuilder-exports/` | 26 (+2 answer files) | 17 / 8 | 2 / 2 | 0 |

- The one hit is `jack-necromancer9.json` (the ABP necromancer): a Steel Shield with `pot: 0` and
  `runes: ["Reinforcing (Lesser)"]`. Pathbuilder lists a shield's reinforcing rune in `runes`, but
  it is a fundamental rune, not a property rune, so this isn't an over-limit case. (Note for import:
  shield `runes` can hold reinforcing.)
- Only 6 of Pathmuncher's 261 exports carry any weapons or armor; the generated ones have no gear. So
  the corpus is thin. It shows no over-limit item, but it can't show that Pathbuilder never exports
  one. The bundle above says it can: adding over the limit only warns, and lowering potency keeps the
  runes. **Answer to bullet 3's last part: yes, a Pathbuilder export can hold more property runes
  than slots, but no real export in either corpus does.**
- Pathmuncher's importer (`src/app/EquipmentBuilder.js` `#applyPropertyRunes`, L260-L288) pushes
  every listed rune into Foundry's `system.runes.property` in export order. Foundry then treats the
  first N as active. So, through Pathmuncher, **export order decides which runes Foundry treats as
  active.**

### Wanderer's Guide: blocks adding over the limit; once there, every rune counts

Read for behaviour only (GPL-3.0; no code copied).

- The item editor's Property Runes multi-select says "(limited to potency rune #)" and ignores a
  change that would go over `min(potency, 4)` (`frontend/src/modals/CreateItemModal.tsx` around
  L829-L845).
- Changing the potency select only sets potency (around L783-L795). Existing property runes are kept
  when potency drops.
- Every listed property rune is applied: `inv-utils.tsx` L326-L336 adds each rune's operations, and
  `weapon-handler.ts` L86 adds each rune's damage dice. Nothing checks slots and nothing is dormant.
  The rune list on the item is shown sorted by name (`ItemRunesDescription.tsx` L68), so the order of
  the list carries no meaning there.

## 3. Summary

| | Over-limit runes possible? | Which are active | Dormant runes shown? | Can the user choose? |
| --- | --- | --- | --- | --- |
| GM Core / Core Rulebook | yes (transferring potency away) | not stated; all dormant at potency 0 | n/a | "you decide which runes to swap and which to leave" on transfer only |
| Foundry pf2e | yes (lower potency, ABP level) | first N in list order | no (hidden); armor deletes them on the next sheet submit | only by editing the list order outside the sheet |
| Pathbuilder | yes (warning only) | all (inferred) | n/a | no |
| Wanderer's Guide | yes (lower potency after adding) | all | n/a | no |
| CritCrafter prototype (#673) | yes | first N in list order | yes, in a Dormant tray | yes, "Make active instead of …" |

## 4. Options this leaves for #704

None of these is ruled out by the book. All but the last involve a choice the book doesn't make, and
each should be labelled as the editor's convention, not a rule.

1. **Keep the prototype's behaviour: list order decides, and the user reorders.** It matches Foundry's
   semantics (first N active) and fits "you decide" in the transfer text. Order is the only state, so
   the native format stores just the ordered list. Export: write active runes first, so Pathmuncher
   or Foundry imports keep the same ones active.
2. **A fixed rule with no override**, for example "the most recently etched or transferred rune goes
   dormant first" (or oldest first). This is a house rule with no text behind it. It needs etch order
   stored per rune, and users who follow "you decide" lose control.
3. **A default plus an override** (option 1 with a stated default): when slots shrink, the runes at
   the end of the list go dormant, and the user can swap. It also needs a decision on whether
   swapping is free or counts as a transfer (10% of Price, 1 day). The book doesn't say; it only
   says dormancy lasts "until" a transfer or a new potency rune.
4. **Ask at the moment of change**: when potency drops, a transfer or swap happens, or ABP lowers the
   slot count, the editor asks which runes stay active. This follows the transfer sentence most
   closely, but ABP and Foundry-style list order give no such moment on import.

Related questions #704 has to settle, whichever option wins:

- **Native format:** an ordered list (options 1, 3), or an explicit `dormant`/`active` flag per rune
  (options 2, 4). An explicit flag survives reordering, and survives a list sorted for display, as
  Wanderer's Guide does.
- **Pathbuilder export:** Pathbuilder has no dormant state and (inferred) counts every listed rune.
  So: write all runes, active first (Pathbuilder over-counts, but Pathmuncher and Foundry keep the
  right ones active), or write only the active ones (Pathbuilder's numbers are right, but the dormant
  runes are lost on a round trip). Either way CritCrafter's own format carries the full state.
- **Duplicates and ABP:** whether a not-counted duplicate takes a slot, and how many slots there are
  under ABP, are also unstated; #693 already covers ABP slots.

## Not verified

- Pathbuilder's on-screen behaviour (bundle read only, nothing run): whether every listed rune really
  feeds the numbers, and the double orichalcum slot.
- Foundry's armor-sheet deletion was read from code, not reproduced in a running Foundry.
- Player Core's text wasn't read directly, and the GM Core remaster errata posts on paizo.com couldn't
  be fetched. The verdict above rests on the FAQ page and on AoN's errata-applied text.
