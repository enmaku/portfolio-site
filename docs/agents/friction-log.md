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
