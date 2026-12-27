# portfolio-site friction log

Mistakes agents keep repeating in this repo: wrong assumptions about its tooling, dev setup, framework or
workflow. The rule that loads every session, with the distilled quick rules, is
[`.cursor/rules/friction-log.mdc`](../../.cursor/rules/friction-log.mdc) (also `.claude/rules/friction-log.md`).
This file is the full record.

Machine-level friction (zsh, BSD tools, missing CLIs) belongs in the global log,
`~/.claude/docs/system-friction-log.md`, not here.

Entry format: `N. **Short title** (date logged; where it bit). Symptom, cause, why it repeats, fix.`

## Log

1. **Material icons render as text in agent-built prototypes** (2026-12-21; the owner has seen it about six
   times, in the CritCrafter editor-layout, spellcasting, conditions and pets prototypes, 2026-12-15 to 12-21).
   - **Symptom:** big words such as `bolt`, `checklist` or `backpack` sit where icons should be, overlapping
     the UI. `<q-icon name="bolt">` renders as `<i class="material-icons">bolt</i>`, and the ligature only
     becomes a glyph once the font loads.
   - **Cause A, in most cases: the dev server runs from a worktree.** Prototype agents create a git worktree
     (`../portfolio-site-<name>proto`, or `wt-*` in a scratchpad) and symlink its `node_modules` to the main
     checkout, so they can run their own `quasar dev` on a free port. Vite resolves the symlink to its real
     path, which is outside the worktree root, and `server.fs` (strict by default) refuses to serve it.
     `material-icons.css` loads with 200, but every `@quasar/extras/*/web-font/*.woff2` request gets a 403
     and the dev log prints `... is outside of Vite serving allow list`. Roboto fails the same way.
     Nothing is wrong with the app's icon setup: `quasar.config.js` loads `extras: ['material-icons']`, and
     the main checkout renders fine. Agents misread it as a missing import, or wrote it off as "the test
     browser" and reported it to the owner as a known issue.
   - **Cause B: the glyph name comes from the current Google catalog.** fonts.google.com/icons shows
     **Material Symbols**, but the site loads the older **Material Icons** font (2,122 glyphs in
     `@quasar/extras` 1.17, against 3,631 in Symbols). Names that exist only in Symbols, such as `apparel` and
     `person_raised_hand`, render as text even when the font loads fine. The owner names icons this way
     ("material icons 'person raised hand'").
   - **Why it repeats:** the fix was recorded only in the global system friction log (its 2026-12-15 entry),
     which no session loads automatically. A later agent hit the 403 again without having read it. Each
     worktree's fix is an uncommitted local edit, so nothing in the repo warns the next agent.
   - **Fix, worktree dev servers:** before the first `quasar dev` in a worktree with a symlinked
     `node_modules`, edit that worktree's `quasar.config.js` and leave the edit uncommitted:
     `viteConf.server.fs = { strict: false }` inside `extendViteConf`, and `open: false` under `devServer`
     (otherwise `quasar dev` opens a browser window). The working copies in `../portfolio-site-condproto` and
     `../portfolio-site-petproto` use the same idea with `allow: [process.cwd(), '../portfolio-site/node_modules']`,
     which breaks when the worktree is somewhere else. `strict: false` works from any location.
   - **Fix, glyph names:** check every icon name before using it:
     `grep -c '"mat<PascalCaseName>"' node_modules/@quasar/extras/material-icons/icons.json`
     (for example `matPersonRaisedHand`; 0 means the font doesn't have it). If it is missing, use the
     nearest Material Icons glyph and tell the owner, or import an SVG path from
     `@quasar/extras/mdi-v7` as `world-builder/renderer/commodityIconCatalog.js` does. Adding a Material
     Symbols extra changes the whole site, so ask first.
   - **Verify before showing the owner:** the `woff2` requests return 200, and a screenshot shows glyphs,
     not words. Icons rendering as text is a bug to fix, never a quirk to report.
   - **Permanent fix, not done yet:** commit an `fs.allow` that includes the real path of `node_modules`
     (`fs.realpathSync('node_modules')`) to `quasar.config.js`. That is harmless in the main checkout and
     would remove Cause A for every worktree.

2. **The dev server's ESLint overlay goes stale in a worktree** (2026-12-23, gear prototype #668, worktree
   `../portfolio-site-gearproto` with a symlinked `node_modules`). A mid-edit lint error showed in the red
   overlay; after the file was fixed, `npx eslint <file>` passed, but the overlay (vite-plugin-checker) kept the
   old error through page reloads, `touch` and a real edit. The checker never re-ran: its log stopped growing.
   - **Fix:** trust `npx eslint <paths>` on the command line. To clear the overlay, restart **your own**
     dev server, by the PID you started (never the owner's servers).
   - **Avoid causing it:** an end-of-line `//` comment inserted into a one-line block swallowed the code after
     it (a `return`, then an object's other fields). Put new comments on their own line in these dense
     one-liner files.

3. **`needs-triage` is not a real label in this repo** (2026-12-23, CritCrafter desktop map #639).
   - **Symptom:** `gh issue create --label needs-triage` failed with "could not add label: 'needs-triage' not
     found", and the issue was not created.
   - **Cause:** `docs/agents/triage-labels.md` maps the canonical roles to label strings, but only
     `ready-for-agent`, `ready-for-human` and `wontfix` exist on GitHub. `needs-triage` and `needs-info` were never
     created. The repo also has GitHub's default labels (`bug`, `enhancement`, `documentation`, ...).
   - **Fix:** run `gh label list -R enmaku/portfolio-site` before labelling. A bug that is already specified
     went in as `bug` plus `ready-for-agent` (#679).

4. **Quasar components answer the keyboard twice, or lose the focus ring** (2026-12-25, CritCrafter editor accessibility, #727).
   - `q-item` (clickable) acts on **keyup** of Enter/Space, also when the key was pressed on a real `<button>` inside it, so both fire.
     Put `@keyup.enter.stop @keyup.space.stop` on the inner button (the editor's `a11y/HitButton.vue` does).
   - `q-menu` inside a native `<button>` opens on Enter's keyup as well as on the click it causes. Add `@keydown.enter.prevent`.
   - Focus moved on **keydown** lands before the keyup, so the newly focused `q-btn` or `q-item` may act on it. Move it to a control
     that ignores keyup, or wait for the key to be released (`a11y/focusReturn.js`).
   - `q-btn` carries `.no-outline` (`outline: 0 !important`): a focus ring in CSS needs `!important` too.
   - `q-item tag="label"` around a toggle or radio is a second Tab stop. Give it `tabindex="-1"`.
   - `autofocus` on a disabled field leaves the focus on `<body>`: Quasar's dialog then doesn't focus itself.
   - Two dialogs' `window` key handlers can both be mounted. Check that the event came from your own dialog before you prevent it.

5. **Playwright's headless shell drops Google's popup sign-in** (2026-12-25, CritCrafter browser suite, #721). Against the Auth
   emulator, the popup posts its result to the emulator's iframe and it often never arrives, so the page stays signed out.
   Launch the full build (`chromium.launch({ channel: 'chromium' })`, as `e2e/critcrafter-editor/harness.mjs` does).

6. **A `--test` glob that matches no file is a green run of nothing** (2026-12-27, CritCrafter gear fix #913, worktree
   `../portfolio-site-wt/fix-gear-913`).
   - **Symptom:** `node --experimental-test-module-mocks --test "src/features/critcrafter/engine/gear/*.test.js"` printed
     `ℹ tests 0 … ℹ fail 0` and exited 0. The gear engine had looked tested.
   - **Cause:** the engine's tests sit flat in `engine/*.test.js` (`armor`, `bulk`, `items`); there is no `engine/gear/`
     test directory, and Node treats an unmatched pattern as an empty run rather than an error.
   - **Fix:** name the file you changed, then run `ls <dir>` or the product glob (`engine/*.test.js`,
     `engine/pathbuilder/*.test.js`, `editor/**/*.test.js`) and check `ℹ tests` is not 0.

7. **The CritCrafter engine sub-suite looks stalled when it is only slow** (2026-12-27, viewer a11y fix, #1011).
   - **Symptom:** `node --test "src/features/critcrafter/engine/**/*.test.js" "src/features/critcrafter/editor/**/*.test.js"`
     gives no output for minutes, and `ps` reports 0.0% CPU for the runner, which `run-tests.mdc` reads as the
     Firebase-socket stall.
   - **Cause:** `engine/boundary.test.js` runs 24 import shards at about 70 s each (~11 minutes for the two groups,
     1,586 tests), and `ps -p <runner>` shows the parent, not the child processes the runner spawns per file. Piping
     the run through `tail` hides the ✔ lines until the run ends, so a healthy run looks frozen.
   - **Why it repeats:** the stall heuristic in the test rule is right for `p2p` tests and wrong here, and the cheap
     `ps -p` reading confirms the wrong conclusion.
   - **Fix:** give that group `initial_wait` of 300 s or more, write the output to a log file and `tail` the log, and
     check `ps -eo pid,ppid,pcpu` for children of the runner rather than the runner's own CPU. Do not stop the run
     and start over.

8. **axe reads a control's text nodes with no separator, so adjacent Vue blocks glue their words** (2026-12-27, CritCrafter editor
   accessibility, #1025). A rune tile whose `aria-label` repeated its visible title and effect still failed
   `label-content-name-mismatch`: axe's `visibleVirtual` joins the text nodes with `''`, so `<div>Lesser reinforcing</div>` next to
   `<div>Hardness +3, HP +52 (up to 10 and 80)</div>` reads as `lesser reinforcinghardness 3 hp 52`, and no name can contain that.
   The tokens also drop parenthetical asides and every non-letter (`+`, `·`, `:` are separators), so `(up to 10 and 80)` is not in
   the comparison. Vue's default `whitespace: 'condense'` deletes the newline-and-indent between two elements, which is why blocks
   that look separate have no text node between them.
   - **Why it repeats:** a template-AST test that only evaluates the `aria-label` expression passes while axe fails; the glued word
     exists only in the rendered text nodes, so the test must render the tile.
   - **Fix:** emit a space of its own between the blocks (`{{ ' ' }}`, which condense keeps and no layout loses: a whitespace-only
     text node is not a flex item and collapses between blocks), and check the rendered text through axe's own tokenization:
     `compile(template, { mode: 'function', prefixIdentifiers: true })` plus `vue/server-renderer`'s `renderToString`, as
     `editor/runes/runeBoard.test.js` does.

9. **Two test files that differ only in case overwrite each other on macOS** (2026-12-27, fix-branch merge, #1033).
   `shell/settingsPanel.test.js` (#981) and `shell/SettingsPanel.test.js` (#982-#996) were created on two branches. Git merged
   both without a conflict, but the disk is case-insensitive, so one silently replaced the other and its tests stopped running.
   - **Fix:** after merging branches, look for paths that differ only in case
     (`git ls-files | tr A-Z a-z | sort | uniq -d`), and name a new test file unlike its neighbours.

10. **`axe-core` can be missing from the shared `node_modules`** (2026-12-27, #1033). The editor browser suite's `a11y` and
    `cloud` files failed to load with `Cannot find module 'axe-core/axe.min.js'`: it is in `package.json`, but the main
    checkout had not been installed since. Run `npm install` in the main checkout (the owner's, not through a worktree's
    symlink); until then `NODE_PATH=<a worktree with a real node_modules>/node_modules` lets the suite find it.
