# Desktop editor layout prototype (reference, not production)

The UI prototype that settled the **Desktop editor's** layout and flow (decision ticket
[#659](https://github.com/enmaku/portfolio-site/issues/659), map [#639](https://github.com/enmaku/portfolio-site/issues/639)).
**Variant A is the decision.** B and C are kept only as the record of what was rejected.

It is kept in the codebase on purpose: it embodies many small design decisions (made with the owner, live) that
are expensive to rediscover. The real editor should **lift components and layout from here**, replacing the toy
store and engine with the real ones. It is not wired into navigation and must not ship to users as-is.

Run it: `npm run dev`, then open `/projects/critcrafter-editor-prototype?variant=A&char=levelup`
(`variant` A/B/C, `char` new/levelup/import; arrow keys cycle variants; Escape closes dialogs). Everything is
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
   is its own independent scroll area under a fixed header. At 1600px and wider the reference area splits into two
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

## Still open (not decided by this prototype)

The Gear tab has no equip controls yet; spell slot and focus-pool tracking (the rest toast mentions them) is not
modelled; level-up flow beyond picking into planner slots; the real catalogue size and the picker's performance
over thousands of entries; accessibility; mobile (out of scope, see map #640).

## Provenance

Built across rev 1 to 13 on the throwaway branch `research/editor-layout-prototype` (history of the rejected first
attempts and the iteration with the owner). That branch is the primary source if the history is ever needed.
