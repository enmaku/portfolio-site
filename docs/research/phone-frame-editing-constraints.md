# Phone-frame shell: constraints for a CritCrafter editing UI

Research for wayfinder ticket #652 (map #640). Repo reading only, at commit `fce51bc` on `main`; no dev server or tests were run. Paths are relative to the repo root. Anything not read in source is marked **unverified**.

Note on sources: there is **no ADR** for the desktop phone frame (`docs/adr/` has 0001 to 0032, none about it). The frame is specified in the `CONTEXT.md` glossary entry "Desktop phone frame" (`CONTEXT.md:167-169`) and implemented under `src/layouts/projects/`.

## 1. The shell an editor inherits

### Phone frame (desktop, `md+`)
- Activates at viewport width >= 1024px (`src/layouts/projects/desktopPhoneFrame.js:2,26-28`). Column is 390px wide with a 24px minimum gutter (`:5,8,34-41`). Height is `min(90dvh, width * 19.5/9)` (`:11,14,48-55,80`). Below `md` the shell is full-bleed (`CONTEXT.md:169`).
- The column is a flex box with `overflow: hidden`, 14px radius, 1px edge and shadow (`src/layouts/projects/ProjectShellLayout.vue:164-176`; constants `src/layouts/projects/projectShellFrame.js:14-22`). Every direct child of the frame is forced to `overflow: hidden; display: flex; flex-direction: column` (`ProjectShellLayout.vue:178-196`). An editor page must scroll in its own inner container; the page itself cannot scroll.
- Quasar's flex grid uses the browser viewport, not the column. `src/css/project-shell-frame-grid.scss:7-39` clamps `col-sm|md|lg|xl-*` to full width (or the `col-N` width) inside the frame. Responsive grid classes in an editor are forced to xs behaviour on desktop; use plain `col-N`.
- Overlays: while the frame is active, Quasar's global-nodes target is reparented into `#project-shell-frame-portal`, an absolutely positioned `inset: 0` layer at `z-index: 6000` (`ProjectShellLayout.vue:110-115,198-215`; `src/layouts/projects/projectShellOverlayPortal.js:25-49`). `q-dialog`, `q-menu` (so `q-select` popups) and `Notify` toasts are therefore clipped to the column. `CONTEXT.md:169` states this is intended.
- Viewport-unit trap: overlays inside the frame still measure `vh`, not the column. `.cc-sheet--host { max-height: 85vh }` (`src/features/critcrafter/detail/CritcrafterSheetHost.vue:98-101`) and `.cc-sheet { min-height: 30vh }` (`src/features/critcrafter/components/critcrafter.css:21`) are viewport-relative, while the column is capped at `min(90dvh, width*19.5/9)`. A taller editor sheet could overflow or clip against the column. Prefer percentages of the portal layer, or the frame CSS variables (`--project-shell-phone-frame-height`, `desktopPhoneFrame.js:16-20`).
- Fullscreen toggle: a shared shell capability that exits the letterbox (`CONTEXT.md:161-163`; `provideProjectShellMobilePlayFullscreenChrome()` is called at `ProjectShellLayout.vue:25`). A grep for `Fullscreen` under `src/features/critcrafter` and in `src/pages/projects/CritcrafterPage.vue` found nothing, so CritCrafter does not appear to expose it. **Unverified** beyond that grep.
- Browser back is trapped by the shell (`ProjectShellLayout.vue:27`; `src/composables/useTrapBrowserBack.js:14-30`): back pops a sentinel and re-pushes it, so the back button never leaves the page. An editor cannot rely on back to close a sub-screen; it needs in-UI navigation (as the sheet stack does with its own Back button, `src/features/critcrafter/detail/sheetStack.js:28-32`).
- Route: one page, `/projects/critcrafter`, child of `ProjectShellLayout` (`src/router/routes.js:53-61`). `src/pages/projects/CritcrafterPage.vue:62-73` switches Landing, Loading, Failure or Viewer from `useSheetLoader` and the `?id=` / `?hero=` query. The route is specified as stable and shareable with no extra state (`docs/critcrafter/SPEC.md:32`), so an editor route or mode is a spec change.

### Real phone viewport
- `index.html:12` sets `user-scalable=no, initial-scale=1, maximum-scale=1, width=device-width` and adds `viewport-fit=cover` **only** for Cordova/Capacitor builds. In the plain browser build `env(safe-area-inset-*)` is therefore expected to be 0 (standard `viewport-fit` behaviour; **unverified on device**).
- The shell uses `min-height: 100dvh` (`ProjectShellLayout.vue:131-142`), so the layout tracks dynamic browser chrome but not the virtual keyboard (section 4).

## 2. Safe areas and the bottom bar

- CritCrafter code has **no** `env(safe-area-inset-*)` use (grep in `src/features/critcrafter`: none). Other projects use it at the bottom only: `src/css/gm-ui.scss:49,142`, `src/css/tt-ui.scss:12`, `src/pages/projects/GameTimerPage.vue:268`, `MovieVotePage.vue:242,254`, `TimeTrackerPage.vue:355`, `GameManagerPage.vue:238`. Pattern to copy: `padding-bottom: max(16px, env(safe-area-inset-bottom, 0px))`.
- The bottom bar is `src/features/critcrafter/components/CritcrafterBottomBar.vue:10-53`: a `<nav>` 64px tall, `flex: none`, `margin: 0 8px 8px`, 18px radius, one `<button class="col">` per tab, 48px min height, 11px labels. It is **floating** (inset margin), has no safe-area padding, and is a flex sibling beneath the single scroll area (`components/CritcrafterViewer.vue:60-81`; CSS `:84-97`: viewer `overflow: hidden`, `.cc-scroll` is the only scroller).
- Tabs are a fixed registry: `TABS` in `src/features/critcrafter/viewer/viewerModel.js:2-9` (stats, skills, gear, spells, actions, pets). `visibleTabs` hides Spells when empty and Pets unless `PETS_TAB_ENABLED` (currently `false`, `:12`). Each key maps to a screen in `screens/index.js:12-19`, and every screen takes one prop, `sheet`. Layout doc: loading hides the bar (`docs/prototypes/critcrafter-viewer-layout.md:100`); Spells hides when empty (`:103`).
- Six equal columns is already tight at 390px; an "Edit" tab or editor-specific tabs would squeeze it further.
- Vertical budget: the pinned topper (`components/CritcrafterTopper.vue:35-61`, `flex: none`, plus optional shield row) and the 64+8px bar leave the scroll area small on a short frame; an on-screen keyboard shrinks it more.

## 3. Existing sheet, dialog and picker components

All paths under `src/features/critcrafter/` unless noted.

| Component | Where | What it is | Reuse for editing |
| --- | --- | --- | --- |
| Shared sheet stack | `detail/sheetStack.js:1-40`, rendered by `detail/CritcrafterSheetHost.vue:22-94` | One `q-dialog position="bottom"` showing the stack top; two kinds only, `breakdown` and `detail`. Body is hard-coded per kind (`:40-92`); view builders are `detail/breakdownModel.js` and `detail/featuresModel.js`. | Chrome (header, Back arrow, `.cc-sheet` card, 48px rows) is reusable; the body is not generic. An editor needs a new `kind` or its own host. |
| `.cc-sheet` | `components/critcrafter.css:21` | Full-width bottom card, 16px top radius, `min-height: 30vh`. Unscoped because dialogs portal. | Reusable shell style (review the `vh`). |
| HP keypad | `components/CritcrafterHpKeypad.vue:66-93` | `q-dialog position="bottom"`, `q-btn-toggle` mode switch, custom 3x4 digit pad (`:81-88`, max 4 digits `:53`), Apply disabled at 0, emits `apply(mode, amount)` and closes. | Template for integer entry **without the native keyboard**. It is HP-specific (modes, status line, help text `:89`) and non-negative integers only: no minus, no decimals. Extract a generic number pad. The "child emits, viewer owns state" wiring is at `components/CritcrafterViewer.vue:30-49`. |
| Usage boxes | `components/CritcrafterUsageBoxes.vue:1-50` | One 48px+ tap target cycling 0..max then reset; compact `k / n` above 5. | Direct reuse for small counts; awkward for large ranges. |
| Entry row | `components/CritcrafterEntryRow.vue` (slots `controls`, `stats`) | Name, traits, stat text, right-side controls, `@open` for detail. Used by `screens/GearScreen.vue:63-171`. | Reusable list row; add edit/delete controls via the `controls` slot. |
| Equip buttons | `components/critcrafter.css:11-13`; `screens/GearScreen.vue:93-163` | 48px icon toggles with `aria-pressed`. | Reusable toggles. |
| Expansion groups | `screens/GearScreen.vue:63`, `.cc-exp` (`critcrafter.css:7-9`) | `q-expansion-item` with caption. | Reusable sectioning. |
| Landing input | `components/CritcrafterLanding.vue:23-38` | `q-input dark filled autofocus`, Enter to submit, `error-message`. The only text input in the feature. | Template for text fields; `autofocus` opens the keyboard on load. |
| Pet picker | `screens/PetsScreen.vue:47-60` | `q-select dark filled dense emit-value map-options`. The only `q-select`. The Pets tab is disabled (`viewer/viewerModel.js:12`). | Template for dropdown pickers. |
| Reset confirm | `components/CritcrafterRests.vue:30-` | `$q.dialog({ dark: true, title, message, ... })`; Dialog plugin enabled at `quasar.config.js:132`. | Reuse for delete/discard confirms. |
| Toasts | `screens/GearScreen.vue:35-38`; `components/CritcrafterRests.vue:20-24` | `$q.notify({ message, icon, timeout })`. | Reuse for "saved"/undo messages; they anchor inside the column (`src/layouts/projects/projectShellLayoutNotify.js`). |
| Stat tap | `detail/StatNumber.vue` | Dotted-underline 48px target opening the breakdown. | Conflicts with tap-to-edit (section 7). |

Quasar components **not used** anywhere in `src/features/critcrafter`: `q-date`, `q-time`, `q-slider`, `q-option-group`, `q-checkbox`, `q-toggle`, `q-popup-edit`, `q-stepper` (grep of `.vue` files found only `q-btn-toggle` x3, `q-select` x1, `q-input` x1). Quasar plugins registered: `Notify`, `Dialog` only (`quasar.config.js:132`).

Quasar components that suit mobile pickers (general Quasar knowledge, **not verified against this repo's Quasar version**): `q-select` (with dialog behaviour on phones, which fits the portal), `q-btn-toggle` (already used), `q-option-group`, `q-slider` for bounded values. `q-popup-edit` renders a `q-menu`, which clips against the column.

## 4. Virtual keyboard behaviour

- No repo code handles the virtual keyboard: no `visualViewport`, `interactive-widget`, `virtualkeyboard` or resize listeners (grep over `src` and `index.html`: none). The viewport meta has no `interactive-widget` key (`index.html:12`).
- Expected consequences (general browser behaviour, **unverified on device**): on iOS Safari the layout viewport does not shrink when the keyboard opens, so a bottom `q-dialog` and the floating bar can be covered; on Android Chrome the visual viewport shrinks and `dvh` may not follow. In the desktop frame none of this occurs, so bugs only show on real phones.
- Existing avoidance: the HP keypad uses a **custom digit pad, not a native input**, so no keyboard opens (`components/CritcrafterHpKeypad.vue:81-88`). The only real text field is the landing id input (`components/CritcrafterLanding.vue:23`), on a screen with no bottom bar. Other projects use `inputmode="decimal"` / `"search"` (`src/features/game-manager/components/GameManagerSessionScoringPanel.vue:51`, `src/features/movie-vote/components/MovieSearchField.vue:19`, `src/features/game-manager/components/GameManagerCatalogSearchField.vue:22`), a pattern for number fields.
- Layout hazard: the viewer root is `overflow: hidden` with topper and bar pinned (`components/CritcrafterViewer.vue:84-97`); a focused field inside `.cc-scroll` relies on browser scroll-into-view in a reduced area. Options: pads and pickers instead of text, hide the bar while a field is focused (loading already hides it, layout doc `:100`), or use a full-page overlay like `.gm-flow-overlay` (`src/css/gm-ui.scss:24-34`: `position: absolute; inset: 0; z-index: 40` inside the frame; the shell's precedent for a full-page flow within the phone frame).

## 5. Table state and local storage

- `src/features/critcrafter/safeLocalStorage.js:6-12` returns `localStorage` or `null` (even reading the property can throw). Used by `viewer/recent.js:2,11,28` and `table/tableStorage.js:6,13`.
- Keys: `critcrafter:table:<id>` (`table/tableStorage.js:8,16`) and `critcrafter:recent` (`viewer/recent.js:4`, max 3).
- `table/tableStorage.js:13-48`: `load` / `save` / `clear` with an in-memory `Map` that always carries the session; storage failures (private mode, quota) are swallowed; an empty delta object removes the key (`:29-33`).
- Store `src/stores/critcrafterTable.js:17-60`: Pinia; `open(id, sheet)` loads and clamps (`:36-41`); `_commit` persists `toStored(sheet, state)` after each change (`:44-50`). Keyed by Pathbuilder id, or `sot:<slug>` for heroes (`src/pages/projects/CritcrafterPage.vue:33-36`; SPEC `:32`).
- **Deltas only**: `table/tableState.js:6-9`: `toStored` keeps only deltas from `initialState(sheet)`; `resolveState` clamps to the **current** sheet's maxima and drops unknown keys. `TableState` shape: `tableState.js:11-18` (hp, tempHp, focusUsed, slots, consumed, held, grips, armor, shield, shieldRaised, shieldHp, pets).
- The sheet itself is never stored: every load refetches Pathbuilder and re-posts to the function (SPEC `:32`; layout doc `:102`); `CONTEXT.md:23`: "Avoid: Storing or caching an export anywhere".
- Consequences for editing: (a) nowhere to persist an edited sheet, only deltas against a sheet fetched elsewhere; (b) `resolveState` silently discards out-of-range values (layout doc `:102`: no migration UI or notice); (c) localStorage is per device, no sync (`CONTEXT.md:111`) and may be unavailable, so a persistent editor needs a visible "not saved" state; (d) `Reset tracking` (`components/CritcrafterRests.vue:30-`, store `resetTracking`) clears the whole record for an id, which would erase edits stored beside tracking.

## 6. Where the viewer is explicitly read-only

- `src/features/critcrafter/CONTEXT.md:3`: "It shows a character; it does not create or edit one." `:11` "Avoid: Character builder or editor". `:15` "Does no rules lookup and no derived-stat math beyond recombining sheet numbers with table state". `:17` "Avoid: Computing bonuses client-side". `:49` "Avoid: ... hand-editing fixtures". `:111` Table state is "the one exception to 'read-only'".
- `docs/critcrafter/SPEC.md:52`: read-only "means no creating or editing sheet contents"; table state stores deltas "so the sheet stays the source of truth".
- `docs/critcrafter/SPEC.md:156` out of scope for v1: "client-side lookup or derived-stat computation; editing sheet contents or anything resembling the character builder; condition tracking and per-day ability tracking; pasting or uploading an export; ... pet advancement or editing; pet inventory management".
- `docs/critcrafter/SPEC.md:32`: pasting or uploading an export is not in v1; nothing cached client-side; one stable route with no extra state.
- Layout doc: no conditions (`:80`), daily-use abilities not tracked (`:81`), trait chips plain labels (SPEC `:52`); warnings have no viewer UI (`src/features/critcrafter/CONTEXT.md:65`).
- Sheet schema `docs/critcrafter/sheet.schema.json:5` invariants: breakdown amounts sum to the value; arrays are in display order; deterministic keys `<section>:<normalised-name>#<nth>` (a renamed item changes its key and orphans stored deltas); rules text is sanitised HTML; additive evolution; unknown `schemaVersion` shows "reload to update" (`viewer/loadSheet.js:3-4,16`).
- The prototype pages are throwaway (layout doc `:3-14`; SPEC `:52` says not to build on them).

## 7. Reuse, and the assumptions an editor breaks

### Reusable as is
- Shell: `ProjectShellLayout`, frame, overlay portal, toasts, `q-dialog position="bottom"` sheets all work inside the frame.
- `critcrafter.css` styles, `CritcrafterEntryRow`, `CritcrafterUsageBoxes`, `CritcrafterTraitChips`, `CritcrafterRankPips`.
- Architecture: pure rule module (`table/tableState.js`) + Pinia store + `tableStorage` with memory fallback + view-model helpers (`table/tableView.js`, `viewer/screenModel.js`) + thin `.vue` files; tests are `node:test` with no component tests (layout doc `:109`).
- The HP keypad's pad-and-apply pattern for integer entry without the native keyboard.

### Assumptions an editor would break
1. **Read-only / no creation** (`CONTEXT.md:3,11`; SPEC `:156`). Editing sheet contents is explicitly out of scope; a scope decision more than a technical one.
2. **Sheet is the sole source of truth, refetched on every load, never stored** (SPEC `:32,52`; `CONTEXT.md:23,113`). Edits need a new store for sheet content (or an overlay on the fetched sheet) and a merge rule when the upstream export changes.
3. **No client-side derivation** (`CONTEXT.md:15,17`). Every derived number comes from the Firebase function with a breakdown summing to the value (schema `:5`). Editing level, abilities, ranks or gear needs either a function round trip or client-side PF2e math that the project forbids.
4. **Table state is deltas clamped to the sheet's maxima** (`tableState.js:6-9`). Editing maxima (max HP, slot counts) conflicts with both.
5. **Keys derive from export names** (schema invariant 3). Renames and new items need stable identity in an edit model.
6. **Fixed bottom-bar tabs, one `sheet` prop per screen** (`viewerModel.js:2-32`; `screens/index.js:12-19`; `CritcrafterBottomBar.vue`). No mode concept, no Save/Cancel place, six tabs already crowd 390px.
7. **Taps are overloaded.** Number tap opens a breakdown (`detail/StatNumber.vue`), row tap opens detail, HP tap opens the keypad, usage boxes cycle, equip icons toggle. Edit mode must rebind these or add a separate edit control per row.
8. **Pinned topper + bar + `overflow: hidden`** (`CritcrafterViewer.vue:84-97`) leave a small scroll area and no keyboard handling (section 4).
9. **One route, no extra URL state, back trapped** (SPEC `:32`; `useTrapBrowserBack.js`). Edit flows need in-UI navigation and cannot be deep-linked without a spec change.
10. **Sheet host and keypad are read-only or HP-specific** (section 3); `vh`-based heights need review inside the frame.
11. **Weak persistence guarantees**: no sync, storage may be unavailable (`safeLocalStorage.js:3`), `Reset tracking` wipes the record, Recent keeps 3 ids. Edited data needs a visible save state and probably export; pasting or uploading an export is itself out of scope (SPEC `:32`).
12. **Corpus is server-only** (`src/features/critcrafter/CONTEXT.md:37-39`; ADR 0031): pickers for feats, spells or items cannot be populated client-side without a new function endpoint or a shipped subset. SPEC `:36` records shipping the corpus to phones as rejected (about 6 MB gzip).
13. **Pets tab is switched off** (`viewerModel.js:11-12`, "not working properly"), so pet editing would build on a disabled feature.

### Unverified / not checked
- Real-device behaviour for safe areas, virtual keyboard and `dvh`.
- Whether the browser fullscreen toggle is surfaced anywhere in CritCrafter (grep found no use).
- Quasar-version-specific picker behaviour (`node_modules` not read).
- `functions/critcrafter/` internals (not read; this ticket concerns the front-end shell).
