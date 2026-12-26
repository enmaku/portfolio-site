# Hand-authored rules data

Corrections and tables merged into the Desktop editor's rules bundle by `npm run critcrafter:ingest` (runbook, "Rules bundle"). Corrections and tables never reach the Firestore corpus. Every one of them is cited and licence-tagged; the build fails on one that isn't.

Common fields of corrections and tables, all required: `license` (`ORC` or `OGL`), `remaster` (boolean), `title` (the book, spelled as Foundry spells it) and `source` (where in the book).

## `corrections/*.json`

Each file is a list. A correction fixes one entry that Foundry ships wrong.

- `id`: the bundle entry, `<category>:<slug>`. It must be in the bundle and have the same `license`.
- `reason`: what is wrong upstream.
- `changes`: applied in order. `path` is a JSON Pointer into the entry, limited to `/name`, `/description` and `/system`.
  - `from` and `to`: replace. `from` must equal the pinned data, or the build fails. So a new Foundry commit that fixes or moves the value makes you read the correction again.
  - `from` only: remove.
  - `to` only: add. Lists end in `/-`; an object key must not exist yet.

The corrected entry carries `corrections: [{ source, reason }]`.

## `tables/*.json`

Each file is one table: the common fields plus `id` (`table:<slug>`), `name` and the data itself, usually `rows`. It becomes an entry of the `table` category, in the file set of its licence. One table has one licence: split a table that draws on both ORC and OGL books.

A table with `casting` is a spellcasting source the engine builds (`engine/casting/casters.js`): `class` (the entry that gives it), `casting` (`prepared`), `tradition`, `ability`, `rows` (one per level: `cantrips`, `slots` from rank 1 up), `book` (spells learned as plan steps: `start`, `perLevel`) and, for a school with a curriculum, `school` (see `spellcasting-wizard.json`).

A reference in a correction or table (`uuid`, a choice's `value`) is a bundle entry id, and must be in the bundle.

## `boundary.json`

Decisions about single entries that Foundry's traits, tags and folders can't settle. Each needs a `reason`, and the build fails if the entry no longer exists.

- `include`: `{ id, reason }`. In, with its tags as shipped.
- `exclude`: `{ id, reason }`. Out, with every choice option and grant that leads to it.
- `titles`: `{ path, title, reason }`. The book of a document Foundry ships with an empty title. Its licence and remaster tags stay as shipped.

## `pathbuilder-names.json`

Pathbuilder display name to entry: `label -> { type, name }`, where `name` is Foundry's. The corpus ingest uses it too. `legacy: true` marks a legacy entry's name that became another entry in the remaster: the importer treats the original as unsupported. Names that differ only by Foundry's own suffix, `Tusks (Orc)`, need no row: the build finds them.

## `renamed-ids.json` (none yet)

A list of `{ from, to, reason }` for entry ids that left the bundle and have a successor. Not needed for a plain rename in Foundry, which the build finds.

## `attributions.json`

One row per book and licence: the credit line the published notices give it. The build fails on a shipped book without a row, on a row no shipped entry uses, and on a book that starts shipping under another licence than its row says, so a changed tag is read before it ships. Never add `ORC` to a row to get past that: OGL material can't be relicensed.

- `title`: Foundry's spelling. `licenses`: the tags the book's entries carry. Two editions with one title get a row each.
- `notice`: the line from the book's own copyright notice, copied exactly.
- `upstream`: for OGL books, the other works that book's Section 15 lists.
- `source`: where the line was read. `review`: what the owner still has to check.
- `foundryLists`: which of Foundry's `static/licenses` lists name the book. For the record only: Foundry's per-entry tag decides.

`ogl-1.0a.txt` is sections 1 to 14 of the licence, from Foundry's `static/licenses/OpenGameLicense.md`.

The run writes `orc/NOTICE.txt` and `ogl/LICENSE.txt` beside the files. The published copies are in `public/critcrafter/rules/`; `scripts/critcrafter-notices.test.mjs` fails if they are out of date.

## `setting-names.json`

The review of entries that name places, deities, organizations or people of Paizo's setting. `names` is the list searched for. `review` has a recommendation per entry: `keep`, `reword` or `drop`, and why. They are recommendations only: the build changes nothing because of them. After an edit, run `npm run critcrafter:setting-names`.

## Licence

`LICENSE.md` offers the corrections and tables under the ORC License or the Open Game License, by their tag.
