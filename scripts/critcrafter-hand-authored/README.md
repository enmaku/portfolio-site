# Hand-authored rules data

Corrections and tables merged into the Desktop editor's rules bundle by `npm run critcrafter:ingest` (runbook, "Rules bundle"). They never reach the Firestore corpus. Every item is cited and licence-tagged; the build fails on one that isn't.

Common fields, all required: `license` (`ORC` or `OGL`), `remaster` (boolean), `title` (the book, spelled as Foundry spells it) and `source` (where in the book).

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
