# CritCrafter Desktop editor: automated UI sweep — spec

**Source map:** [#811](https://github.com/enmaku/portfolio-site/issues/811) · **Editor spec:** [#714](https://github.com/enmaku/portfolio-site/issues/714) · **Docs decision:** [#815](https://github.com/enmaku/portfolio-site/issues/815)

**Research catalogs (on their branches, never merged):**
- [#812](https://github.com/enmaku/portfolio-site/issues/812) — `research/ui-sweep-code-paths` — `docs/research/ui-sweep-code-paths.md`: 992 boundary entries that open a choice or grant, nested choices, per-category lists.
- [#814](https://github.com/enmaku/portfolio-site/issues/814) — `research/ui-sweep-tables` — `docs/research/ui-sweep-tables.md`: 86 hand-authored tables (43 step-opening + `table:deities` row), 39 correction files with 651 corrections, 18 engine slot sources, 12 slot kinds.
- [#813](https://github.com/enmaku/portfolio-site/issues/813) — `research/ui-sweep-open-tickets` — `docs/research/ui-sweep-open-tickets.md`: what #765, #799 and #800 added after the earlier bases, pending coverage (675 entries), open-ticket re-check.

> **Every sub-issue of this spec is a sweep task, not an implementation ticket.** They do not change application code, do not fix bugs, and do not open product PRs. Each task drives the editor's public UI in a real browser, records findings in the sweep report, and authors its share of the end-user help pages and screenshots. See "Working these tickets: tasks, not implementation" below.

## Problem Statement

The CritCrafter Desktop editor ([#714](https://github.com/enmaku/portfolio-site/issues/714)) is a very large, complex UI: 29 classes and their choice trees, 248 heritages, 1,274 ancestry/general/skill feats, 1,291 gear entries, 73 runes, 7 pet kinds, 12 spellcasting sources, 42 conditions, plans of up to 90 steps, and import, export, sharing, account and settings screens around them.

The engine and rules bundle are covered by unit tests and the coverage gate, and a small browser suite covers creating, saving, signing in, viewer links and upgrades. Nothing exercises the editor exhaustively through its real UI. A player could hit a dead end, a missing control, an unclickable dialog, a wrong or stale number, a collapsed layout, an unreadable screen or a spec deviation anywhere across that surface and no automated test would notice. Without that evidence the editor cannot be called release-worthy, and there is no end-user documentation for it.

## Solution

An automated UI testing sweep, run as a graph of nested **AFK sweep tasks** by a driver that mirrors `/implement-spec`, plus the end-user documentation produced as a byproduct:

- One task per UI area drives the editor through its **public UI** in real headed Chromium (Playwright) at **1920×1080**, against one shared dev server + Firebase emulators environment, with its own browser context and isolated data.
- Sweep tasks build characters by clicking through the UI and load committed fixtures for pre-built states (hybrid spine). They follow the research catalogs so every class, ancestry, variant, pet, spellcasting source, feat type, gear category, condition, hand-authored table row, engine slot source and late-landing import path is exercised at least once — every existing editor behavior, plus the traps the catalogs record.
- Findings go into one report at `docs/critcrafter/ui-sweep-report.md`: a per-area section, a coverage matrix, and an indexed findings list where each finding carries severity, category, steps to reproduce, expected vs actual, and a screenshot. The sweep **reports; it never fixes**. The owner prioritizes the findings and then takes them through `/to-tickets` or `/triage`.
- While sweeping, each area task also captures screenshots and writes task-oriented help pages plus their frontmatter under `docs/help/critcrafter/`, assembled by a final task. The docs are the first form of the future help section; no help UI is built.
- The sweep is the first verification step of the owner's manual testing and sign-off ([#809](https://github.com/enmaku/portfolio-site/issues/809)).

## User Stories

**Sweep scope and matrix**

1. As the project owner, I want the editor's whole UI swept in a real browser, so that I can trust what a player clicks rather than only what unit tests call.
2. As the project owner, I want every app function exercised the way a user performs it, so that I know the editor is complete enough for release.
3. As the project owner, I want to see that a user can click through the UI and create basically any legal character, so that no class, ancestry, feat or option traps a player.
4. As the project owner, I want mechanic coverage — every class, ancestry, variant rule, pet kind, spellcasting tradition × prepared/spontaneous, feat type, gear category and condition at least once — so that the sweep's breadth is demonstrable.
5. As the project owner, I want a few representative classes leveled all the way from 1 to 20 and the rest built shallowly (1–3), so that deep level-up flows and class-specific screens are both exercised.
6. As the project owner, I want characters created through the UI as well as committed fixtures loaded for pre-built states, so that creation and pre-existing data paths are both tested.
7. As the project owner, I want a representative subset of the committed Pathmuncher exports plus the committed Pathbuilder exports and hand-built characters used as fixtures, so that imports work without live network calls.
8. As the project owner, I want no live Pathbuilder network access in the sweep, so that runs are deterministic and safe.
9. As the project owner, I want the Desktop editor swept as the primary surface and the mobile viewer and sheet function swept secondarily, so that the primary product gets the bulk of the attention.
10. As the project owner, I want each sweep task to drive only the public UI, so that findings reflect what a user can actually reach.
11. As the project owner, I want each browser task at 1920×1080 in the default light theme, so that the editor's full split layout is evaluated as designed.
12. As the project owner, I want the sweep to follow the three research catalogs, so that every choice, grant, table-driven step and late-landing path is checked rather than guessed.
13. As the project owner, I want the catalog traps (OGL Kineticist, imported followers/swarm/horde, pending coverage entries, display-only shield HP, absent material picker, focus/innate with no plan step, daily slots only at current level, the Oracle feat-slot fix, import-only panels) carried into the task briefs, so that known hard paths are not skipped.

**Running the sweep**

14. As the project owner, I want sweep tasks to be AFK (agent-only), so that the sweep can run unattended.
15. As the project owner, I want the sweep task graph as nested tickets with native blocking edges, so that the frontier is visible in the tracker.
16. As the project owner, I want a foundation task that builds the shared sweep harness first, so that every area task uses the same environment and helpers.
17. As the project owner, I want one task per UI area blocked only by the foundation task, so that the areas can run concurrently.
18. As the project owner, I want a final assembly task blocked by every area task, so that the report and docs are assembled in one last step.
19. As the project owner, I want 2–4 concurrent browser subagents on one shared environment, so that the sweep finishes faster without starving the machine.
20. As the project owner, I want each task to get its own browser context with isolated storage and its own character/account names, so that concurrent tasks do not collide.
21. As the project owner, I want each task to work on its own branch and merge only report and doc sections back, so that concurrent tasks never touch app code.
22. As the project owner, I want each task brief to name its area scope, catalog slice, fixtures, report section and help pages, so that a fresh subagent has everything it needs.
23. As the project owner, I want the tasks executed in the style of `/implement-spec` (task graph, claim, frontier, subagents) but landing report sections rather than code, so that the orchestration is familiar.
24. As the project owner, I want no shared-state stalls when several tasks run, so that the frontier keeps moving.

**Coverage by area**

25. As a player, I want the library flows (new character, duplicate, folders, move between browser and cloud, delete, export, viewer link, search and sort) exercised, so that character management works.
26. As a player, I want creating a character through ancestry, heritage, background, class, boosts, skills, languages and details exercised, so that the first-run flow has no dead ends.
27. As a player, I want the level-up flow through all 20 levels — planned levels, the step dialog, "Needs attention", one-click repairs and retraining — exercised, so that planning and repair work.
28. As a player, I want the sheet and breakdown (numbers, tap-to-explain, custom modifiers, situational bonuses) exercised, so that the numbers are trustworthy.
29. As a player, I want gear and inventory (add, buy, sell, containers, Bulk, investment, worn/held/not carried, coins, item dialog) exercised, so that inventory organization works.
30. As a player, I want rune editing (etch, dormant runes, transfers, materials and ABP bands) exercised, so that rune management works.
31. As a player, I want spellcasting (prepared, spontaneous, focus, innate, archetype casters, item sources, custom sources, slot changes, heightened and signature spells) exercised, so that casting works for every tradition.
32. As a player, I want pets of every kind (companion, familiar, eidolon, construct, follower, swarm, horde) exercised, so that pet choices and cards work.
33. As a player, I want conditions and table state (HP, temp HP, rests, shield, slots, charges, condition picker and strips, interactions) exercised, so that play from the sheet works.
34. As a player, I want importing by id, URL and file — with the import report, guessed rows, unsupported rows and finishing — exercised, so that characters come in correctly.
35. As a player, I want export to CritCrafter file and Pathbuilder JSON, viewer links, backup and restore exercised, so that sharing and round-tripping work.
36. As a player, I want save, autosave, reload, reopen, "changed elsewhere", failed save, saved state after sign-in and undo exercised, so that no work is lost.
37. As a player, I want viewer links opened signed out and read-only copy behavior exercised, so that sharing is safe.
38. As a player, I want sign-in, account dialogs, email verification, password reset, moving characters to the cloud and deletion flows exercised, so that account management works.
39. As a player, I want Settings and variant rules (ABP, Free Archetype, Ancestry Paragon, Proficiency without Level, the Bulk house rules) toggled on and off, so that variants work and dormant picks behave.
40. As a player, I want full keyboard use and automated WCAG 2.2 AA checks, so that the editor is accessible.
41. As a player, I want rules bundle loading, the "rules updated" banner, renamed/unresolved entries and the upgrade flow exercised, so that content updates behave.
42. As a player, I want empty, loading, error and unsupported states exercised, so that failures show usable messages.

**Report**

43. As the project owner, I want one report at `docs/critcrafter/ui-sweep-report.md`, so that the whole sweep has a single entry point.
44. As the project owner, I want a per-area section with a coverage matrix of what was exercised and what passed, so that I can see what was tested and what was not.
45. As the project owner, I want findings with severity (critical/major/minor/nit), category (bug/UX/spec-deviation/a11y/visual), area, steps to reproduce, expected and actual behavior, and a screenshot, so that each can be triaged without rerunning the sweep.
46. As the project owner, I want each finding to carry a stable id, so that I can refer to it in issues and merge repeats across areas.
47. As the project owner, I want the report to name the commit, rules bundle version, environment and sweep date, so that findings can be reproduced.
48. As the project owner, I want coverage gaps called out explicitly, so that untested paths are not mistaken for passed ones.
49. As the project owner, I want the sweep to report findings and never fix them, so that fixes are planned and made through normal implementation tickets.

**Documentation byproduct**

50. As a future player, I want task-oriented help pages for each app function under `docs/help/critcrafter/`, so that I can learn the editor without a help UI.
51. As a future player, I want screenshots captured during the sweep on every page, so that each page shows the actual UI at that step.
52. As a future player, I want exhaustive coverage — every editor screen, tab, dialog, picker, toggle, action, flow and state, plus keyboard-shortcuts, glossary and known-limits pages — so that the docs have no holes.
53. As the project owner, I want each sweep task to author its own help pages and screenshots as it goes, so that the docs come free with the sweep.
54. As the project owner, I want the final assembly task to write `index.md` and delete orphan screenshots, so that the docs tree is tidy.
55. As the project owner, I want pages in American spelling, second person and domain terms from `CONTEXT.md`, with no implementation leaks, so that the docs read as user-facing copy.
56. As the project owner, I want YAML frontmatter (`title`, `slug`, `order`, `area`, `keywords`, `related`) on every page, so that a future help UI can index and search them.
57. As the project owner, I want raw 1920×1080 viewport PNG screenshots in a shared `img/` folder with clear names, alt text and captions, so that they are easy to reuse.
58. As the project owner, I want docs limited to the Desktop editor and existing docs left untouched, so that this pass stays scoped.
59. As the project owner, I want no documentation validation gate, so that the byproduct does not become a maintenance burden.

**Handoff**

60. As the project owner, I want the report to end the sweep, so that I can prioritize findings and take them to `/to-tickets` or `/triage`.
61. As the project owner, I want the sweep to be the first step of my manual testing and sign-off (#809), so that I test by hand after a machine sweep.
62. As the project owner, I want later tickets that change a documented flow to update its help page, so that the docs stay living in spirit.
63. As the project owner, I want no product changes merged from the sweep, so that release code stays exactly as tested.

## Working these tickets: tasks, not implementation

**For issue creation (`/to-tickets`):** every ticket produced from this spec is a **sweep task**, not a vertical slice of product code. A ticket describes what part of the editor's UI to drive, which entries/surfaces from the research catalogs it must exercise, which fixtures it uses, which section of the report it writes and which help pages and screenshots it owns. Tickets carry the `ready-for-agent` label and become sub-issues of this spec issue with native blocking edges:

1. **Foundation** — no blockers: build the shared sweep harness, one shared environment (dev server + Firebase emulators), the 1920×1080 headed-Chromium browser launch, per-task browser-context isolation, and the session helpers for screenshots, report sections and help pages. Smoke-test the harness on a few screens.
2. **One task per UI area** — blocked by the foundation: each sweeps its area, records findings, and writes its help pages and screenshots.
3. **Final assembly** — blocked by every area task: merges the per-area report sections into the single report (deduplicating findings), writes the coverage matrix summary and findings index, writes `docs/help/critcrafter/index.md`, and deletes orphan screenshots.

Do not write blocking edges between area tasks unless a real dependency exists (the task briefs name any).

**For execution (`/implement-spec` style):** the tickets are worked as tasks, not as code changes. The driver reads the task graph, claims the next frontier ticket, and runs a browser-test subagent per ticket against the shared environment. Each subagent works on its own branch off the sweep integration branch, and its "merge" adds only its report section, its help pages and its screenshots. Do **not** run a code review over application code, do not open a product PR, and do not fix any bug or problem found: findings belong in the report only. The sweep's output branch holds the report and the docs tree.

## Implementation Decisions

**Technique, seam and environment**

- **Playwright, headed Chromium**, extending the existing editor browser-test seam: its own `quasar dev` server and Firebase emulators (Auth, Firestore, Functions) on free ports, with the browser unable to resolve production hosts. The sweep harness lives in its own browser-test area (a separate e2e entry) importing a shared start/browser helper from the existing editor browser-test harness rather than duplicating the environment.
- **One seam: the running editor's public UI.** Sweep tasks navigate routes, click and type, read visible text/ARIA, reload or reopen to check persistence, and inspect downloaded files. They never import editor or engine internals and never mock app state; everything asserted is observable through the UI. Existing seams are preferred and no new seams inside the app are created.
- **Standard viewport 1920×1080** in the default light theme for all sweep runs and screenshots. The existing editor browser tests keep their current 1500×950 viewport and are not changed.
- **One shared environment for the whole sweep**: a single dev server and emulator set started by the foundation task, shared by every task. Each task gets its own fresh browser context (isolated storage) and unique account and character names; **2–4 concurrent browser subagents** run at a time.
- **Fixtures:** committed editor fixtures, the committed Pathbuilder exports (including the follower, swarm, horde, companion, familiar, eidolon and construct fixtures), a representative subset of the committed Pathmuncher corpus (class builds at several levels, ABP `jack-necromancer9`, Free Archetype and Dual-Class cases), and characters built by clicking through the UI. **No live Pathbuilder network calls.**
- **Screenshots for sweep evidence** are raw viewport PNGs captured at 1920×1080 with fonts and icons fully rendered (glyphs, not words); no annotation overlays. Each finding links its screenshot by a relative path from the report.

**Coverage matrix, slicing and depth**

- **Slicing:** one task per UI area — library; create character and level-up (planner); sheet and breakdown; gear and inventory; runes; spells; pets; conditions and table state; import; export, backup and restore; save/load and recovery; share and viewer link; sign-in, account and sync; settings and variant rules; keyboard and accessibility; app shell and rules bundle loading. The mobile viewer and sheet function form smaller secondary sweep tasks.
- **Build matrix — mechanic coverage, not the full cross-product:** every class (one build each), every ancestry (one heritage each), every variant rule (ABP, Free Archetype, Ancestry Paragon, Proficiency without Level, the Bulk house rules), every pet kind, every spellcasting tradition × prepared/spontaneous, every feat type (ancestry, class, general, skill, archetype/dedication), every gear category, every condition (42), each at least once.
- **Depth:** full 1→20 level-up for a few representative classes chosen for distinct mechanics (default set: wizard, cleric, sorcerer, animist, kineticist, exemplar; the tickets may adjust to cover any mechanic the rest miss), shallow level 1–3 builds for every other class.
- **Spine:** hybrid — creation-driven builds through the UI, with committed-fixture loads for pre-built states (deep pets, runed items, imported characters, variant characters, viewers/share).
- **The research catalogs are the test matrix.** Sweep tasks exercise every entry, table-driven step, correction, engine slot source and late-landing path recorded in the catalogs on `research/ui-sweep-code-paths`, `research/ui-sweep-tables` and `research/ui-sweep-open-tickets`, each to its recorded UI surface. Captured traps: Kineticist is in the OGL file set; followers, swarms and hordes need imported Unsupported feats; the remaining pending coverage entries (675 entries, incl. `background:blessed`, `feat:arcane-sense` and six ancestry feats); shield HP is display-only; materials have no setter or importer; focus and innate spells open no plan step; custom casters open no plan slot; daily slots exist only at the character's current level; Oracle's feat-slot table now exists (#765); `UnsupportedPanel` is import-only; spellcasting import (#800) is now built but `blendedSpells`/`focusPoints` are not read and `Eidolon`/`Focus Spells` casters remain unsupported; import report has a `kept:spell:<key>` id collision; #765's Eldritch Archer caster shows before its tradition is chosen; three #765 modifiers target selectors no stat exposes; `feat:improvised-critical` is likely unreachable.

**Sweep report contract**

- **One report at `docs/critcrafter/ui-sweep-report.md`**, opened by a header stating the sweep date, commit, rules bundle version, environment and viewport.
- **Per-area sections**: area scope; coverage matrix (rows = exercised entries/surfaces/flows, columns = exercised / passed / failed / not exercised with notes); findings index for the area; coverage gaps stated explicitly.
- **Finding record**: id (`F-<area>-NN`), title, severity (`critical`, `major`, `minor`, `nit`), category (`bug`, `UX`, `spec-deviation`, `a11y`, `visual`), area, steps to reproduce, expected behavior, actual behavior, screenshot link (and notes such as fixture/character or duplicate of another finding). Severity and category meanings: critical blocks completing a core flow; major breaks or seriously misleads a flow; minor is a noticeable defect; nit is cosmetic. Bug = wrong behavior; UX = confusing or inefficient flow; spec-deviation = differs from the editor spec or the domain terms; a11y = accessibility/keyboard/screen-reader issue; visual = layout/rendering/contrast.
- The final assembly task merges area findings into one index, numbers findings consistently, and flags duplicates.
- The sweep does not turn findings into tickets; the owner prioritizes them and takes them to `/to-tickets` or `/triage` after reading the report.

**Help documentation byproduct (owner decision #815)**

- **Task-oriented `.md` pages and screenshots under `docs/help/critcrafter/`**, editor-only: an `index.md` plus one subfolder per sweep area (`library/`, `planner/`, `gear/`, `spells/`, `pets/`, `play/`, `sharing/`, `account/`, `settings/`, …), numbered `<area>/<NN>-<slug>.md` (e.g. `library/01-create-a-character.md`), screenshots in the shared `docs/help/critcrafter/img/` named `<page-slug>-NN-<step-slug>.png` and referenced by relative links.
- **Exhaustive bias:** every editor screen, tab, dialog, picker, variant toggle, account action, import/export path, save/load path, share/viewer-link state, keyboard shortcut and empty/error state gets a page or a section on a page; when in doubt, write the page. Reference pages: keyboard shortcuts, terminology/glossary, and known limits.
- **Page format:** YAML frontmatter (`title`, `slug`, `order`, `area`, `keywords`, `related`), `# Title`, a one-sentence intro, numbered steps with image links, short alt text and a caption line per image. Second-person final-ready copy, no draft/TODO markers, no implementation leaks (no entry ids, slot ids, rule-element names, issue numbers), domain terms from `src/features/critcrafter/CONTEXT.md`, product named **CritCrafter**, **American spelling**. Existing docs are not edited.
- **Screenshots:** raw viewport PNGs (not full-page), light theme, 1920×1080, fonts/icons rendered before capture, no annotations; tall content is re-captured after scrolling.
- **Produced by the sweep, not a separate pass:** each area task writes its own pages and captures its screenshots while sweeping; the final assembly task writes `index.md` (2–3 sentence intro, a short Getting-started ordered path, one table per area, and a short "in active development" status line tied to the sweep commit) and deletes orphan PNGs. No validation gate or check script.
- **Lifecycle:** a sweep artifact in spirit a living doc — any later ticket that changes a documented flow updates its page.

**Workspace and outputs**

- Sweep report and docs changes live on a sweep integration branch (report + docs only); the final handoff is the report for owner prioritization. Nothing is merged into application code by the sweep.
- The spec itself lives at `docs/critcrafter/ui-sweep/SPEC.md`; the report at `docs/critcrafter/ui-sweep-report.md`; the docs tree at `docs/help/critcrafter/`.

## Testing Decisions

- **What makes a good sweep check:** it exercises external, user-visible behavior through the running editor's public UI only — routes, visible text, ARIA roles/names, dialog states, keyboard operation, URLs, downloaded files, and persistence observed by reloading or reopening. It must be reproducible from the task's fixture/character and steps, with a screenshot as evidence. It must not call or assert on editor/engine internals, and it must not mock app state; the Firebase emulators and committed fixtures are the only controlled inputs.
- **What is under test:** the whole Desktop editor UI surface through the one browser seam — library, creation and level-up, sheet and breakdown, gear, runes, spells, pets, conditions and play state, import, export/backup, save/load, sharing/viewer links, account/sign-in, settings and variants, keyboard/accessibility, app shell and rules bundle loading — plus the mobile viewer and sheet function as a smaller secondary sweep.
- **How tasks run:** the foundation task provides one shared environment and helpers (1920×1080 headed Chromium, per-task isolated browser context, screenshot/report/docs helpers); each task runs in its own branch and records its findings in its report section and its pages in the docs tree. Concurrency is bounded to 2–4 tasks on the shared environment.
- **Determinism and isolation:** no live Pathbuilder network; unique character/account names and fresh browser contexts per task; the emulator data may be shared across tasks but each task asserts only on the characters and accounts it created.
- **Prior art:** the existing editor browser tests (`e2e/critcrafter-editor`, Playwright + `node:test` + the emulator/dev-server harness, suite runner `npm run test:critcrafter-editor`), which define the browser seam and isolation approach; the three research catalogs, which define the entry/surface matrix; and the existing fixtures under the CritCrafter fixture folders.
- **No CI gate:** the sweep is a manual/agent-driven verification pass, not part of `npm test`; it fails only by finding problems (recorded in the report), not by breaking CI. The docs carry no validation script.

## Out of Scope

- **Fixing any bug, UX problem, spec deviation, accessibility issue or visual defect found** — findings go into the report; the owner prioritizes and routes them through `/to-tickets` or `/triage`.
- **Running the sweep in this spec** — the spec defines the sweep; the nested sweep tasks execute it.
- **An in-app help section or help UI, search, localization, video/GIF, site-wide docs, and mobile-viewer docs** — those wait for their own work (mobile editing belongs to map #640); this pass produces only the `.md` pages and screenshots.
- **Live Pathbuilder import-by-id in the sweep**; and production Firebase use (the sweep runs against the emulators).
- **Changes to the existing editor browser tests** (including their 1500×950 viewport).
- **Retrofitting American spelling into existing documentation**.
- **Product code changes from sweep tickets**: no application code, rules bundle, hand-authored tables or tests of the app are modified by a sweep task.

## Further Notes

- **Handoff:** after final assembly the sweep ends at the report. The owner reads it, prioritizes findings, and takes them to `/to-tickets` (or `/triage`) for implementation. The sweep is the first verification step of the manual testing and sign-off ticket ([#809](https://github.com/enmaku/portfolio-site/issues/809)).
- **Research catalogs are never merged:** they live on their `research/*` branches (`research/ui-sweep-code-paths`, `research/ui-sweep-tables`, `research/ui-sweep-open-tickets`) as Markdown + JSON; tasks read them from those branches. Open verification tickets #806/#807/#808 add no UI surfaces; re-check their areas (pending coverage list, export round-trip, accessibility checks) when they land.
- **Model choice for sweep subagents:** not fixed by this spec — if the briefs prove prescriptive, cheaper models can run shallow area tasks while a stronger model runs the deep flows (full 1→20, spellcasting/pets) and final assembly. Pilot one shallow area before committing the whole sweep to a model.
- **Viewport and screenshot rules** are in the Implementation Decisions; remember the existing icon-font worktree rule (a worktree dev server with a symlinked `node_modules` needs `server.fs.strict = false` and `devServer.open: false`, and screenshots must show glyphs, not words).
- **Docs byproduct** is deliberately a byproduct: no validation gate, no separate documentation project; exhaustive bias over precision.
