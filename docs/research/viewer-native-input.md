# How the viewer and the sheet function take native characters alongside Pathbuilder exports

Research ticket
[How do the viewer and sheet function take native characters alongside Pathbuilder exports?](https://github.com/enmaku/portfolio-site/issues/682),
child of wayfinder map [#639](https://github.com/enmaku/portfolio-site/issues/639) (CritCrafter Desktop). Researched
2026-12-23. Branch `research/viewer-native-input`; not for merge.

**The ruling this starts from** (owner, 2026-12-23: the ticket, the map's "Format principle", and a comment on
[#650](https://github.com/enmaku/portfolio-site/issues/650)):

- The mobile viewer reads **both** CritCrafter's native character format and Pathbuilder exports.
- An editor character loaded by `?c=` no longer has to be relayed as a Pathbuilder export.
- `?id=` is unchanged.

The native format is the draft from
[What does CritCrafter's native character format look like?](https://github.com/enmaku/portfolio-site/issues/681)
(branch `research/native-character-format`).

## Short answer

- **Recommended path: the sheet function renders the snapshot and resolves only rules text.** It gets a second
  input path. A body whose `format` is `"critcrafter-character"` takes the numbers from `computed.sheet` as they
  are, and takes names, gear, spells, pets and variants from `choices`. Every ref is resolved against the rules
  corpus for rules text, cost and traits only. The output is the same CritCrafter sheet (`schemaVersion` 1, with
  some optional fields added), so the viewer keeps one renderer.
  - The function does **not** recompute. Recomputing means running the editor engine and its static bundle on the
    server. That is the "engine merge" [#665](https://github.com/enmaku/portfolio-site/issues/665) deferred.
- **The snapshot needs a few more fields** for this to work. Lists the engine derives but `choices` does not hold
  must be added as refs with no numbers: class and ancestry features, focus and innate spells, staff spells, and pet
  abilities. See §2.3. These are additive changes to the #681 draft.
- **Stale snapshots.** The function checks `choicesHash` itself (RFC 8785 plus SHA-256, about 10 lines with
  `node:crypto`, checked on the #681 examples in §4.2).
  - A stale snapshot still renders. The sheet is marked `stale`, and the viewer shows an "out of date" strip.
  - A character with no snapshot is refused with its own failure state.
  - The editor must always publish the share copy with a fresh snapshot.
- **Loading.** The viewer gets a third route source, `?c=<share key>`.
  - It GETs the share document from the read function decided in #650, then POSTs it to the sheet function, just as
    it does with a Pathbuilder body today.
  - The format is told apart by the `format` key, in the viewer and in the function.
  - A `schemaVersion` above what the function knows gets a "newer CritCrafter" failure. A lower one is migrated
    with the same pure chain the editor uses, after the freshness check.
- **What changes:**
  - Shared with the Pathbuilder path: the HTTP boundary, the resolver, the entry and sheet-part builders, and the
    viewer as a whole.
  - Forks: export reading, the derived-stat module (`derived/`), pet detection and the pet builders, and the pet
    answers. None of these run for native characters.
  - **Estimate: about 17 to 24 person-days** (3.5 to 5 person-weeks). That splits into about 7 to 10 days on the
    function, about 9 to 12 on the viewer, and 1 to 2 on modules shared with the editor (§3.3).
- **What native characters gain on the viewer:**
  - containers and Not carried, nicknames, and worn, invested (and maybe held) state on the Gear screen;
  - full eidolon, construct and familiar numbers with no questions, and eidolon attacks, on the Pets screen;
  - correct variant numbers (ABP, Free Archetype, Proficiency without Level) everywhere, and Free Archetype feats
    always in the Archetype group;
  - custom modifiers and "from import, unverified" lines in Breakdowns, and Unsupported entries tagged;
  - staves and wands as their own spell sections with real DCs, signature spells, and heightened preparations;
  - initiative, senses, resistances and immunities.
- **Done criteria restated (#665)** in §7:
  - "sheet-function parity" becomes two tests. **Native parity**: the sheet shows exactly the snapshot's numbers.
    **Plain-export parity**: the editor's plain Pathbuilder export, run through the Pathbuilder path, matches the
    snapshot apart from logged, cited differences.
  - "round-trip export" becomes three checks: Pathbuilder import, then plain export; native save, then reload; and
    native, then share copy, then viewer.

## Method and sources

Evidence tags:

- **[main]**: the files on `main` at `09e95e2`, read only. Line numbers refer to that commit.
  - The function: `functions/critcrafter/handler.js`, `index.js`, `assemble.js`, `resolve.js`, `store.js`,
    `entries.js`, `tables.js`, `derived/index.js`, `derived/stat.js`, `derived/gear.js`, `pets/index.js`,
    `pets/detect.js` and `pets/answers.js`.
  - The ingest: `scripts/critcrafter-ingest-lib.mjs`.
  - The viewer: `src/features/critcrafter/viewer/loadSheet.js`, `useSheetLoader.js`, `viewerModel.js`,
    `recent.js` and `heroSource.js`; `table/tableStorage.js`; `src/pages/projects/CritcrafterPage.vue`; and
    `src/stores/critcrafterViewer.js`.
  - Docs: `docs/critcrafter/SPEC.md`, `sheet.schema.json` and `runbook.md`; `src/features/critcrafter/CONTEXT.md`;
    and `functions/package.json` and `functions/index.js`.
- **[fmt]**: `research/native-character-format`. That is `docs/research/native-character-format.md` (cited by
  section), its schema `critcrafter-character.schema.json`, and its three examples.
- **[exp]**: one throwaway experiment in this session's scratchpad (not committed), described in §4.2.
- **Tickets**, read with their comments: the map #639 (Destination, Notes, Decisions so far),
  [#681](https://github.com/enmaku/portfolio-site/issues/681), [#650](https://github.com/enmaku/portfolio-site/issues/650),
  [#665](https://github.com/enmaku/portfolio-site/issues/665), [#656](https://github.com/enmaku/portfolio-site/issues/656),
  [#646](https://github.com/enmaku/portfolio-site/issues/646), [#677](https://github.com/enmaku/portfolio-site/issues/677).
  Also [#679](https://github.com/enmaku/portfolio-site/issues/679), whose state was checked: it is open.

There were no external sources. Everything here is this repo's own code, its own decisions and its own draft.

## 1. What the sheet function does today

### 1.1 The pipeline

```
handler.js  createHandler            POST, App Check (off), 1 MB limit, JSON parse,
                                     `build` must be an object (L87), optional `petAnswers` (L90)
index.js    createSheetHandler       resolver per warm instance -> buildSheetFor
assemble.js buildSheetFor (L427)     prefetch(collectRequests(build)) -> prefetch(embedded actions) -> assembleSheet
assemble.js assembleSheet (L115)     deriveStats(build) -> buildPets -> header/stats/skills -> actions+features
                                     -> gear -> spells -> envelope {schemaVersion: 1, corpus.sha, warnings, ...}
```

- **Export reading.** `assemble.js` reads the export itself:
  - `featItems` (L22), which takes tuple elements 0 to 3;
  - `specialNames`, `familiarAbilities` and `equipmentItems` (L28-L40);
  - `collectRequests` (L43), which turns every name the export holds into a resolver request typed by the field it
    came from (`tables.js` `HINTS`).
- **Derived numbers** come from `derived/index.js` `deriveStats(build, {corpus})` (L21). This is about 600 lines
  over the export's fields: `abilities`, `proficiencies`, `mods`, `weapons[].attack`, `acTotal`, `spellCasters`
  and `focus`.
  - Where the export carries a total, it wins. `derived/stat.js` `statWithTotal` (L38) appends an "Other (from
    Pathbuilder)" line.
  - Containers and equip state are ignored for Bulk (`derived/gear.js` L167).
  - A weapon's `display` (the nickname) is read only to match specific proficiencies (L20) and is never shown.
- **Pets** go through `pets/index.js` `buildPets` (L101). It calls `detectPets(build)`, which works from `pets[]`,
  `familiars[]`, `specials` and `feats` (`pets/detect.js`), then the per-kind builders in `pets/kinds/` (about
  1,600 lines across `animalCompanion.js`, `eidolon.js`, `construct.js` and the familiar data).
  - Gaps are asked as `questions[]` and filled from the posted `petAnswers` (`pets/answers.js`).
- **Name resolution** is in `resolve.js`. `resolve(name, types)` (L87) tries the exact `nameKey`, then an alias, then
  gives a miss. `resolveItem` (L104) adds the scroll and wand fallback.
  - Lookups are batched (Firestore `in` queries, 30 keys per chunk, L11) and cached per warm instance.
  - The store contract is `byNameKeys`, `byAliases` and `meta` (`store.js`).
- **Sheet parts:**
  - `entries.js` `makeEntry` (L101) gives the common entry shape `{key, name, kind, traits, cost, level, rules,
    aonUrl}`;
  - `createKeyer` (L80) makes keys of the form `<section>:<normalised-name>#n`;
  - `place()` and the embedded-action pass (`assemble.js` L172-L185) add actions a costless feature links to;
  - the fixed tables (`tables.js` `BASIC_ACTIONS`, `EXPLORATION_ACTIONS`, `SKILL_ACTIONS`) and grouping and
    sorting (L254-L262) finish the Actions screen.
  - None of these care where a name came from.

### 1.2 What the function drops or cannot know from a Pathbuilder export

These are from SPEC "Sheet format", "Derived stats" and "Pets tab", the code above, and #677's consumer runs:

| Data | Today on the Pathbuilder path |
| --- | --- |
| Containers, Not carried | ignored (SPEC Screens: "containers are ignored"; `derived/gear.js` L167) |
| Nicknames | not shown; weapon `display` is only used for proficiency matching |
| Worn, invested, held | worn guessed for armor (`wornInExport`); invested and held not shown |
| Eidolon boosts, preset, transcendence | asked as pet questions (SPEC "Pet answers"); attacks not modelled |
| Construct modifications | read from `inventorMods`; some text only |
| Follower type | not exported: follower cards have no numbers |
| Familiar options | `"Skilled (Stealth)"` loses Skilled (#677); Skilled and Fast Movement are asked as questions |
| Variants | not applied (SPEC "Derived stats"); ABP's `"Potency Bonus"` is dropped, the live bug #679 (open) |
| Custom modifiers | only as Pathbuilder `mods` labels the function recognises |
| Unsupported entries | `name_unmatched` warnings; no "unverified" marking |
| Item spell sources | merged in `Other Spells (Staves etc)` with a null attack and DC plus a warning |
| Initiative, senses, resistances | not in the sheet |

## 2. The native input path through the sheet function

### 2.1 What the native file gives the function

The native file has these parts ([fmt] §2-§4):

- **`choices`**: every pick as a ref `{id: "<category>:<slug>", name}` or an Unsupported ref
  `{name, unsupported: {raw, pinned}}`. It also holds slots with deterministic ids, `variants`, the spellcasting
  sources (prepared lists, repertoire and signature), a flat inventory with `in`, `worn`, `invested`, `nickname`,
  `runes` and `spells`, typed `pets[]`, custom `modifiers[]` and `baselines[]`.
- **`computed`**: `{derived: true, engine, bundle, choicesHash, sheet}`. Its `sheet` holds the engine's numbers in
  the viewer's own `Stat {value, breakdown}` shape: abilities, max HP, AC, shield, Perception, initiative, class DC,
  saves, skills, Strikes, spellcasting per source (item sources included), the focus pool, speeds, senses,
  languages, resistances, weaknesses, immunities, Bulk, the invested count, and pet numbers.
- **No rules text** anywhere ([fmt] §7, per [#660](https://github.com/enmaku/portfolio-site/issues/660)).

The viewer's sheet needs rules text, cost and traits on every entry, and the Actions and Features groups. Those come
only from the rules corpus, which only the function may read (`firestore.rules` denies clients; SPEC "Corpus").
That is why native characters still go through the function.

### 2.2 Three options

| Option | What the function does | Gains for native characters | Cost |
| --- | --- | --- | --- |
| **A. Project and relay** | The viewer or function turns native into the plain Pathbuilder export plus `petAnswers`, then runs today's pipeline unchanged | none: the plain export drops every extension ([fmt] §9.1); numbers follow the Pathbuilder path's rules (variants not applied) | about 3 to 5 days, if the projection module the editor needs for its export is shared |
| **B. Render the snapshot and resolve text** (recommended) | A new assembler takes numbers from `computed.sheet` and structure from `choices`; it resolves refs for text only | all of §5 | about 7 to 10 function days plus the viewer work (§3.3) |
| **C. Recompute** | Runs the editor's engine and static rules bundle in the function, then assembles | all of §5, and stale snapshots are healed | B plus porting the engine to the function's Node package and loading the bundle server-side (about 10 to 20 more days); this is the engine merge #665 deferred |

**Why B.**

- It follows the format's own design. The snapshot exists so readers without the engine still have the numbers
  ([fmt] §1.2, §4).
- The function has no engine for native data. `derived/` reads only Pathbuilder fields, and rewriting it over
  `choices` would be a second engine that the #656 parity test would then have to police.
- With B, "parity" for native characters holds by construction (§7). Option C buys only healing of stale snapshots.
  B makes those rare by requiring the editor to publish fresh (§4), and shows them honestly when they still happen.

**A stays useful in one place.** It is the plain-export parity test (§7) and the route third-party plain exports
already take.

### 2.3 What B needs from the snapshot that #681 does not yet carry

The function can list every *chosen* entry from `choices`. It cannot list entries the **engine derives**, because it
has no class progression or grant logic. The corpus does not ingest classes or ancestries (#647; `PACK_TYPES` in
`scripts/critcrafter-ingest-lib.mjs` L11-L20). These are the gaps, checked against the #681 schema's
`$defs/snapshotSheet` and the Summoner example (its `focus` is `{pool, attack, dc}` with no spells, and its pet
entries have numbers but no abilities):

| Missing from `computed.sheet` | Needed for | Proposed additive field (refs, no numbers, no text) |
| --- | --- | --- |
| Class features, ancestry features, heritage-granted abilities | Features, Actions (Class and Ancestry groups) | `features: [{ref, group, level}]` |
| Focus spells and cantrips, innate spells | Spells (Focus section) | `focus.spells[]`, `focus.cantrips[]`, `innate: [{ref, rank, uses?}]` |
| A rules staff's own spells (its spells come from the bundle, [fmt] §3.5) | Spells (item source section) | `spellcasting[].spells: [{ref, rank}]` for item sources |
| Pet abilities (eidolon abilities, familiar abilities' text, construct modifications, companion support benefit) | Pets | `pets[].abilities: [ref]`, plus `pets[].title` and `size` already exist or are trivial |
| AC of each unworn armor | Gear armor rows (`acTotal` "as if worn alone") | optional; without it, unworn armor shows `acTotal: null`, as the schema allows for unknown |
| Per-item Bulk is not needed | per-item Bulk comes from the corpus as today; the total comes from the snapshot | none |

All of these hold ids and names only, like the rest of the format, so #660's "no rules text" holds. They are numbers
the engine already has in memory when it writes the snapshot.

### 2.4 How references resolve

- **Corpus document ids** are `<type>:<foundry-slug>`, with a `-<pack>[-n]` suffix on collisions
  (`critcrafter-ingest-lib.mjs` `buildEntries`, L352-L383). The types are `feat`, `spell`, `action`,
  `classFeature`, `heritage`, `background`, `equipment` and `familiarAbility` (L11-L20).
- **Native content ids** are `<category>:<slug>`, minted from the same Foundry slugs ([fmt] §3.1). The examples use
  `feat`, `spell`, `heritage`, `background`, `item`, `classfeature`, `familiar-ability`, `rune`, `class`,
  `ancestry` and `language`. Collisions take an `@legacy` suffix.
- **So a lookup by id is one small mapping away.** The mapping is `item` → `equipment`, `rune` → `equipment`
  (Foundry runes are equipment items), `classfeature` → `classFeature`, `familiar-ability` → `familiarAbility`; the
  slug stays the same.
  - The suffix schemes differ. The right fix is for the widened ingest (#647, #650) to mint corpus ids and bundle
    ids **with one function**, so a content id *is* a corpus id once the category is mapped.
  - `class:`, `ancestry:` and `language:` have no corpus type today. They are shown by name only (as `header`
    already does), or the widened ingest adds them.
- **Resolver change.** Add `byIds(ids)` to the store contract (`store.js`: `getAll` or
  `where(documentId(), 'in', chunk)` with chunks of 30, like `byNameKeys`) and `resolveRef({id, name}, types)` to
  `resolve.js`. It tries the id first, then falls back to today's `resolve(name, types)`.
  - The fallback covers renames between the editor's bundle and the corpus. It works because `name` is mandatory on
    every ref ([fmt] §3.1).
  - A ref that misses both gives a `ref_unresolved` warning (the analogue of `name_unmatched`) and a name-only
    entry.
- **Unsupported refs** are never looked up by id. They become name-only entries with an `unsupported: true` flag.
  Their pinned numbers are already lines in the snapshot's Breakdowns ("<name> (from import, unverified)", [fmt]
  §4).
- **Depends on owner question 1 (content id form).**
  - With `<category>:<slug>` (the #681 recommendation), the above holds.
  - With Foundry `_id` or UUIDs, the corpus has to store a `foundryId` field with an index, and lookups become
    `where('foundryId', 'in', …)` queries. Same cost, but the mapping table goes away.
  - Either way, the name fallback stays.

### 2.5 The native assembler, part by part

| Sheet part | Native source |
| --- | --- |
| `header` | `meta.name`; level; ancestry, heritage, class and background from slot refs' names; `computed.sheet.classLine`, size, languages; HP, Perception and Speed Stats from the snapshot; `unarmoredAc` from the snapshot (needs a field, or computed as AC minus armor lines: better to add `unarmoredAc` to the snapshot) |
| `stats` | abilities, saves and class DC from the snapshot |
| `skills` | the snapshot's skills plus linked skill actions (today's code, `assemble.js` L264-L272) |
| `gear` | `choices.inventory.items` for rows (shown name = nickname, real item resolved for text, bulk and price); weapon attack and damage from `snapshot.strikes` matched by `item` uid; worn armor AC from the snapshot; shields from `snapshot.shield`; Bulk total from the snapshot. New optional fields: `nickname`, `in`, `worn`, `invested`, `held`, and a `containers` list (§5) |
| `spells` | one caster per `choices.spellcasting.sources[]` and per snapshot item source; attack, DC, slots and charges from `snapshot.spellcasting`; spell lists from `prepared`, `repertoire`, `cantrips`, `spells` and the new item-source lists; focus and innate from the new snapshot lists |
| `pets` | one card per `choices.pets[]` (title from `name` or the kind label, the same `KIND_LABEL` as `pets/index.js` L18), numbers from `snapshot.pets[key]`, abilities from the new list, equipment with nicknames. No `questions` and no `answerId` |
| `actions`, `features` | feats from `choices.slots` (`kind: feat`); the group comes from the **slot id** (`class-*`, `ancestry-*`, `archetype-*` including Free Archetype, `skill-*` and `general-*`), not guessed from Pathbuilder's `featType` (`groupOfFeatType`, L92). Features from `snapshot.features`. Familiar abilities, embedded actions and the fixed tables are today's code |
| `warnings` | `ref_unresolved`, `snapshot_stale`, and a count of Unsupported entries |
| keys | made from stable ids where the native file has them: `gear:<uid>`, `pets:<petKey>`, `slots:<sourceKey>:<rank>`. Renaming or nicknaming then never resets table state ([fmt] §10 invariant 6). Keys stay opaque strings to the viewer |

### 2.6 What forks and what is shared

**Shared, unchanged or lightly changed:**

- `handler.js` (adds format detection, two error codes and a `format` log field);
- `index.js`;
- `resolve.js` and `store.js` (adds `byIds`);
- `entries.js` and `tables.js`;
- `nameKey.js`;
- the embedded-action and grouping code;
- the sheet schema and every viewer screen.

**Refactor:** move the format-independent tail of `assembleSheet` into a module both assemblers call (say
`sheetParts.js`). That tail is `place()`, the fixed tables, `grouped`/`sortActions`/`sortFeatures`, `gearEntry`,
`spellEntry` and the skill-action linking. The 367-line `assemble.test.js` and `endToEnd.test.js` protect the
Pathbuilder path through the move.

**Pathbuilder path only:**

- export reading (`featItems`, `collectRequests` and the rest);
- `derived/` (the whole module);
- `pets/detect.js`, `pets/kinds/*`, `pets/answers.js`, `pets/familiarData.js` and the pet base tables in
  `data/pets/`;
- `statWithTotal`'s Pathbuilder-wins rule.

The native path computes no pet numbers, because the engine did.

**Native path only (new):**

- `native/format.js`: detection, version check and the migration chain (shared with the editor, §3.3);
- `native/hash.js`: the RFC 8785 freshness check (shared);
- `native/refs.js`: collects refs into resolver requests and holds the category mapping;
- `native/assemble.js`;
- `native/pets.js`: pet cards from the snapshot.

### 2.7 How parity with the editor's engine carries over

[#656](https://github.com/enmaku/portfolio-site/issues/656) planned "editor export → sheet function → compare" to catch
the editor and the function disagreeing on numbers.

- **Native characters.** The function no longer has numbers of its own, so the comparison turns into a
  **contract test**: for every fixture, each Stat in the native-path sheet equals the snapshot's Stat (value and
  breakdown). Every ref resolves or is listed.
- **The comparison that still finds real disagreements** moves to the **plain export**. The editor's optional plain
  Pathbuilder export is run through the Pathbuilder path, and the totals are compared with the native snapshot.
  This checks the projection ([fmt] §9.2) and the sheet function's Pathbuilder rules against the engine, which is
  what #656 wanted.
  - Known, cited differences are logged, as the fixtures in #656 already log Pathbuilder disagreements: variants not
    applied on the Pathbuilder path, ABP until #679 is fixed, and custom modifiers if owner question 7 leaves them
    out.

## 3. Shared code and the work estimate

### 3.1 Function side

| Work | Files | Days |
| --- | --- | --- |
| Format detection, error codes `format_too_new` and `snapshot_missing`, an `invalid_build` message that covers both formats, a `format` log field | `handler.js`, `handler.test.js` | 0.5 |
| `byIds` store method and `resolveRef` with name fallback | `store.js`, `test/memoryStore.js`, `resolve.js`, `resolve.test.js` | 0.5–1 |
| Pull the shared tail out of `assembleSheet` | `assemble.js` → `sheetParts.js` | 1–2 |
| Native assembler (header, stats, skills, gear with containers, spells, actions and features by slot id) | `native/assemble.js`, `native/refs.js` | 2–3 |
| Native pet cards from the snapshot | `native/pets.js` | 1–1.5 |
| Tests: the #681 examples as fixtures (once their numbers are real), sheet-schema validation of the output, the Stat-equality contract test, stale, missing, newer and older versions, unresolved refs | `native/*.test.js`, `test/` | 2–3 |
| **Function total** | | **7–10** |

### 3.2 Viewer side

| Work | Files | Days |
| --- | --- | --- |
| `?c=` route source, parsing and precedence, store and table keys | `src/pages/projects/CritcrafterPage.vue`, a new `viewer/shareKey.js`, `src/stores/critcrafterViewer.js` | 0.5–1 |
| Fetch the share document and its failure states; native bodies skip pet answers | `viewer/loadSheet.js`, `viewer/useSheetLoader.js` and tests | 1–1.5 |
| Recent entries for share keys (shape change with old entries kept) | `viewer/recent.js`, `CritcrafterLanding.vue` | 0.5–1 |
| Stale strip and badge, "newer CritCrafter" and "not saved with numbers" states | `CritcrafterTopper.vue`, `CritcrafterFailure.vue`, `loadSheet.js` `FAILURE_MESSAGES` | 0.5–1 |
| Gear: containers nest in place, Not carried, nicknames, worn and invested marks (held if owner question 2 keeps it) | `screens/GearScreen.vue`, a gear model | 2–3 |
| Spells: item sources with DC, signature star, heightened and repeat preparations | `screens/SpellsScreen.vue` | 1 |
| Stats: initiative, senses and resistances rows, a variant-rules line | `screens/StatsScreen.vue`, `detail/statsModel.js` | 1 |
| Pets: equipment nicknames, construct and follower numbers when present; the questions UI simply stays hidden | `screens/PetsScreen.vue`, `viewer/petsModel.js` | 0.5–1 |
| `sheet.schema.json` optional fields, SPEC, CONTEXT, About text | docs | 1 |
| **Viewer total** | | **9–12** |

### 3.3 Modules shared with the editor

These are needed by both the editor and the function:

- the format-id constant and version check;
- the `vN → vN+1` migration chain ([fmt] §6);
- the JCS hash;
- the category → corpus-type mapping and the id minting used by the ingest.

Estimate 1 to 2 days, counted once.

**Where they live is not decided.** The editor is ESM bundled by Vite under `src/`. The function is a separate CommonJS
package (`functions/package.json`, Node 22) that deploys only `functions/`. Two workable shapes:

1. Put the shared modules under `functions/critcrafter/shared/` as plain ESM `.mjs` files. Node 22 can `require()`
   ESM from CommonJS (unflagged from 22.12, so check the runtime's minor version first), and Vite imports them by
   relative path.
2. Write them in `src/` and copy them into `functions/` at build time, with a check that the copy matches.

This is an ADR-sized choice for the spec. It is listed as fog below.

### 3.4 Total

**About 17 to 24 person-days.** This does not include:

- the share read function and Firestore share document, which #650 needs anyway;
- the editor writing the snapshot fields from §2.3, which is a small addition to the engine's output.

For comparison: option A is about 3 to 5 days, with no gains. Option C is option B plus about 10 to 20 days.

## 4. Stale snapshots

### 4.1 When a snapshot can be stale or missing

- **The editor's share copy.** It is written on save by the editor, which always has the engine, so it is fresh when
  written. **Make it a rule of publishing:** the share document is written only with a snapshot whose `choicesHash`
  matches, so a stale share copy cannot be produced by CritCrafter itself.
- **A bundle change after publishing.** `computed.bundle == rules.bundle` still holds, so by the format's rule the
  snapshot is **fresh relative to its bundle**. The numbers are the ones the editor showed when it saved. A newer
  corpus may have renamed entries; the name fallback in §2.4 covers that. The character updates the next time the
  owner opens and saves it.
- **Files from other writers, or hand-edited files** (a later file upload in the viewer, or a third party). The
  snapshot may be stale or absent ([fmt] §4: "Writers … may leave it out").

### 4.2 Checking freshness in the function

[exp]: a 10-line RFC 8785 canonicaliser plus `node:crypto` SHA-256 over `choices`:

- reproduces `computed.choicesHash` for the Fighter and Summoner examples (both report fresh);
- reports stale after a one-field edit (`choices.level += 1`).

The examples hold only strings, integers, booleans and nulls. If a non-integer number ever enters `choices`, a full
JCS implementation (ECMAScript number serialisation) is needed; the `canonicalize` package or a vendored copy
covers it.

The check must run **before** migration, because migrating rewrites `choices` and would always break the hash.

### 4.3 What the viewer shows

| Case | Function | Viewer |
| --- | --- | --- |
| Fresh | renders; `source.snapshot: "fresh"` | nothing extra |
| Stale (hash mismatch, or `computed.bundle ≠ rules.bundle`) | renders the snapshot numbers anyway; `source.snapshot: "stale"`; warning `snapshot_stale` | a thin amber strip under the topper: "These numbers may be out of date. Open the character in the editor to refresh them." Numbers render normally; no per-number markers, in the spirit of SPEC "Pet answers" (no banners on numbers) |
| No `computed` | 422 `snapshot_missing` | a failure state: "This character was saved without its numbers. Open it in CritCrafter and save it again." Back, no Retry |

**The rejected alternative** was to project `choices` without a snapshot through option A. That needs computed totals
the projection takes from the snapshot ([fmt] §9.2), so it has nothing to work from.

## 5. Loading

### 5.1 The route and the hops

**Today:**

- `CritcrafterPage.vue` reads `?hero=` then `?id=` (L24-L33; hero wins).
- `loadSheet.js` fetches the body (`fetchPathbuilderBody` L40, `fetchHeroBody` L67) and POSTs it
  (`buildSheetFromBody` L88).
- `useSheetLoader.js` keeps the body in memory for pet-answer re-posts (L38-L72).

**Proposed:**

1. **`?c=<key>`** is a third source. The key is checked by shape only (base64url, at least 22 characters for 128
   bits, per #650) before any fetch.
   - Precedence: `c`, then `hero`, then `id`. A link carries only one in practice; the order only has to be
     deterministic, as SPEC "Access and routing" requires for `hero` over `id`.
2. **GET the share document** from the read function #650 decided ("open to anyone with the key, no App Check"). This
   is a plain GET, so there is no preflight, matching the existing relays. The response is the native JSON.
3. **POST that body verbatim** to `critcrafterSheet`, as with a Pathbuilder body. No `petAnswers`: native pets carry
   their choices.

**Why two hops and not a read function that also builds the sheet:**

- The sheet function stays stateless and keeps "never sees the id" (SPEC "Function boundary": "The function never sees
  the Pathbuilder id"). It never sees the share key either.
- A file upload (paste or upload is not in v1, but is the obvious next source) uses the same POST.
- The cost is one extra round trip. A combined endpoint is a later optimisation, not a design change.

### 5.2 Telling the formats apart

**In the function**, in `handler.js` after the JSON parse, replacing the single check at L87:

- `parsed.format === "critcrafter-character"` takes the native path. `schemaVersion` must be an integer; `choices`
  and `computed` are checked in §4.
- Otherwise, if `parsed.build` is an object, it takes the Pathbuilder path (unchanged, including `petAnswers`).
- Otherwise it is `422 invalid_build`, with the message changed to "The body must be a Pathbuilder export or a
  CritCrafter character."

Only the constant `format` key is used. Native files have no `build` key and Pathbuilder exports have no `format`
key ([fmt] §2; #646: Pathbuilder's `build` has no version field). This depends on owner question 4 (the format id
name): if the name changes, the constant changes.

**In the viewer**, the source already says what to expect:

- a share document must have `format === "critcrafter-character"`, or the viewer shows the share failure below;
- `?id=` and `?hero=` bodies keep today's checks (`success === true && build`, L58).

A future file source would call one `detectFormat(json)` with the same rules as the function.

### 5.3 Errors

| State | Cause | Message (site voice, no undo talk) | Actions |
| --- | --- | --- | --- |
| `share-not-found` | the read function answers 404: the character was deleted, its key was regenerated, or a mistyped link | "This character link no longer works. Ask its owner for a new link." | Back |
| `share-unreachable` | network failure or 5xx from the read function | "CritCrafter couldn't load this character. Check your connection and try again." | Retry |
| `format-too-new` | the function answers `format_too_new` (§5.4) | "This character was saved by a newer CritCrafter. Reload the page to update." | Reload |
| `snapshot-missing` | §4.3 | as there | Back |
| `sheet-failed`, `schema-unsupported` | unchanged | unchanged | unchanged |

`schema-unsupported` (an unknown *sheet* `schemaVersion`, `loadSheet.js` L106) stays the viewer's only check on the
sheet itself. The sheet stays at `schemaVersion` 1 because every addition is optional.

### 5.4 Versions

There are two independent version numbers:

- the **native `schemaVersion`**, which is input;
- the **sheet `schemaVersion`**, which is output, stays 1 and only gains optional fields.

How the function handles the native version:

- **Equal to the newest it knows:** render.
- **Lower:** check freshness on the original `choices`, migrate with the shared chain, then render. The file is never
  written back; the function is read-only.
- **Higher:** refuse with `422 format_too_new`. A higher number means a breaking change ([fmt] §6), and [fmt] §6 says
  such a reader "does not edit or re-save the file. It may still show `computed`".
  - Showing the snapshot would be possible, but the refs and slots it has to pair with may have changed shape. A
    clear failure is safer than a half-rendered sheet.
- **Unknown fields:** ignored. `extensions` is ignored by the function.

**Deploy order.** The function deploys by hand (`firebase deploy --only functions:critcrafterSheet`, runbook
"Procedure: function deploy and App Check"). The site deploys from GitHub Pages. If the editor starts writing
`schemaVersion` N+1 before the function knows it, every new share copy fails with `format_too_new`. The runbook
should gain one line: **deploy the function before the site** for any native format bump.

### 5.5 Keys for table state, Recent and viewer state

**Today:**

- table state is keyed by the Pathbuilder id or `sot:<slug>` (`tableStorage.js` L8; `heroSource.js` `heroStoreKey`);
- Recent holds `{id, name}` for Pathbuilder ids only (`recent.js`);
- viewer UI state is keyed the same way (`critcrafterViewer.js`).

#650 says table state and Recent are "keyed by id kind plus id".

**Proposal:**

- **Table state, pet table state and viewer UI state** use `cc:<character id>`. That is the native `id` UUID, which
  the sheet echoes as `source.characterId`.
  - It survives a regenerated share key. The `cc:` prefix cannot collide with digits or `sot:`.
  - The key is only known after the load, which is when table state is read today anyway.
- **Recent** stores `{kind: "c", key, name}` beside the old `{id, name}` entries, which are read as `kind: "id"`.
  Reopening needs the share key, so Recent must hold it.
  - Holding the share key on the device is fine: it is a link the user was given.
  - A regenerated key turns the Recent chip into `share-not-found`.
- **Fog:** #661 syncs the editor's table state privately to the owner's account. Whether the viewer, opened by the
  owner on a phone through `?c=`, should read and write that synced table state instead of local storage belongs to
  the mobile map ([#640](https://github.com/enmaku/portfolio-site/issues/640)), where the viewer half of conditions
  already went (#666).

## 6. What the native path gains, and which screens change

| Data | Shown for native characters? | Screen |
| --- | --- | --- |
| **Containers** (nesting by `in`), **Not carried** | yes: containers expand in place on the Gear screen with their contents. Not carried is its own collapsed group, outside the Bulk total (the snapshot's Bulk already excludes it) | Gear |
| **Nicknames** (items, weapons, armor, pet gear, containers) | yes: the shown name everywhere (gear rows, the Strike names in `snapshot.strikes`, the pet equipment list). The real item name is the detail sheet's subtitle, and rules text is for the real item | Gear, Stats (Strikes come from gear), Pets |
| **Worn, invested** | yes: worn armor and items marked, the invested diamond, an invested count against 10. AC comes from the snapshot's worn armor, so the `wornInExport` guess goes away | Gear, topper |
| **Held** | **depends on owner question 2.** If `held` is the saved loadout, the hands-limit table state starts from it; if held is table state only, it is today's behaviour | Gear, Stats (hands) |
| **Eidolon** (boosts, preset, transcendence, attacks) | yes: full numbers from the snapshot, Strikes with damage, no "Your choices" questions | Pets |
| **Construct** (modifications, tier) | yes: numbers from the snapshot; modifications as abilities | Pets |
| **Followers** | name and type; numbers only where the engine models the follower. Out-of-boundary followers stay Unsupported with no numbers ([fmt] §3.6) | Pets |
| **Swarm, horde** | minimal cards as today; a name if owner question 8 keeps it | Pets |
| **Familiar options** (Skilled skill, Fast Movement, Resistance types) | yes: the numbers include them, and abilities are listed with their option | Pets, Actions (Familiar group) |
| **Variants** (ABP, Free Archetype, Ancestry Paragon, Proficiency without Level) | yes: numbers are the engine's, so the ABP bug #679 does not arise. Free Archetype and Ancestry Paragon feats are grouped by slot id. One "Variant rules: …" line in the Stats screen's Features expansion or the About text | Stats, Actions, Features |
| **Custom modifiers** | yes: a "Custom modifier" line with its note in the Breakdown (already a snapshot line, [fmt] §4) | every Breakdown (no component change) |
| **Unsupported entries** | yes: tagged "from import, unverified"; their pinned numbers are Breakdown lines | Actions, Features, Gear, Spells |
| **Spell sources** | staff and wand sections with the engine's DC instead of `Other Spells`' null; signature spells starred; heightened and repeat preparations listed at the slot rank; house-rule sources | Spells |
| **Initiative, senses, resistances, weaknesses, immunities** | yes (new optional `header` or `stats` fields) | Stats, topper detail |
| **Strike damage** | the full damage Breakdown (Strength, specialization, runes) instead of one "Pathbuilder damage bonus" line | Gear, Stats |

**Screens that do not change:** Skills (except an Unsupported tag on a Lore), the bottom bar, and the HP keypad and
rests. Tap-to-explain and the Breakdown component take the snapshot's Stats as they are, because they are the same
shape ([fmt] §4).

**The Pathbuilder path stays exactly as it is.** None of these gains reach `?id=` or `?hero=` characters, because
their exports do not carry the data.

## 7. The MVP's done criteria, restated

[#665](https://github.com/enmaku/portfolio-site/issues/665) lists "the parity test against the sheet function passes" and
"an unedited import exports back with nothing changed except the computed values". In the new terms:

**Sheet-function parity becomes two tests.**

1. **Native parity (contract).** For every per-class fixture (levels 1, 5, 10, 15, 20) and the #681 examples, the
   sheet the native path returns:
   - validates against `sheet.schema.json`;
   - has every Stat equal to the snapshot's (value and breakdown);
   - resolves every ref, or lists it as `ref_unresolved` with an explanation.
2. **Plain-export parity.** For the same fixtures, the editor's optional plain Pathbuilder export, run through the
   Pathbuilder path, gives the same values as the native snapshot for every stat the sheet shows. Exceptions are
   logged, rules-cited differences (rules win, as in #656):
   - variants, which the Pathbuilder path does not apply;
   - ABP Perception and saves while #679 is open;
   - custom modifiers, if owner question 7 leaves them out of the plain export;
   - stats the plain export cannot carry (eidolons and the other pets Pathbuilder drops).

**Round-trip export becomes three checks.**

1. **Pathbuilder → native → plain export.** An unedited import of every existing Pathbuilder export (the six table
   characters included) exports back as a plain export equal to the original, except:
   - computed values;
   - the listed bug fixes (`"Invested"`, `resistances`, the stale ABP bonus, armor row names);
   - placeholders.

   Each exception appears in `import.differences`. This is #665's criterion, unchanged in spirit, now against the
   *plain* export.
2. **Native → save → reload.** Unchanged:
   - `choices` hash to the same `choicesHash`;
   - `extensions` survive verbatim;
   - an older `schemaVersion` migrates to the current one and is written only on save.
3. **Native → share copy → viewer.** The share copy:
   - is the native document (without `import.original` if owner question 5 says so);
   - always carries a fresh snapshot;
   - renders in the viewer with the native-parity result above.

"The share-key viewer link works" (already in #665's feature list) is check 3.

## 8. Where the answer depends on open owner questions from #681

| #681 question | Effect here |
| --- | --- |
| 1. Content id form | §2.4: `<category>:<slug>` gives one-hop document lookups once the ingest and bundle share id minting; Foundry ids need a `foundryId` corpus field and index. The name fallback works either way |
| 2. Held state: choice or table state | §6: whether Gear shows held items and whether the viewer's hands-limit table state starts from a saved loadout |
| 4. Name, path, extension | §5.2: the format-id constant used for detection |
| 5. Share copy leaves out `import.original` | size and privacy only. The function never reads `import` at all, not even `differences`. [exp]: the Fighter example is 25.4 KB pretty-printed with the original and 9.5 KB compact without it; both are far under the function's 1 MB limit and #650's 256 KB cap |
| 6, 7. Familiar options and custom modifiers in the plain export | §7 plain-export parity: which differences must be logged |
| 8. Swarm and horde | §6: whether those cards carry a name |
| 9. Unpaired imported containers | §6: such a container renders as a container tagged Unsupported (as drafted) or not at all |
| 3. Schema licence | no effect |

## 9. Fog and ticket candidates (not created)

- **For the spec, a change to the #681 draft:** the snapshot additions in §2.3 (`features`, focus and innate spell
  lists, item-source spell lists, pet abilities, `unarmoredAc`, optional per-armor AC). These are refs and numbers
  the engine already has, and none is rules text.
- **Fog: the share read function and share document.** The endpoint shape, the Firestore path, what the share copy
  contains (owner question 5) and its caching. The policy is decided (#650); the endpoint is not. It fits the map's
  existing "account, sync and import screens" fog.
- **Fog or ADR: where code shared by the editor and the function lives** (§3.3). It covers the migration chain, the
  JCS hash, id minting and the plain-export projection.
- **For the spec: one id minting for the Firestore corpus and the static bundle** (§2.4). Also whether the widened
  ingest adds `class`, `ancestry` and `language` entries to the corpus.
- **Mobile map fog:** whether the viewer uses the owner's synced table state for share-key characters (§5.5).
- **Runbook task when built:** deploy the function before the site for native format bumps (§5.4).
- **Prototype candidate:** the Gear screen with containers, Not carried and nicknames on the phone layout. The
  desktop Gear tab is decided (#668); the mobile one is not.

## Sources

- [main] at `09e95e2`:
  - `functions/critcrafter/handler.js` L8-L17, L87-L91;
  - `functions/critcrafter/index.js` L14-L21;
  - `functions/critcrafter/assemble.js` L22-L65, L92-L100, L115-L143, L172-L185, L254-L272, L427-L431;
  - `functions/critcrafter/resolve.js` L5-L11, L87-L115;
  - `functions/critcrafter/store.js` L8-L22;
  - `functions/critcrafter/entries.js` L80-L116;
  - `functions/critcrafter/tables.js` L47-L55;
  - `functions/critcrafter/derived/index.js` L21-L43;
  - `functions/critcrafter/derived/stat.js` L38-L43, L74-L116;
  - `functions/critcrafter/derived/gear.js` L20, L167;
  - `functions/critcrafter/pets/index.js` L18-L26, L101-L119;
  - `functions/critcrafter/pets/detect.js` L1-L60;
  - `functions/critcrafter/pets/answers.js` L1-L31;
  - `scripts/critcrafter-ingest-lib.mjs` L11-L20, L352-L383;
  - `src/features/critcrafter/viewer/loadSheet.js` L4-L14, L40-L60, L67-L80, L88-L111, L126-L135;
  - `src/features/critcrafter/viewer/useSheetLoader.js` L38-L87;
  - `src/features/critcrafter/viewer/heroSource.js` (`heroStoreKey`);
  - `src/features/critcrafter/viewer/recent.js` L4-L37;
  - `src/features/critcrafter/table/tableStorage.js` L8;
  - `src/pages/projects/CritcrafterPage.vue` L3, L24-L38;
  - `src/stores/critcrafterViewer.js` L4-L15;
  - `functions/package.json` (`engines.node` 22);
  - `docs/critcrafter/SPEC.md`: Architecture, Access and routing, Corpus, Function boundary, Sheet format, Derived
    stats, Screens and state, Pet answers, What the function computes;
  - `docs/critcrafter/sheet.schema.json` (`required`, `$defs` `stat`, `bulk`, `gear`, `pet`, `entry`, `header`);
  - `docs/critcrafter/runbook.md` (Procedure: function deploy and App Check; Monitoring);
  - `src/features/critcrafter/CONTEXT.md` (Share key, Pathbuilder export, Sheet function, CritCrafter sheet, Stat,
    Table state).
- [fmt] `research/native-character-format`:
  - `docs/research/native-character-format.md` §1.2, §2, §3.1, §3.5, §3.6, §4, §6, §7, §9, §10, §13, §14;
  - `critcrafter-character.schema.json` (`$defs/computed`, `snapshotSheet`, `pet`);
  - `examples/fighter-free-archetype-l10.json`, `summoner-pets-gear-abp-l7.json` and
    `wizard-prototype-import-l5.json`.
- Tickets: #639 (Notes, Decisions so far, Not yet specified), #681 (resolution comment), #650 (resolution and the
  2026-12-23 comment), #665 (resolution and comments), #656, #646, #677 (comments), #679 (state: open), #661, #666,
  #668, #647, #660, #640.
- [exp] (scratchpad, not committed): `jcs-check.mjs` canonicalises `choices` (sorted keys, `JSON.stringify` for
  scalars), hashes it with `node:crypto`, and compares the result with `computed.choicesHash` before and after a
  one-field edit. The Fighter and Summoner examples are fresh before the edit and stale after it; the Wizard example
  has no snapshot.
