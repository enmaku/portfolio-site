# Pathmuncher's Pathbuilder exports

261 real Pathbuilder 2e JSON exports (`{ success, build }`), copied unchanged from
[Pathmuncher](https://github.com/MrPrimate/pathmuncher) `tests/fixtures/pathbuilder/`. `source.json` records
the commit. Pathmuncher is MIT-licensed; its licence is in `LICENSE.md`, and its own description of every
build (what each one covers, which pets were set up in the paid app) is in `UPSTREAM-README.md`.

- `exports/*.json`: hand-picked exports from Pathmuncher's issues and its author, among them an ABP
  Necromancer (`jack-necromancer9.json`) and several Free Archetype builds.
- `exports/generated/`: one legal build per class and subclass option at level 20 (every class), with
  pets in eleven of them, and the kineticist gate builds.
- `exports/edge/`: older builds with unmet prerequisites and unassigned choices, the kind players make.

## Rules

- **Tests only.** These are other people's characters: never ship them in the app or show them in the viewer.
- **Never edit them by hand.** Refresh them with `npm run critcrafter:sync-pathmuncher-fixtures`
  (their `main`) or `npm run critcrafter:sync-pathmuncher-fixtures -- --ref <sha>`. The script replaces
  `exports/` wholesale and rewrites `source.json`, so the refresh shows up as an ordinary diff. Review it like
  any other change: a new upstream build can surface a real bug.
- **Inputs only.** They come with no expected CritCrafter numbers. `functions/critcrafter/pathmuncherCorpus.test.js`
  is a smoke test: every export must come back from the sheet handler as a schema-valid sheet whose breakdowns sum.
  It prints the warning codes the corpus triggers. For a golden, copy the export into `../pathbuilder-exports/`
  and add its expected values there.
- **Fixtures over code.** Before capturing anything live from Pathbuilder, check whether these exports already
  show it. Trust them over Pathmuncher's parser code, which is wrong in places.
