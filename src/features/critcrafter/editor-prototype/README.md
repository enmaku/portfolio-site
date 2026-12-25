# Desktop editor layout prototype (reference, not production)

The UI prototype that settled the **Desktop editor's** layout and flow (decision ticket
[#659](https://github.com/enmaku/portfolio-site/issues/659), map [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Variant A is the decision.** B and C are kept only as the record of what was rejected.

It is kept in the codebase on purpose: it embodies many small design decisions (made with the owner, live) that
are expensive to rediscover. The real editor should **lift components and layout from here**, replacing the toy
store and engine with the real ones. It is not wired into navigation and must not ship to users as-is.

Run it: `npm run dev`, then open `/projects/critcrafter-editor-prototype`. It opens on the **Library tab** (#695); open a
character from the table to edit it in its own tab. The toy presets ride on the library's characters: *Test build (rogue)*
is the blank level 1 (`new`), *Brakka Ironsong* and *Pip Thistledown* are level up 4 to 5 (`levelup`), *Ysolde Vane* and
*Ash-in-Winter* are the imported level 5 (`import`); every one shows the toy wizard with its name (the old Character toggle
is gone). Escape closes dialogs; the Spells tab is the spellcasting prototype). The page always shows Variant A: the A/B/C
switcher was removed during #662. `VariantB.vue` and `VariantC.vue` stay as the record of the rejected layouts
(restore the switcher from commit `41ce380` to view them). Everything is
Quasar 2 plus the viewer's `critcrafter.css`, so it looks like the rest of the site.

## What is real and what is a toy

- **Reuse (UI):** the page structure, `TopBar`, `SheetBits`, `RefTabs`, `PlanList`, `PickerModal`, `InspectorPanel`,
  `EditModDialog`, `HpDialog`, `ReviewPanel`, `SyncChip`, `VariantA.vue` layout, `gearIcons.js`.
- **Throw away (logic):** `store.js` is an illustrative data set and a toy engine (a handful of feats, one wizard,
  fake prerequisites, made-up numbers). The real editor replaces it with the selections-by-slot **Editor character**
  ([#657](https://github.com/enmaku/portfolio-site/issues/657)) and the rules engine
  ([#656](https://github.com/enmaku/portfolio-site/issues/656)). Keep the *shape* of the store API the components
  use (`state`, `engine.byKey[...]`, `slotStatus`, `optionsFor`, `explain`, undo/redo/revertTo).

## Decisions embodied in Variant A

Reference first, builder second (the owner's framing: Pathbuilder is "a usable reference first and a builder second").

1. **Layout:** a left collapsible **planner**, a centre **sheet** column, and a right **reference** area. Each column
   is its own independent scroll area under a fixed header.
   **A column with tabs keeps its tab header pinned**: only the panel under the tabs scrolls, and a newly chosen tab
   starts at the top (owner, decided during #663; applies to every tabbed column). At 1600px and wider the reference area splits into two
   tabbed halves (left: Weapons, Defense, Gear; right: Spells, Feats, Actions, Details); below that it recombines
   into one seven-tab column (tablets, small laptops).
2. **Site look:** the main site's elevated header, `cc-card` tiles and `cc-label` headings, dark theme, `tt-dialog-card`
   dialogs; copy the other desktop projects (World Builder, Dungeon Runner Stats) rather than inventing a style.
3. **The sheet is always on screen.** Level choices live in the planner and in a picker modal, never taking over
   the screen. Picker: tabs, search, list with ineligible entries greyed (with the reason), detail pane,
   Accept / Cancel / Clear / Acknowledge.
4. **Click any stat for its detail dialog** (the Breakdown: each contributing line). The **Edit modifier** button lives
   only in that dialog; there are no edit icons on the sheet and no separate "overrides" screen. A modifier is one
   arbitrary number per stat (replaces any earlier one; 0 removes it), shown as a "Custom modifier" line.
5. **Invalid choices warn and allow**, are explained inline (status text per slot, a Feats-tab warning list, plan
   badges), and can be acknowledged. Undo/redo with a labelled history in the top bar.
6. **Import:** imported choices are marked, an import-differences list sits on the Details tab, and an
   **Unsupported entry** keeps its raw tuple (puzzle-piece marker in the planner).
7. **HP and rests copy the mobile viewer:** tap the HP tile for a Damage / Heal / Temp HP keypad dialog (damage hits
   temp HP first; temp does not stack); a Refocus / 8 h / 24 h / Extended rest row applies immediately with a toast.
   The keyboard drives the keypad (digits, Backspace, Enter; D / H / T switch mode).
8. **Weapons and Defense copy the mobile viewer's hands interface:** held / equipped / raised toggles, a two-hand
   limit that drops the earliest held weapon then the shield, versatile grips, one body armor and one shield at a
   time, a Buckler that only takes a hand while raised, and AC that follows what is worn and raised.


## Spellcasting (decided with the owner, #662)

The Spells tab (`SpellsRoot.vue`, `SpellsS1.vue`, `CasterHead.vue`, `SpellPicker.vue`, `SlotTableDialog.vue`, model in
`spells.js`). Open the prototype with `char=import` and the Spells tab. Three structures were built (S1 accordion, S2
rank ladder, S3 play/prepare); **S1 won**. S2 and S3 survive only on commit `be9b722` of branch
`prototype/critcrafter-spellcasting`.

1. **Structure:** one collapsible section per **spellcasting source** (class caster, archetype caster, imported
   unsupported caster, user-added source), then Focus and Innate. Inside a source, Cantrips and each rank are their
   own collapsible sections. Source headers are heavier (bold 18px name, a rule under the header) with a caption line
   for tradition and type; the caption is yellow for an unsupported caster.
2. **Two modes, no mixing.** View mode is for play: slot boxes in each rank header (tap to cycle, as on mobile),
   focus and innate per-day boxes, staff charges, preparing and unpreparing. Edit mode is only for changing lists:
   add and delete spells, signature stars, slot adjustments, sources. Each mode hides the other's controls, and
   toggling never reflows the list (fixed row and header heights; hidden boxes keep their space).
3. **Edit and add-source are floating action buttons** (pencil, then + above it in edit mode) at the bottom right
   of the Spells column, so they never push the list down and stay reachable while scrolled.
4. **Prepared casters list the whole spellbook per rank, with a Prepared column.** A filled bolt is prepared, a
   hollow (outlined) bolt is not; tap to toggle in view mode. No per-spell cast tracking: casting is the rank's slot
   boxes. The "Prepared" column label is a dropdown with **Heighten…** (rank 2 and up, lower-rank book spells) and
   **Prepare again…**, each opening the spell picker over the spellbook only. A repeat sits under its spell's row
   ("prepared again"); a heightened copy sits at the end of the rank it occupies ("heightened from rank N").
5. **Spontaneous casters:** repertoire per rank with signature stars (edit mode). Adding a spell asks **Learn at
   rank** (dropdown, base rank by default, heightened ranks up to the caster's top slot rank).
6. **Add a spell** is a "+ Spell" pill in the source header (edit mode), where the DC and attack pills sit in view
   mode. It adds to the spellbook, repertoire or item at the spell's rank. Cantrips keep their own + in the Cantrips
   header.
7. **Spell picker:** same pattern as the feat picker. Search, then a filter bar under it (expected to grow into a
   button bar): **Show off-list spells** (off by default) and **Show higher-rank spells** (off by default; hides
   spells above the source's highest slot rank). Cantrips and ranked spells never mix. Anything allowed but wrong is
   warned and allowed, and flagged on the source; a spell saved where it cannot show says so in the flag.
8. **Spell slots** (edit mode, "Spell slots" pill): the source's table with its book citation and a per-rank custom
   modifier (the #659 rule: one number replaces any earlier one), plus "Add slots at another rank" for ranks the
   table lacks. No "hand-authored" labelling in the UI; the citation is enough.
9. **Custom sources** (staff with charges, wand/scroll/item with uses, custom prepared or spontaneous caster) are
   added with a name, kind, tradition and ability, edited with the pencil on their header (kind fixed once added),
   and deleted with the red trash can. Anything not inferred from the rules can be deleted, including an imported
   unsupported caster. Items get the off-list toggle too (homebrew), and off-list spells are flagged.
10. **Icons:** X only closes a window; delete is always a red trash can (site-wide preference).

Heightening follows Player Core: prepared spells take the rank of the slot they are prepared in, and the same spell
can be prepared more than once; spontaneous casters cast only at ranks they know a spell at, except signature
spells; cantrips and focus spells auto-heighten to half level rounded up; innate spells use the listed rank.
Prepared choices are build data; cast marks are table state (#661).

## Conditions (decided, #666)

Prototype for [What do conditions look like in the editor and the viewer?](https://github.com/enmaku/portfolio-site/issues/666),
desktop only (mobile gets its own map). Built on branch `prototype/critcrafter-conditions`. Open
`/projects/critcrafter-editor-prototype?char=import&cond=A` (`cond=B` or `C` shows the rejected takes):

- **A, header strip + picker:** chips under the top bar; "Add condition" opens a dialog (who, search with a trailing
  value such as "fri 2", Common then A to Z, rules text, a preview of every number it would change). A chip opens a
  menu with − / +, rules text, what it changes now, and a red trash can.
- **B, sheet card:** a Conditions card in the sheet column under the vitals, added from an inline search box, values
  stepped in place, rows expand for rules text.
- **C, board tab:** a Conditions tab at the front of the reference area: who toggle, every condition as a toggle
  tile (Common first), − / + on active valued tiles, (i) for detail; the header shows read-only chips.

Shared by all three: numbers changed by a condition turn red (green for a bonus) and are outlined while their condition
is hovered; the Breakdown lists condition lines with their type, strikes through a penalty that does not stack, and
lists situational lines apart ("not included"); drained lowers max HP and takes HP on an increase (a toast says so);
reaching 0 HP offers dying (hit, critical hit with wounded added, nonlethal), damage while dying offers more, and
healing above 0 offers to clear dying with wounded + 1; a rest's toast lists what it did to conditions and what it
kept; a toy Pets tab has an animal companion (own HP) and an eidolon (shared HP: its own drained changes no HP).
Rules model: `src/features/critcrafter/conditions-prototype/conditions.js` (paraphrased Player Core, unverified).

**Owner's choice: A**, with two tweaks done: (1) a valued condition's pill has its stepper built in, (−| Frightened 2 |+),
and − at 1 removes it (a condition without a value has the − too, which removes it), and a red trash can at the far right of the header strip removes all the character's conditions
(one undo entry; UI copy never explains undo); (2) every condition has its own colour (`COND_COLOR`, a light palette so every colour reads as text on the dark background; pills always take near-black text; themed: sickened bilious yellow-green, frightened violet,
off-guard orange; persistent damage takes its damage type's colour), used by its pill and by every number it changes
(AC, saves, skills, strikes, max HP, speed, pet stats, Breakdown lines): the number itself is coloured, with no boxes or hover outlines (they overlapped nearby text). Sickened is a bilious yellow-green so it does not read as a buff or healing. A number changed by **several** conditions
cycles through them (#667, below).
`?nums=stroke` shows the numbers with a 2px outline in the condition colour (white text) and `?nums=white` shows condition-coloured text with a white outline, instead of plain coloured text; the swatch grid
(`?swatches=1`) shows both. The swatch grid (`?swatches=1`) also tries a second visual channel, CSS effects layered on the colour (`conditions-prototype/condFx.js`:
glow, blur, fade, ghost, wavy underline, gradient, stripes, speckle, drop shadow, double line, pressed, italic, thin, wide, square,
arrow tail, icon, and animated pulse, flicker, tremble, wobble), with suggested toggles per condition, a More menu,
choices kept in localStorage under a PROTOTYPE key, and Copy choices. Rests stay rules-as-written (drained, doomed, fatigued, wounded) for now; the owner is weighing a time-passed tier.

## Several conditions on one number (decided, #667)

**A number with more than one condition behind it cycles through them** (take E). Open
`/projects/critcrafter-editor-prototype?char=import&load=rainbow`.

1. Each state is that condition's own colour and effect. All numbers change on one clock, every 1.5 s.
2. **Soft** cross-fade: hold, then ease over half the step. The states are stacked layers and only their opacity moves,
   so gradients, weight and underlines fade like colour does (`conditions-prototype/CondNum.vue`, `cycleClock.js`).
3. **Non-stacking conditions are in the cycle** (a penalty that loses the stacking rule still gets its turn). The
   Breakdown still strikes it through and leaves it out of the total.
4. A number with one condition is steady. Hovering a number names the conditions behind it. Situational-only lines
   do not colour a number.

Test sets: `?load=tie|stack|pile|rainbow|clear`. Rejected takes, still reachable by URL: `multi=A` (biggest penalty
wins), `B` (split digits), `C` (winner plus dots), `D` (neutral "multiple"). The floating bar that switched them is
`MultiSwitcher.vue`, no longer mounted (restore it from the commit before this decision).

Not decided, for the spec: what the cycle does under the reduced-motion setting (the prototype ignores it).

## Pets (decided, #663)

Prototype for [What do pets look like in the desktop editor](https://github.com/enmaku/portfolio-site/issues/663)
(code in `src/features/critcrafter/pets-prototype/`). **Owner's choice: A, the Pets tab.** Open
`/projects/critcrafter-editor-prototype?char=import` and the Pets tab. The toy character owns an animal companion
(Ashfang), a familiar (Whiskers), an eidolon, and, on the imported character, a follower from an out-of-boundary
Captain Dedication (unsupported, no numbers). The level control goes to 20 so companion advancement (mature 4,
incredible 8, specialized 14) and eidolon boosts (5, 10, 15, 20) show. Numbers and rules text are made up
(`pets-prototype/petData.js`).

1. **Where:** a Pets tab in the reference area (left half when split). The character's sheet never leaves the screen.
2. **A card per pet:** name, kind and summary; a row of numbers (HP, AC, saves, Perception, main Strike or skill), each
   opening its Breakdown or the HP keypad; speed, size and senses; its condition strip; a collapsible **Choices** list
   (open while something is unchosen) and **Abilities**.
3. **Choices are rows** (label, level, answer or "Not chosen"); a row opens a picker dialog like the feat picker. The
   **planner** lists the same choices at their levels, planned levels can be chosen ahead, and unchosen ones count in
   the badges. Every change is one undo entry.
4. Familiar abilities are re-chosen daily like prepared spells (build data); eidolon boosts are four different
   attributes per level; evolution feats are class feats in the plan, shown on the eidolon.
5. **Kind icons:** eidolon blue sparkle, companion green paw, follower deep purple shield, familiar the amber
   prepared-spell bolt (scaled up to match the others).

Rejected, still reachable by URL: `pets=B` (a creature switcher that swaps the whole screen to the pet) and `pets=C` (a
pet column beside the sheet with a builder dialog). Their floating switcher was removed (restore it from commit
`62017cc`).

## Level-up and creation flow (decided, #664: take A)

**Decided: take A**, with the behaviour below. Takes B and C stay behind `?lvl=` as a record of what was not taken; they
were not re-checked after the later rounds on A. In A, changing an earlier choice simply changes it: there is no separate
retrain action and no retrain history (only take C has them).

Prototype for [What is the level-up and creation flow](https://github.com/enmaku/portfolio-site/issues/664), built on
branch `prototype/critcrafter-levelup` (code in `src/features/critcrafter/levelup-prototype/`). Three takes, switched
with `?lvl=A|B|C` from the floating bar (or the arrow keys). The bar's demo buttons make changes through the same path as
the real controls: **Break a chain** (Skill increase L3 Medicine → Arcana flags Battle Medicine, then Medic Dedication
and Doctor's Visitation lean on it), **Change class**, **Drop a grant** (Natural Ambition's class feat orphaned),
**Level down**. Open `?char=levelup`, `?char=new` (each take's creation flow) or `?char=import`.

Shared by all three:
- Slots to level 20; prerequisites are checked **at the slot's own level** (a level-4 feat needs its prerequisites by
  level 4; a prerequisite taken later is named as "too late").
- Every flagged row says why in one line; a pick that leans on a flagged pick is marked (link icon) through the whole chain.
- Repairs are one click where the editor can see one ("Change Skill increase (L3) to Medicine", "Swap with ...").
- A slot granted by a pick (Natural Ambition, Versatile Human) appears under it; when the pick goes, a filled granted
  slot stays, orphaned and flagged, an empty one disappears.
- Going down a level keeps every pick (they become planned again). All 20 levels are always listed in the planner, unreached ones dimmed; clicking a level header opens that level's choices.
- **Picker over the full-size catalogue** (2,908 entries; a few dozen hand-written, the rest generated filler): search over
  names, traits and text, under the tabs, one search per tab; Show ineligible (off), Show higher-level, sort; the reason on each
  ineligible row; prerequisites with repairs and "Needed by" in the detail pane; virtual scrolling; arrows, Enter,
  Shift+Enter (forward), `/`. Eligibility for every entry is worked out once per open (about 50 ms) and filtering
  takes about 1 ms, shown in the picker.

- **Ability boosts are grouped by source** (ancestry with any fixed boosts and flaw, background's limited and free boosts, class
  key attribute, four free): one source's boosts go to different attributes, different sources stack. Levels 5, 10, 15, 20
  are one group of four (`boosts.js`, `BoostGroups.vue`; the per-ancestry, background and class data is toy data).

- **One step dialog** (`StepDialog.vue`) for every plan item, pet choices included: Back and Forward on the bottom bar walk
  one level's choices in the planner's order, without the dialog closing. Picks apply as you leave a step;
  A level button opens at that level's first unfinished step, or its first step when the level is complete or blank.
  On a level's last step Forward becomes "Finish level", which does what Accept does, once every choice on the level is made; until then it is a
  yellow warning naming what is unfinished, and takes you to the first one. If only the step on screen is unfinished, neither shows until it is picked.
  Accept keeps the walk as one history entry; Cancel, X,
  Escape or a click outside drops only the step on screen and keeps the ones already left.

- **Standard for every picker: ineligible entries are hidden until the user asks** ("Show ineligible", off by default).
  The current pick stays listed even when it is flagged. Applies to the feat, ancestry/heritage and spell pickers.

  Exception: skill lists show every skill with no toggle and no warning text; only trainable ones have the dashed step.
  Languages are a search-first dropdown with pills below it: chosen ones have an X, already-known ones (Common included)
  are grey with none, typing filters at once, and unmatched text can be added as a custom language.
- **The slot list is derived from the choices** (`progression.js`), in prerequisite order. Level 1: ancestry, heritage,
  background, class, class choices (school and thesis, deity, ...), ability boosts, heritage and background skills,
  trained skills, languages, then feats. Later levels: boosts, new skill and language from a higher Intelligence, skill
  increase, then ancestry, class, skill and general feats. Class feat, skill feat and skill increase levels follow the
  Foundry class data; background feats (Assurance, Battle Medicine, ...) are granted automatically.
- **Skills show ranks as letters in circles** (grey U, brighter orange per rank, the same circles as the sheet): the step
  this choice adds is dashed, ringed once chosen.
- **Not modelled here:** gear (decided in #668). Spells learned at level-up, choices inside a feat, Lore skills, and name
  and other details were decided in #669 (below).

The takes:
- **A, planner + attention list:** changes apply at once; a toast says what was flagged; a "Needs attention" list at the
  top of the planner names each flagged row (changed in #669: one short line each; the reason, repairs and Keep it live
  on the row and in its step dialog). Creation: a blank character gets an always-on "Click here to begin" tooltip on the Level 1 button, then
  Forward walks level 1. "+" on the level just levels up; the new level's rows are marked New.
- **B, guided level-up:** "Level up to N" (or "+") turns the planner drawer into steps: earlier choices still open, then
  the new level's choices (pre-filled when planned ahead), then Review (what the level gives, which numbers moved).
  The sheet shows the new level live; Finish keeps it, Cancel puts everything back. Creation is the same steps for level 1.
- **C, timeline + consequences first:** a 1-20 level strip on the planner (filled reached, outlined planned, a dot for
  open or flagged); click a level to see only it and level up or back to it. A change that would flag anything asks first,
  listing what it flags, removes and fixes, with an option to clear the flagged picks. Changing a pick below the current
  level asks how: **retrain** at the current level (earlier levels keep the old pick, shown as "retrained at L5 from ...")
  or **rewrite history**. Creation: a short form (ancestry, heritage, background, class, level), then the planner.

## Choices the level-up flow left out (decided, #669: take A)

Prototype for [How are the level-up choices the prototype leaves out made?](https://github.com/enmaku/portfolio-site/issues/669),
built on branch `prototype/critcrafter-levelup-choices` (code in `src/features/critcrafter/choices-prototype/`, plus hooks in
`levelup-prototype/build.js`, `StepDialog.vue`, `SkillList.vue`, `FeatPicker.vue` and the editor files). **Take A, "every
choice is a plan step", won.** B (inside the step it belongs to) and C (where it shows) stay reachable with `?ch=B|C` as
the record; their floating switcher, `ChSwitcher.vue`, is no longer mounted. Open `?char=levelup` (Assurance at level 2
with its skill still open, level 5 owing two spells), `?char=new` or `?char=import` (Additional Lore and Adapted Cantrip
answered).

1. **Spells learned at level-up are a plan step at every level** ("Spellbook: starting spells" at level 1, "Spellbook: new
   spells" after), placed before that level's feats. The step counts cantrips and spells apart, hides spells above the
   level's rank cap until "Show higher-rank" is on, and shows spells learned at other levels (or copied from a scroll) as
   already in the book. The Spells tab's spellbook follows what was learned; spells added outside level-up (Learn a
   Spell) stay. Only the wizard is modelled. A spontaneous caster's repertoire picks, and any other class that learns
   spells as it levels, are the same kind of step in the same place.
2. **A choice inside a feat is its own step, right under the feat** ("Assurance: skill"), walked by the step dialog like
   any other. It is keyed by slot and feat, so changing the feat drops the answer. Covers Assurance (a skill you are
   trained in), Skill Training and a dedication's training (a skill you are not), Additional Lore (a Lore) and Adapted
   Cantrip (a cantrip). Skill options show the rank letters; ineligible ones are hidden behind "Show ineligible".
3. **Rows owned by the row above are indented**, one step per level of nesting, with no guide lines (owner): a choice
   inside a feat, and a slot a feat grants (Natural Ambition's class feat). A granted slot that does not sit right under
   its owner (Versatile Human's general feat, after the level-1 feats) stays flush and keeps its "granted" tag.
4. **Lore skills:** the background's Lore is automatic. Every trained-skills step (class skills, a new skill from
   Intelligence) has "Add a Lore", which counts as one of its picks (type any Lore or pick a common one). Skill increases
   list the Lores you have. Additional Lore rises on its own at 3, 7 and 15. Lores are listed under the sixteen skills
   on the sheet, with where each came from.
5. **Name and details are the first step of level 1** ("Name and details": name, player, pronouns, age, height, weight,
   deity when it is not a class choice, ethnicity, nationality, birthplace, appearance, personality, notes). Only the name
   is needed for the step to count as done. The Details tab shows them read-only and says where they are edited.
6. **Needs attention is one short line per flagged row** (icon, pick, level). *Since #698 a click opens the choice's dialog directly; the scroll and flash described here are gone.* A click scrolls the planner to the row and
   flashes it with the same animation as the Gear tab's jump to Weapons (`ep-flash`), in the row's severity colour
   (warning yellow, amber for a pick that leans on a flagged one, red for an error). The reason, repairs and Keep it are
   on the row and in its step dialog.
7. **Dimmed rows dim their contents, not the row** (`.ep-unreached > *`), so a flash or highlight on a planned row stays
   at full strength (owner).

Toy numbers: level 1 asks for 5 cantrips (Player Core: 10) because the toy catalogue has only 8 arcane cantrips; feat and
spell data are toy data.

## Gear and inventory (decided, #668)

Prototype for [What does gear and inventory look like in the desktop editor?](https://github.com/enmaku/portfolio-site/issues/668),
built on branch `prototype/critcrafter-gear` (code in `src/features/critcrafter/gear-prototype/`). **Take A, "where it
is", won.** Takes B (loadout and cards) and C (ledger) are still reachable with `?gear=B|C` for the record; their code is
not meant for reuse. Open `?char=import` (it carries a dagger with spells attached, as if saved earlier), `?char=new`
(15 gp to spend) or `?char=levelup`. The floating bar has demos: Loot pile, Find a staff, Occult wand, Gold.

The Gear tab is about **how things are organised**, not their combat state:
- **Sections:** Worn and held, Carried, Not carried (doesn't count toward Bulk). A **container is a row that expands in
  place** (arrow at the far right, contents indented, caption "3 bulk (4 max)", orange when over capacity); clicking it
  toggles it, never navigates. **Drag** an item onto a section or container to move it (an item can't go into itself or
  anything it holds; anything inside a Not carried container is not carried).
- **Rows:** name, then inline icons: a small **invest diamond** (only on investable items; glows blue when invested; n/10
  invested, an 11th warned and allowed) and a **lightning bolt** on spell-source items (amber glow when it is a live
  source, dim with the reason when not); both when both apply. Subtitle "1.1 bulk". No tab labels.
- **Clicking an item** jumps to where its combat state lives: weapons and held items to the **Weapons** tab, armor,
  shields and worn items to **Defense**, opening the closed-by-default **Other held items** / **Other worn items**
  expansion and flashing the item. Anything else opens its details. Hands (grips, two-hand limits, shield raising, ported
  from mobile) stay on Weapons and Defense; the Gear tab has no equip controls.
- **Hover "..." menu** at the far right of each row (left of the arrow on containers): Edit, Runes (ᚱ, rune-able items
  only), Show on X tab, Move to › (Carried, each container, Not carried), Attach / Edit spells (only with the editor
  option on), Invest / Uninvest, Buy another, Sell one / Sell all, Remove (red; a container's contents stay).
- **Item details** (`ItemDialog.vue`): **Nickname** field at the top (a nickname replaces the name everywhere it is shown,
  rune prefix included, no "(Dagger)" suffix; the item and its real name are untouched; blank clears it), quantity,
  where, contents, the Spellcasting line with a small pencil to edit spells (editor option only) and a Spells tab link,
  Sell (half price), red trash can for Delete.
- **Summary card:** a Bulk **bar only** (tick at the encumbered limit, red over the maximum; the numbers and rules are
  in its tooltip; Bulk is decimals everywhere, never "L"); **coins as four inline number inputs** after coin-coloured
  dots, no labels, no dialog; an ABP chip when that variant is on; the n/10 invested chip floats right. Encumbered is put
  on the condition strip automatically.
- **Catalogue picker** (`ItemPicker.vue`) as before: the feat picker's pattern, Show ineligible and Show higher-level off
  by default, Buy or Add free.
- **Runes are not decided here.** The Runes menu entry opens a placeholder dialog holding the first prototype's rune
  pills (`RuneRow.vue`, `RunePicker.vue`) so the numbers stay live. Runes get their own research and prototype tickets.
- **Staves and wands make spellcasting sources automatically**, with two limits: only if the character casts that
  tradition (otherwise the bolt is dim and says why), and **all wands share one "Wands" section** (each spell row says
  which wand and where it is, with its own once-a-day box). A staff gets its own section, captioned "from your Staff of
  Fire, in your Backpack". **Custom spellcasting sources stay** on the Spells tab, reworded ("Add a custom spellcasting
  source").
- **Attach spells** turns any item into a staff or wand (`AttachSpells.vue`): a Staff / Wand dropdown, tradition,
  charges, and spells added one at a time through the Spells tab's own picker, listed by rank with replace and delete.
  It is an **editor option, off by default** (Settings › Editor options › Attach spells to any item). With it off, only
  the ways in are hidden: rules staves and wands still make sources, and items saved or imported with attached spells
  keep working.
- **Settings panel** (cog at the top right of the top bar): **Variant rules** for this character (saved with it and in
  its export): all four are live (Free Archetype, Ancestry Paragon and Proficiency without level since #675, below).
  Dual-class, Gradual ability boosts, Stamina, Level 0 characters and Skill Paragon were dropped (owner, after #674);
  Dual-class characters import with their second class as Unsupported entries. **Editor options** for the user on every character. From now on every variant
  rule toggle lives here and nowhere else.

### Edits outside the Gear tab (made during #668, technically out of its scope)

These touch decided parts of the prototype; the spec should treat them as part of the reference:
- **Top bar:** settings cog and `SettingsPanel.vue` (above). The ABP toggle moved there from the Gear summary.
- **Weapons tab:** Other held items expansion (hold toggle); weapon cards open item details on click (the Strike chip
  still opens the Breakdown); weapons in Not carried places leave the tab. **Defense tab:** Other worn items expansion
  (worn toggle); armor and shield cards open item details.
- **Spells tab** (decided in #662), changed: item sources are derived, so their "+ Spell", charges input and spell delete
  are hidden; captions name the item and where it is; the Wands section; an "Edit spells" chip on item sources in edit
  mode (editor option only); custom-source wording; **prepared-spell bolts glow amber** like live source bolts on the
  Gear tab. `SpellPicker.vue` gained a draft mode (`pickFor.draft.onPick`) so Attach spells reuses it; `spells.js`
  checks each item spell against the item's tradition.
- **Toy store** (`store.js`): `notCarried`, held items (wands and "Held items" count against hands), drawing an item
  takes it out of its container, `options`, `variants`, `settingsOpen`, and `shown()` (nickname or name) used in
  Breakdown labels and hand-limit messages.

## Variant rules in the planner and on the sheet (decided, #675: take D)

Free Archetype, Ancestry Paragon and Proficiency without level are live in Settings (`variants-prototype/variants.js`,
wired into `levelup-prototype/build.js` and the toy engine). `?var=A|B|C` still shows the rejected takes (A: rows next
to their sibling slot, flagged when the rule goes off; B: D without the tints; C: rows nested under the sibling slot, a
dialog asks per pick when the rule goes off); their floating switcher is unmounted.

1. **Slots.** Free Archetype adds an archetype-feat slot at 2 and every even level (GM Core p. 84); Ancestry Paragon an
   ancestry-feat slot at 1, 3, 7, 11, 15, 19 (Gamemastery Guide p. 192, legacy, OGL), on top of the normal ones. The
   picker for each offers only its own kind of feat. Turning a rule on adds empty slots at once (past levels become open
   steps) and a toast says how many and where; each toggle is one undo step, and the variant rules join the undo snapshot.
2. **Where they sit.** At the end of their level, under a small header in the rule's colour with its icon and name
   (Free Archetype purple `alt_route`, Ancestry Paragon teal `family_restroom`). **Every row a rule affects has a
   background tint in that colour**: its slots and whatever their picks grant (General Training's general feat), on the
   planner and on the Feats tab (whose chips keep the rule icon). Settings shows each rule's colour as a swatch.
3. **Turning a rule off.** Empty slots go. Filled picks go **dormant**: kept, struck through and dimmed (tint lighter),
   not counted on the sheet, not in Needs attention; what they grant goes dormant with them, and anything that leans on
   a dormant feat is flagged as usual. The header's icon and name are struck through, with "· off". The Feats tab lists
   them in a Dormant group. Turning the rule back on restores them.
4. **Deleting dormant picks.** A red trash can on the header deletes that level's dormant group; one on each dormant
   row (planner and Feats tab) deletes that pick. Deleting takes what the pick granted with it. When a group's last
   pick goes, its slots and header go too. Each delete is one undo step.
5. **Proficiency without level** (ships in the MVP, owner: it costs little). Every proficiency-based number, pets
   included, loses the level term. The Breakdown shows the **Level line struck through** with "not added: Proficiency
   without level" (the struck-line style the conditions Breakdown already uses). **Untrained is −2 by default** (GM
   Core's advice); Settings offers +0 (as Pathbuilder) under the toggle. A toast lists the changed numbers on toggle.
6. **Imports.** A Pathbuilder export with `Free Archetype <n>` or `Ancestry Paragon <n>` slot keys turns that rule on;
   Settings says "Turned on by the import".
7. **Plan pane look** (owner, same session, all takes): a hairline between neighbouring rows and above a group header
   (not under a level button), and a little more vertical padding on rows, Needs attention lines, level buttons and
   group headers.

Not decided here: Free Archetype's cap on Resiliency-type feats (half level, a warning) and the GM's "one shared
archetype" options; whether the untrained setting is per character (the prototype keeps it per session); how dormant
picks are stored in the native format and left out of the Pathbuilder export.

## Rune editing (decided, #673: take A, the slot board)

**Decided: take A** (owner, 2026-12-24), with everything listed below. A is the default; `?runes=B|C` still shows the
rejected takes as the record. Their floating switcher (`RuneSwitcher.vue`, which also holds the demo buttons listed at
the end) is no longer mounted, and neither is the gear bar (owner: the gear prototype, #668, was decided long ago;
`?gear=B|C` still works by URL). Code in
`src/features/critcrafter/runes-prototype/`; it replaces the #668 placeholder (`gear-prototype/RunesDialog.vue`,
`RuneRow.vue` and `RunePicker.vue` are gone). The Runes dialog opens from the item's "..." menu on the Gear tab (shields
too now) or from the rune chips on the Weapons and Defense cards.

Shared by all three takes (rules from the rune research, #672; toy numbers):

- **Slots and dormancy**: property-rune slots = potency, or the ABP potency bonus under ABP (owner). Runes past the slot
  count stay etched and are **dormant**; the list's order says which (the first N are active), so the user picks
  which (how: see Choosing dormant runes below, #704). The same rune can be etched twice, but only the highest copy counts
  (GM Core p. 225): Flaming under Greater flaming, or a second Flaming, is "not counted" (it still fills a slot). The
  picker hides an exact duplicate behind Show ineligible. Energy-resistant counts once per damage type; its type is
  chosen in the picker, which warns when the armor already resists that type.
- **Adding**: bought at its price, or with **Give for free** on (a toggle beside Show ineligible, under the search bar),
  added without paying (prices stay listed, struck through). No Craft option (owner): players who craft runes give them to themselves and do their own gold
  accounting, since crafting costs anywhere from half to full price depending on downtime. An upgrade costs the difference. Picker rules as everywhere: ineligible runes (level, rarity, usage
  such as thrown-only or not on clothing, already on it, can't afford) hidden behind Show ineligible. Shown, every
  reason is listed under the name and struck where it shows (owner): the level number (above your level), the price
  (can't afford; prices are also struck under Give for free), a rarity tag (uncommon, rare), a usage tag ("thrown
  only"), or the name (already on the item, lower than the rune on it). The rune already in the slot is tagged "on it
  now" and can't be picked again.
- **Moving**: to another item of the same kind, like for like (a fundamental swaps with the same fundamental; a property
  rune goes into a free slot, dormant, or swaps), 10% of the price (the higher of a pair), 1 day; into a new runestone
  (3 gp plus the fee); out of a runestone free (the stone is destroyed). Runestones show up in the picker.
- **ABP**: the fundamental-rune area becomes a teal band saying what ABP gives at this level; the item's real
  fundamental runes are listed as set aside (kept, not counted).
- **Shields** take only a reinforcing rune; Hardness, HP and BT include it. **Specific magic items** get a warning on
  property runes, not a block.
- **Cards**: the name carries the fundamental runes and the active property runes ("+1 striking flaming longsword");
  chips under it show dormant (moon) and not-counted (block) runes struck through. No add buttons on the cards (owner,
  after an "Add runes" chip was tried): runes are added from the item dialog's Runes button or the Gear tab's "..."
  menu. The item dialog's Runes button sits in the item's control row, between Where and the hands
  (Where gives up the width), as the glyph plus a "Runes" label. The − / + quantity control shows only on consumables and other stackables (torches);
  weapons, armor and other single items don't have it (owner). They are always one row per item: buying 3 daggers
  adds 3 daggers, and an import row that says "2 × Dagger" arrives as two daggers (the Imported character has one), each
  with its own runes, nickname and place (`gear.js` `stacks`, `splitStacks`). When coins hide every rune under Buy, the picker says so ("Nothing you can afford: you have …") instead
  of a bare "Nothing eligible", and offers no shortcut buttons: Give for free and Show ineligible are right there
  (owner). Defense gains a
  Resistances card from the worn armor's Energy-resistant runes.
- **Breakdowns**: armor potency is its own AC line named after the rune; a Strike's breakdown gains a Damage block (dice
  and where they come from, Str, each property rune; dormant and not-counted ones struck through with the reason).
- **Gear tab tidy-ups (owner, while refining A)**: no automatic bonus progression chip in the Gear summary (it forced the
  tab wider than its column; the switch is in Settings). A coin input selects its number on focus, so typing replaces it;
  Enter sets the value at once and leaves the box.
- **Bulk house rules (owner)**: two more rules in Settings, both off by default and per character like the others.
  *Weightless coins*: coins count no Bulk. *No bulk tracking*: the summary's Bulk bar and total go away entirely, and nothing
  is ever encumbered or over the maximum. Gear rows drop their Bulk subtitle too, and Not carried drops "doesn't count toward Bulk" (owner). A worn container's subtitle no
  longer says "worn" ("2.9 bulk (4 max) · first 2 free"): it is already under Worn and held. Turning No bulk tracking on turns Weightless coins off (one undo step), and its toggle is disabled (the reason in a tooltip, so
  the row keeps its height) until No bulk tracking goes off again. Neither is in the Pathbuilder
  export (it has no flag for them); CritCrafter's own format carries them. Settings marks such rules with a red
  "PB" pill with a no symbol before it (Material `block` icon) by the name (tooltip: Pathbuilder's data format has no support for the setting, so no Pathbuilder-compatible export carries it; `NoPbPill.vue`, also on the Attach spells to any item
  option) instead of repeating a caption.

The takes differ in the dialog:

- **A, slot board**: fundamental tiles, property-slot tiles (empty ones dashed, "+ Property rune"), a Dormant tray under
  them. Each tile's menu: Upgrade, Replace, Move to another item or a runestone (a transfer dialog), Remove. Changes
  apply at once.
- **B, workbench**: this item on the left; on the right a chosen partner: the rune catalogue (buy, or give for free), another
  weapon or armor, or a runestone. Select a rune on one side (and one on the other to swap) and press the arrow; the
  cost is on the button. Transfer is the main verb.
- **C, work order**: fundamentals as − / + steppers, property runes dragged above or below a slot line (immediate);
  additions, upgrades, moves and removals are staged on a work order with total price and days, applied together as
  one undo entry.

**Value** (owner): an item is worth its base price plus every rune on it, and its item level is the highest of the base
item and its runes (GM Core; the price rule still to be checked against the book). Dormant and not-counted runes count
(still etched); fundamental runes set aside by ABP don't; a runestone counts the rune it holds. The item dialog's header
shows the value and level, with the breakdown in a tooltip on hover; Sell pays half of it (`runeRules.itemValue`).

Demo buttons on the bar: Over slots (a longsword with a dormant Frost, opens its Runes dialog), Duplicate (Flaming under
Greater flaming), Runestone (Shock), Resistant clothes (+1 resilient, Energy-resistant fire and Shadow on the worn
clothing), ABP, Platinum.

## Choosing dormant runes (decided, #704: take A, sockets and shelf)

**Decided: take A** (owner, 2026-12-24). The user decides which property runes go dormant. Code in `../dormancy-prototype/`;
this replaces the property-rune area and "Make active instead of ..." menu that #673 left as a placeholder in `RunesA.vue`.

- **Sockets and shelf** (`DormSockets.vue`): one numbered socket per slot, dormant runes on a shelf under them. Drag a dormant
  rune onto a socket to swap the two, or click it and then the socket (Enter works too, Escape puts it down). With one socket a
  click swaps at once. Active runes can't be dragged down (tried and undone by the owner).
- **Until the user chooses**, the runes at the end of the list are dormant.
- **Notice** (`DormNotice.vue`): a change that leaves more runes dormant names the items and runes, with Show runes (a tab per
  item when there are several). It stays until closed or used, and undo clears it. Not shown for the item whose Runes dialog is open.
- **Files** (`runeFiles.js`): the saved character keeps one ordered list, active runes first, and no dormant flag. The
  Pathbuilder export writes every rune in that order; `extraDamage` and `display` carry only the active ones.

Rejected takes, by URL: `?dorm=B` (checklist, also a popover on the cards), `?dorm=C` (asks when slots run short), `?dorm=now`
(#673's menu). `?demo=one|two|lose|abp` runs a set-up and shows the demo bar; its Files button (`?files=1`) opens a
prototype-only panel with both files live. Neither is part of the design.

## Character library (decided, #695: take C with A's library page)

How a user lands in the editor and moves between characters, following the lifecycle decision
([#694](https://github.com/enmaku/portfolio-site/issues/694): explicit Save plus Autosave, each character in this browser or the
cloud). Code in `../library-prototype/`; `SaveButton.vue` replaces `SyncChip` in the top bar. **Take C is the decision**
(owner, 2026-12-24: "happy with the way C looks and feels"), and the page opens on it; `?lib=A|B` still shows the rejected
takes by URL. `?libdata=empty|few` (default few); a small demo bar signs in and out, marks the open character as
changed elsewhere (the next save asks Overwrite / Save as copy / Cancel) and arrives from the viewer's Edit button.

- **A, Library page:** the editor opens on a full-page list (folders and Saved filters on the left, a table with class
  and level, ancestry, folder, where it is saved, last edited; New character and Import on top). "Characters" in the
  top bar (or File, then Close) goes back.
- **B, Editor first:** no library page; the editor always has a character open (the last edited, or a fresh unsaved
  one), and Pathbuilder's hamburger menu holds New, Load character (a dialog with folders), Import and the file actions.
- **C, Library and tabs:** each opened character stays open as an in-app tab with an unsaved dot and a close button;
  the pinned first tab, **Library**, is A's library page (owner, 2026-12-24: "I like C conceptually but prefer the
  library page from A"). C's first home, a page of cards (`HomeC.vue`), is kept unmounted as the record.

**In the editor (owner's nitpicks):** file management lives in the Library tab only. The editor's one file control is a
split button at the far right, just left of Settings (`SaveButton.vue`), one outlined control with a small arrow: a floppy disk with Autosave off, Material Symbols
**Save Clock** with Autosave on (green once saved), a spinner while saving (the main part is then disabled, the arrow is
not); amber when there are unsaved changes or it was never saved. Clicking saves. The arrow's menu holds only Save, Viewer
link and the Autosave toggle. The status pills and the File menu are gone (close is the tab's ×). In the library,
the row action that copies a character is called **Duplicate** (the changed-elsewhere dialog keeps **Save as copy**,
owner); **Import from disk** sits left of Import from Pathbuilder (a character file opens as a new, unsaved tab), and
the row menu has **Export to disk** (downloads `<name>.critcrafter.json`; a stub file in the prototype). Folders (one level): **New folder** beside the Folders heading; hovering a folder
swaps its count for a pencil (**Rename**) and a red trash can (**Delete folder**, confirmed; its characters move to No
folder, none is deleted); names are unique, case ignored. Scrolling (owner): the library's action row (New character, imports, search, sort) stays
pinned and only the table scrolls; the left panel has the **Saved** filters on top, then the Folders heading, both
pinned, and only the folder list scrolls. (The large data set that showed the scrolling was removed during #697.) The icons are SVGs from `@quasar/extras/material-symbols-outlined`, since the site's Material Icons font has
no Save Clock.

Shared by all three: the first-save dialog (name, then this browser or the cloud; cloud needs sign-in), Autosave as a
top-bar chip and a File menu toggle, Unsaved changes on leaving (Save / Don't save / Cancel), final delete with what
goes with it, Move to folder, Move to cloud / this browser, Save as copy, the viewer link (cloud only), and the standing
line about clearing site data. Signed out, cloud characters stay listed, greyed, with **Sign in to open** (owner). Opening any character shows the toy wizard
with that character's name.

Owner answers so far (2026-12-24): the viewer shows an **Edit** button on the owner's own cloud characters (straight into
an editor tab) and hides it on anyone else's; URLs are `/projects/critcrafter/edit` (the library) and
`/projects/critcrafter/edit/<id>` (a character). Not built in the viewer here. *Superseded in part:* viewer links now open a read-only
copy in the desktop editor (owner, 2026-12-24; tickets #709 and #710), so the viewer's Edit button is in question.

## Sign-in, account and cloud status (decided, #697: the avatar menu, with a red save button)

Code in `../account-prototype/`. The page opens on it. `?user=out|google|email|unverified` picks who is signed in; the demo bar
switches that, the connection (online, offline, cloud failing) and "changed elsewhere". `?acct=B|C` shows the rejected takes (B one
right-hand panel for everything, C a full Account tab with a dialog for failed saves). A's own red banner for failed saves was
rejected too; it is in the first commit of branch `prototype/critcrafter-account`.

- **Entry point:** the far right of the tab strip, on every tab. Signed out, a **Sign in** button; signed in, an avatar whose menu
  has the identity, Move characters to the cloud…, Account… and Sign out. The library header's own chip and button are gone.
- **Sign in** is a small dialog: Continue with Google first, then email and password, Create account, Forgot password. It says what
  it is for ("Sign in to open “Ysolde Vane”") and carries on with that action afterwards. Wrong-password copy also points to Google, and
  the reset copy reads "If … has an account" (enumeration protection, #696).
- **Email confirmation gates the cloud:** a new email account can do nothing in the cloud until its link is opened. Google skips it.
- **A failed cloud save** fills the save button red, with a crossed-out cloud. Clicking retries; its menu says why and has Retry and **Save a
  copy in this browser** (which then becomes the open character). Changes stay in the tab, and it saves by itself on reconnecting.
- **Moving several characters** to the cloud: a checklist, nothing ticked, with the 100 cap. Only ever opened by the user.
- **Editor options** stay in Settings. Signed in they follow the account; signed out they belong to this browser. At sign-in the
  account's options win. Attach spells to any item is off by default.
- **Signing out** with unsaved changes in a cloud character asks: Save and sign out, Don't save, Cancel.
- **Account dialog:** identity, Sign out, Delete my cloud characters (keeps the account and browser characters), Delete my account (names
  Time Tracker and Game Manager; confirmed with Google or the password).

## Import, re-import and restoring a backup (decided, #698: take B, the report in the planner)

Code in `../import-prototype/`. `?imp=A|C` still shows the rejected takes (dialogs; a compare page), and
`?use=2|3` the rejected ways to match a number. The floating bar's canned ids and files are demo only: nothing is fetched or parsed.

- **Starting:** Import from Pathbuilder opens a popover that takes an id or a link, with the viewer's recent ids. Import from disk,
  or dropping a file anywhere on the page, takes Pathbuilder JSON, a CritCrafter file or a backup. Errors show in the popover.
- **Asked first, only when it applies:** you already have this character (Cancel, Replace mine, or **Import as new**, the main button),
  and whether to copy the pet choices made in the viewer (on by default). Replacing drops the CritCrafter edits and keeps the folder,
  viewer link and table state.
- **Matching:** the Pathbuilder id is stored privately with the saved character, never in an exported file. A Pathbuilder file has
  no id, so it matches by name. (The prototype only matches names.) The original export is not kept; import again if it's needed.
- **From the import (n)** is a section at the top of the planner, in groups: **Enter again** (Pathbuilder's version was illegal),
  **Numbers that differ**, **Not chosen** (left open by Pathbuilder, pets included), **Guessed**, **Unsupported** (gear included).
  A row opens that choice's dialog, the stat's detail dialog, or the tab that holds it; nothing scrolls or flashes. Needs attention
  rows now do the same (this replaces #669's scroll and flash).
- **Settling a row:** Enter again and Not chosen must be filled in. The rest are accepted, one by one or with Accept all. Settled rows
  stay with a green check, so any of them can still be changed or taken back.
- **A number that differs** has a switch, "20 CritCrafter | 21 Pathbuilder". Pathbuilder's number is reached with a custom modifier,
  spelled out under the switch and labelled "to match Pathbuilder" in the stat's detail dialog, where a trash can removes it. Going back
  restores the user's own earlier modifier. While an Enter again choice is missing the switches are locked, and an amber note says why.
- **Finish import** saves. It and the save button are locked, with the number left, until every row is settled and Needs attention is
  empty, so a finished import has no yellow on it. A new character then asks where to save; a replaced one saves in its place. Autosave
  waits for that first save. Leaving earlier offers Cancel or Discard import: an unfinished import isn't stored anywhere.
- **CritCrafter files** have no report and are never locked: they ask where to save as soon as they open.
- **After saving** the section goes away; the Details tab reopens it.
- **Restoring a backup** adds characters, skips identical ones and never replaces everything. For one that differs it asks Keep both
  (the default), Keep mine or Use backup's, and it asks whether to restore to this browser or the cloud.
- **Unsupported is blue everywhere** (it was yellow on some gear and casters). Yellow means something needs the user.

## Export, viewer link and backup (decided, #699: take A, the export dialog)

Code in `../export-prototype/`. `?exp=B|C` still shows the rejected takes (B submenus that act at once, losses in a toast, backup by ticking
rows; C one side panel for the link, both files and a backup checklist). `?impdemo=1` brings the import bar back. The files are stubs, and the lists
of losses are canned per character, plus the open character's real house rules, dormant picks and Initiative modifier.

- **Export…** in a Library row's menu opens a dialog: **CritCrafter file** (the default, `<name>.critcrafter.json`) or **Pathbuilder JSON**
  (`<name>.pathbuilder.json`). Export is only in the Library, not in the editor.
- **What Pathbuilder can't hold** is listed in the dialog before exporting, under two headings: **Left out** (not in the file at all, with the
  red PB pill) and **Simplified** (in the file with less detail). The format row shows the count. With nothing lost, it says everything fits.
- **Export uses the last saved version**, as the viewer link does.
- **Viewer link…** (row menu and the save button's menu) is its own dialog: the link, Copy link, Open, and **New link…**, which asks first because
  the old link stops working. A browser character is offered Move to cloud (signing in first), then sees its link; a never-saved one is offered Save….
- **Back up all characters** is pinned under the folder list, with the download icon (owner: a cloud icon reads as an upload). It always holds every
  character, in one file with their folders; restoring picks which ones. Signed out, it asks first: Cancel, back up only the browser's, or Sign in.
- Table state is in none of these files.

## A character opened from a viewer link (decided, #709: take A, a tab with the editing controls gone)

Code in `../view-prototype/`. `?view=ok|own|gone|newer|offline` is what the link leads to. `?ro=B|C` still shows the rejected takes (B a page
of its own without tabs or planner, where nothing can be changed; C the whole editor greyed and locked, with a banner). `?expdemo=1` brings the
account bar back.

- **Where:** a tab beside the visitor's Library, with an eye icon, and a Read-only chip by the name.
- **Editing controls are absent**, not greyed. A plan row opens its text instead of its picker; levels and rows with nothing chosen, warnings and
  import tags are left out; Settings lists only the variant rules that are on.
- **Table state can be played with** (HP, conditions, slots, rests, held and worn items, with undo) and is dropped with the tab.
- **Save a copy** stands where the save button is. It asks for a name and a place, as a first save does (the cloud signs in first). The copy takes the
  tab's place and is an ordinary character; it doesn't follow the original.
- **Your own link**, signed in, opens your character for editing. Signed out, you are a visitor like any other.
- **Dead link, newer format, no connection** are full-page messages in the tab.
- **Visitors never see the Rules updated banner.**
- Components mark controls with `data-edit`, `data-play` and `data-playonly`; `view.css` decides what each take does with them.

## Still open (not decided by this prototype)

Runes (placeholder dialog; own research and prototype tickets); how the export projects gear (nicknames, containers, worn and invested, attached spells, coins)
and spellcasting (heightened and repeat preparations, repertoire ranks, custom and item sources into Pathbuilder's
`spellCasters` and its `Other Spells (Staves etc)` pseudo-caster); undo for
spell edits; how other classes' level-up spell choices and the spontaneous repertoire look (#669 modelled only the wizard's
spellbook, and decided they are a plan step); accessibility; mobile (out of scope, see
map #640).

## Provenance

The spellcasting work was built on branch `prototype/critcrafter-spellcasting` (first commit `be9b722` has all three
Spells structures; later commits are the S1 iteration with the owner).

Built across rev 1 to 13 on the throwaway branch `research/editor-layout-prototype` (history of the rejected first
attempts and the iteration with the owner). That branch is the primary source if the history is ever needed.
