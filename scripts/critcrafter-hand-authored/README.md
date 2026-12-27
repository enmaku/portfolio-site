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

One rule element is not Foundry's: `{ "key": "SkillIncrease", "skills": [...], "alsoTrainedBy": "<tag>", "levels": [...] }` is a skill increase for those skills only (`engine/rules/elements/skillIncrease.js`).

## `tables/*.json`

Each file is one table: the common fields plus `id` (`table:<slug>`), `name` and the data itself, usually `rows`. It becomes an entry of the `table` category, in the file set of its licence. One table has one licence: split a table that draws on both ORC and OGL books.

A table with `casting` is a spellcasting source the engine builds (`engine/casting/casters.js`): `class` (the entry that gives it), `casting` (`prepared` or `spontaneous`), `ability`, `rows` (one per level: `cantrips`, `slots` from rank 1 up). See the two files for the rest:

- `prepared`: `tradition`, `book` (spells learned as plan steps: `start`, `perLevel`) and, for a school with a curriculum, `school` (`spellcasting-wizard.json`).
- `traditionFrom: "patron"` takes the tradition the patron names, and `taught` lists the spells the familiar learns besides the levels' (`from` an entry, its `spell` or the one its `choice` holds; `level` is the character level they come at, when that is not the entry's own level; open though off the list unless `onList`; `taughtNote` is the text the plan shows beside one already known). The Witch archetype row names that table in `taughtBy` (`spellcasting-witch.json`).
- `prepared` without `book` (`spellcasting-cleric.json`): prepared from the whole list, no spell steps. `deity` adds the deity's spells; `font` gives extra slots at the highest rank that take only its spell (`feature` whose choice names it, `versatile` feat that opens both, `slots` by level); `extra` is a feat that adds slots at one rank.
- `spontaneous`: `rows[].repertoire` (spells per rank, the granted ones among them), `tradition` or `bloodline` (the tag of the entry whose text names tradition and granted spells), `gifts` (the highest rank granted; `extra: true` for granted spells on top of the table's counts, as the psychic's conscious mind and the oracle's mystery), `signature` and `repertoireFeat`, `refocusAll` (the feat whose Refocus refills the focus pool) and `extras`, what a feat adds to the source: `kind` `slot` (one more slot of the highest rank up to 9th, for `spells` only), `uses` (`uses` a day), `daily` (a spell chosen each day, of `tradition` and `trait`; `unknown`: one not in the repertoire), `slots` (`count` more of `rank`, from level `since` if given) and `crossblooded` (`count` gift spells of the bloodline that the `from` feat brought) (`spellcasting-sorcerer.json`); a muse-like class names `muses` (entry to spell) in place of `bloodline`, `granted` (`{ feat, spells }` on top of the count, always signature), and `repertoireFeat` may be a list (`spellcasting-bard.json`).
- `abilityFrom: "key"` takes the spellcasting attribute from the character's key attribute (the psychic's subconscious mind); otherwise `ability` is used. `psiCantrips` lists extra cantrips a class feature and feats give: `minds` (conscious mind entry: its `standard` psi cantrips and its `unique` ones by level), `mindChoice` (the flag a dedication's mind holds its chosen cantrip in) and `feats` (`{ feat, flag }`: a feat whose answer is a psi cantrip's slug) (`spellcasting-psychic.json`).

A class with two sources has a table each, and the second names its `key` (`class:animist-apparition`, the way every source's stat key starts) and its `label` for the Spells tab. `apparitions` names the apparitions table it takes its repertoire from, `added` the spells a feat adds to that repertoire (`{ feat, spells }`, at the rank each is printed at), and every apparition spell is a signature spell (`spellcasting-animist-apparition.json`).



A table with `casting: "archetype"` holds what a spellcasting archetype's feats give (`spellcasting-archetype.json`): `rows`, one per benefit (`basic`, `expert`, `master`) with the proficiency `rank`, the character level each slot rank comes at, and `signatureAt`; and `archetypes`, one per dedication (`slug`, `dedication`, `benefits`, `breadth`, `casting`, `ability` or `abilityFrom: "qualification"` for one of two the dedication allows (Psychic: the Int or Cha that met its prerequisite), `cantrips`, `tradition` or `bloodline`, `book` for a spellbook (a prepared one without it prepares from the list), `psiCantrips` naming the class table whose psi cantrips it gives, `deity` for the deity's spells, `apparition` for a bonded one (its skills, and its spells open to prepare) and `apparitionSlots` for the feat that adds a slot of each rank but the two highest, which takes only its spells). To add an archetype, add its row there.

`tables/tactics-*.json` says what each entry adds to a commander's folio and prepared tactics (`engine/build/sources/tactics.js`). A prerequisites table may carry `standIns`: `{ from, skill, by, mentions }`, a rank of `by` counting as `skill` for feats whose text has one of `mentions`.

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

## Coverage: every entry is classified (`coverage/`)

`npm run critcrafter:coverage` (part of `npm run build` and, as a test, of `npm test`) fails on any entry of the bundle that is neither classified nor pending, and reports what each group still has pending.

- **Modelled by itself** (nothing to write): every rule element of the entry applies, at least one does something, and its text names no spell or feat that the rules don't grant (`scripts/critcrafter-coverage-lib.mjs`).
- **By hand**: add your own file `coverage/classified/<group>.json`, never a line in another ticket's: `[{ "as": "modelled" | "no-numeric-effect" | "prose", "reason": "…", "ids": ["feat:…"] }]`. `prose` is for activities only (spells, actions, reactions, free actions). Read the entry first: `modelled` says the sheet, plan and choices do everything its text says they should.
- **Pending**: `coverage/pending/<group>.txt`, one id a line. Your ticket empties its group. After classifying, or after teaching the engine a rule element (which classifies entries in other groups too), run `npm run critcrafter:coverage -- --prune`. On a merge conflict in a pending list, keep either side and prune again.
- Nothing may be added: `coverage/pending-baseline.txt` is every id that was ever pending, and is never edited. An entry new to the bundle is classified at once. Both go before release (#809).
