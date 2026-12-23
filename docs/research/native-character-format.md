# CritCrafter's native character format

Research ticket [What does CritCrafter's native character format look like?](https://github.com/enmaku/portfolio-site/issues/681),
child of wayfinder map [#639](https://github.com/enmaku/portfolio-site/issues/639) (CritCrafter Desktop). Researched
2026-12-23; revised the same day after the owner answered the nine open questions (comments on #681; see section 13).
Branch `research/native-character-format`; not for merge.

Files:

- `docs/research/native-character-format/critcrafter-character.schema.json`: the draft JSON Schema (draft 2020-12).
- `docs/research/native-character-format/examples/`: three worked characters, all valid against the draft:
  - `fighter-free-archetype-l10.json` is built from a real Pathbuilder capture. The generator reads the capture; the
    file itself holds no Pathbuilder data.
  - `summoner-pets-gear-abp-l7.json` shows an eidolon with attacks, a familiar with options, a swarm, nested
    containers, nicknames, attached spells, a generic wand, Not carried, custom modifiers, ABP and a third-party
    extension.
  - `wizard-prototype-import-l5.json` holds everything the reference prototype's `?char=import` character does,
    including Unsupported entries, an unrecognised imported bag kept as a working container, a baseline and a planned
    pick. It has no snapshot, to show that a snapshot is optional.
- `docs/research/native-character-format/gen-examples.mjs`: builds the examples and validates them. It also checks
  the Stat sum invariant and seven files that must fail (see "Worked examples").

**The owner's ruling this works from (2026-12-23, ticket body and the map's "Format principle").** CritCrafter
stores and shares characters in its own published, versioned, object-oriented format: the choices are the source of
truth, plus a snapshot of the computed numbers marked as derived. Pathbuilder JSON is an optional plain export: only
what Pathbuilder itself writes, with Pathbuilder's bugs fixed. Table state is never exported. The format holds ids and
the user's own data, never rules text.

**Owner, after the first draft (2026-12-23): the two formats are fully separate.** A user imports or exports one
format or the other, and neither file ever contains the other. A native file (export or share copy) holds no
Pathbuilder data: no embedded export, no Pathbuilder tuples or objects, no Pathbuilder id. A Pathbuilder export holds no
native data.

## Short answer

```text
{
  "format": "critcrafter-character",      the format id; tells it apart from a Pathbuilder {success, build}
  "schemaVersion": 1,                      integer; bumped only on a breaking change
  "id": "<uuid>",                          stable character id (never the share key, never a Pathbuilder id)
  "rules": { "bundle": "2026.12.23" },     the bundle the ids were last resolved against (drives migration)
  "meta": { name, createdAt, updatedAt, generator },
  "details": { pronouns, age, appearance, notes, ... },          free text, no effect on numbers
  "choices": {                             EVERYTHING the engine reads, nothing else (hashed)
    level, variants, slots[], spellcasting.sources[], inventory{items[], money}, pets[], modifiers[], baselines[]
  },
  "import": { source, importedAt, differences[] },        import marks in native terms; no Pathbuilder data
  "computed": { "derived": true, engine, bundle, choicesHash, sheet{...} },   optional snapshot, numbers only
  "extensions": { "<reverse.domain>": {...} }                     third-party data, kept verbatim
}
```

- Every pick is a **ref** `{id, name}`. The `id` is a rules-bundle id `<category>:<slug>` and `name` is the display
  fallback. An Unsupported entry is `{name, unsupported: {kind, category?, level?, option?, sourceBook?, pinned?}}`
  instead: described in native terms, never as a Pathbuilder tuple.
- **Slots** follow the #657 selections-by-slot record. Their ids are deterministic and, for feats, follow Foundry's
  `<group>-<level>` names.
- The **computed snapshot** reuses the viewer's `Stat {value, breakdown[]}` shape. It counts as fresh only when its
  `choicesHash` is the SHA-256 of the canonical (RFC 8785) `choices` *and* its bundle equals `rules.bundle`.
- **Table state has no field anywhere.** Unknown fields are ignored on read. Third parties get `extensions`.
- **Pets of every kind are full typed records**, swarms and hordes included. **`held` is persistent loadout.**
- **Plain Pathbuilder export:** the bug fixes from the export-conventions research survive. Its extensions do not:
  no trailing `{"display"}` objects, no `eidolons[]`, `constructs[]` or `followers[]`, no `build.critcrafter`, no
  swarms or hordes, familiar options bare.

## Method and sources

Evidence tags used below:

- **[foundry]**: `foundryvtt/pf2e` source code (Apache-2.0), branch `v14-dev` at commit `da90f9cb` (2026-12-23). Read
  through the GitHub API.
- **[wg]**: Wanderer's Guide at `e9659d36` (2026-12-22), GPL-3.0. **Read to learn only. Nothing was copied.**
- **[capture]**: the real Pathbuilder exports on `research/pathbuilder-probe-captures` (`2d2eb759`) and that branch's
  note.
- **[conv]**: `research/export-conventions` (`docs/research/export-conventions.md`, #677).
- **[gear]**: `research/gear-export-projection` (#676).
- **[rune]**: `research/rune-rules` (#672).
- **[var]**: `research/variant-rules` (#674).
- **[inv]**: `research/pathbuilder-export-inventory` (`pathbuilder-records/docs/13-export-field-inventory.md`).
- **[proto]**: the reference prototype at `prototype/critcrafter-editor-layout` (`b62d8f3b`).
  - The README and `editor-prototype/store.js`, `editor-prototype/spells.js`.
  - `gear-prototype/gear.js`, `pets-prototype/pets.js`, `pets-prototype/petData.js`.
  - `levelup-prototype/build.js`, `levelup-prototype/boosts.js`, `levelup-prototype/progression.js`.
- **[main]**: files on `main`, read only.
  - `docs/critcrafter/sheet.schema.json`, `docs/critcrafter/SPEC.md`, `src/features/critcrafter/CONTEXT.md`.
  - `docs/critcrafter/fixtures/pathbuilder-exports/`, `functions/critcrafter/derived/stat.js`.
- **Tickets**, read with their comments: #657, #677, #676, #650, #661, #660, #662, #663, #668, and the map's Notes and
  Decisions.

No Pathbuilder probing was done.

## 1. Prior art

### 1.1 Foundry pf2e actor JSON [foundry]

- **Shape.** A character actor's `system` mixes three kinds of data:
  - build data: `details.level`, `details.keyability`, and `build.attributes.boosts` keyed by level
    `{1, 5, 10, 15, 20}` plus `manual` and the ABP `apex` (`src/module/actor/character/data.ts` L75-L193);
  - **table state**: `attributes.hp.value` and `temp`, `resources.heroPoints`, `resources.focus.value`;
  - descriptive text: the biography.
- **Items.** Everything else is an embedded item, and each item is a **full copy of the compendium entry, rules text
  included** (`system.description.value`, `system.rules`, `publication`). A link back to the compendium is kept in
  `_stats.compendiumSource` (`src/module/item/abc/document.ts` L30).
  - Feats are placed in slots by `system.location`, an id of the form `${groupId}-${level}`
    (`src/module/actor/character/feats/group.ts` L63, L73). The groups are `ancestry`, `class`, `skill`, `general`,
    `archetype` (Free Archetype), `bonus` and others (`feats/collection.ts`).
  - Choices made inside an item live in `flags.pf2e.rulesSelections`, and grants in `flags.pf2e.itemGrants` and
    `grantedBy` (`src/module/item/base/data/system.ts` L70-L103).
  - Physical items carry `quantity`, `containerId` (nesting by parent id),
    `equipped: {carryType, handsHeld, inSlot, invested}` and `subitems`. The carry types are `attached`, `dropped`,
    `held`, `implanted`, `installed`, `stowed` and `worn` (`item/physical/data.ts` L19-L45, L112-L117;
    `item/base/data/values.ts` L23-L31).
  - Weapon runes are numbers: `runes: {potency, striking, property[]}` (`item/weapon/data.ts` L148-L152).
  - Spellcasting entries are items with a `tradition`, an `ability`, a `prepared` type and `slots`
    (`item/spellcasting-entry/data.ts`).
- **Versioning.** Every document records `_migration.version`. A `MigrationRunner` brings older documents up to
  `LATEST_SCHEMA_VERSION = 0.961`, and documents older than `MINIMUM_SAFE_VERSION = 0.841` cannot be migrated
  (`migration/runner/base.ts` L17-L21; `migration/index.ts`).
- **Variants are world settings, not actor data.** Free Archetype is `game.pf2e.settings.variants.fa`
  (`feats/collection.ts` L66-L80). An exported actor therefore cannot say whether it was built with Free Archetype.

**Learn:**

- slot ids named `<group>-<level>`;
- choices inside an entry as a flag-keyed map;
- grants as a back-pointer;
- containers nested by a parent id;
- runes as numbers;
- one migration number with a runner and a minimum safe version.

**Avoid:**

- embedding rules text (#660 forbids it, and it bloats a file);
- mixing table state into the character;
- variant rules living outside the character.

### 1.2 Wanderer's Guide JSON export [wg] (GPL: learned from, not copied)

- **The envelope is exactly "choices plus a derived snapshot".** The v4 file is `{version: 4, character, content}`
  (`frontend/src/process/export/json/json-v4.ts`):
  - `character` is the stored record;
  - `content` is a computed dump: max HP, AC, proficiencies as `{total, parts}`, spells, inventory, bulk, speeds and
    companions;
  - the dump's own `_README` says: *"The <character> section is what WG reads, this section is solely for you!"*
- **Import reads only `character`.** It **rejects any `version` other than 4** and strips the id, so an import always
  creates a new character (`process/import/json/import-from-json.ts`).
- **The stored record:**
  - selections are an opaque `operation_data.selections: Record<string, string>` keyed by operation id;
  - variants sit on the character (`variants: {free_archetype, ancestry_paragon, automatic_bonus_progression, …}`);
  - the inventory is a **tree** (`container_contents[]`) with `is_equipped` and `is_invested`;
  - companions are a list;
  - it also embeds full content objects (`details.ancestry`, `class`, `background`), and table state (`hp_current`,
    `hp_temp`, conditions, `focus_point_current`) and roll history sit on the same record
    (`frontend/src/schemas/content.ts` L490-L523, L851-L917, L1034-L1094).

**Learn:**

- the two-part envelope, where readers that cannot compute use the derived part;
- per-character variants;
- an explicit integer version.

**Avoid:**

- refusing every other version (we ignore unknown fields within a major version instead);
- opaque selection keys (ours are readable slot ids);
- embedded content and table state.

**Alternative noted:** a container tree, as Wanderer's Guide does. Rejected, see 3.6.

### 1.3 Pathbuilder's `build` [inv][capture][conv]

- `{success, build}` with about 40 keys and **no version field** (#646).
- Feats are positional tuples `[name, option, category, level, slotKey, choiceType, parent]`. Equipment tuples run 2
  to 4 long and are told apart by value.
- Names are display names (`"Energy Resistant - Fire"`), so name changes are breaking changes.
- No variant switches: Free Archetype and Ancestry Paragon show only as slot keys. ABP shows only as overwritten
  `pot`, `str` and `res` values and `"Potency Bonus"` mods.
- Pets other than companions and familiars are dropped. There is no worn or held state for gear, and containers are
  flat.

**Learn:** everything the import has to undo.

**Avoid:**

- tuples (meaning carried by position);
- display names as keys;
- no version;
- derived totals mixed in with choices and indistinguishable from them (`acTotal`, `attack`).

### 1.4 Community schemas

None found for PF2e characters.

- [Pf2ools' schema](https://github.com/Pf2ools/pf2ools-schema) (MIT, Zod plus JSON Schema) covers game *content* only,
  with no character record.
- [PathfinderJson](https://github.com/JaykeBird/PathfinderJson) reads a first-edition sheet site's JSON.
- Marcus Downing ([Dyslexic Character Sheets, Patreon post](https://www.patreon.com/posts/19069749)) gave up on an
  open format because sheets carry "too much active behaviour". Our answer to that is the derived snapshot, which
  carries the computed numbers so a reader without the rules engine still has them.
- A [Paizo forum thread on an open API](https://paizo.com/threads/rzs2p2i5) discusses JSON but shows no finished
  standard.

These came from one web search (snippets only). Nothing from them is used in the design.

## 2. Top-level shape

| Key | Holds | Why |
| --- | --- | --- |
| `format` | `"critcrafter-character"` | A file can be recognised without guessing; the viewer routes it apart from `{success, build}`. |
| `schemaVersion` | integer | Same convention as the viewer's sheet (additive within a version). |
| `id` | UUID v4 | Stable identity for sync (`users/{uid}/characters/{id}`, #650). Not the share key, which is a capability and never enters the file. |
| `rules.bundle` (+ `foundrySha`) | bundle version the ids were last resolved against | What a migration compares against (#657). |
| `meta` | name, timestamps, `generator` | Who wrote the file. The name is user data. |
| `details` | descriptive free text | No effect on numbers; any string key allowed. |
| `choices` | the selections record | The source of truth; hashed. |
| `import` | that the character was imported, when, and the import-differences list and warnings, in native terms | Outside the hash: it is a record of what happened, not input. Holds no Pathbuilder data. |
| `computed` | the derived snapshot | Optional; marked `derived: true`. |
| `extensions` | third-party data by reverse-domain key | A safe place for other tools. CritCrafter keeps it verbatim and drops any other unknown key on re-save. |

**What lives inside `choices` and what does not.** Variants, custom modifiers and baselines are inside, because the
engine reads them and a change to any of them must make the snapshot stale. The import-differences list is outside.

## 3. Choices

### 3.1 Content refs

- **`contentRef`:** `{id, name, status?, selections?, option?}`.
  - `id` is `<category>:<slug>`, for example `feat:archer-dedication`, `class:fighter`, `spell:fireball` or
    `item:breastplate`. The bundle build mints it from Foundry's slug and guarantees it is unique. A suffix such as
    `@legacy` is used only where two boundary entries would collide.
  - `name` is always written. It is the display fallback for readers without the bundle, and the name-matching key if
    an id ever goes missing.
  - `selections` holds the choices made inside an entry (the skill for Assurance, the cantrip for Adapted Cantrip),
    keyed by the entry's choice-set flag as Foundry's `rulesSelections` is [foundry].
  - `option` keeps an imported sub-choice that could not be mapped to `selections`, as free text.
  - `status: "unresolved"` is a migration result: the entry is kept and flagged until the user replaces it.
- **`unsupportedRef`:** `{name, unsupported: {kind, category?, level?, option?, sourceBook?, pinned?}}`.
  - The entry is described in native terms: its `kind` (feat, spell, item, ...), its category in words (`Skill Feat`),
    level, sub-choice and book. **No Pathbuilder tuple or object is kept** (owner: the formats are fully separate). This
    replaces #657's "keep the raw tuple": a Pathbuilder export rebuilds the entry's row from these fields, and the item's
    quantity and location come from the inventory record as for any item.
  - `pinned[]` holds the entry's numbers taken from the import (`{stat, amount, type}`). They show as "from import
    (unverified)" lines.
- A ref is exactly one of the two. The schema rejects an `id` together with `unsupported`.

**Alternatives for the id:**

- Foundry's 16-character `_id` or compendium UUID: stable inside Foundry, but opaque, tied to one upstream, and
  meaningless to a third-party reader.
- Names alone: unstable, as the remaster renames show (Pathbuilder's problem).

`<category>:<slug>` is readable, and renames go through the alias table either way. **Owner: `<category>:<slug>`.**

### 3.2 Slots

- **Shape:** `{id, level, kind, value, imported?, acknowledged?, grantedBy?}`.
- **Only filled or marked slots are stored.** The engine derives the full slot list from the choices [proto
  `progression.js`, `build.js` `wanted()`]. Picks above `choices.level` are planned ahead, as the prototype plans to
  level 20.
- **Slot ids are deterministic:**
  - `ancestry`, `heritage`, `background`, `class`, `deity`;
  - `class:<choice>` (for example `class:school`, `class:thesis`, or a construct innovation's modifications);
  - `boosts-<level>`;
  - `skills:<source>` (`class`, `background`, `heritage`, `int-<level>`);
  - `skill-increase-<level>`;
  - `languages:<source>`;
  - feat slots `<group>-<level>`, as Foundry names them [foundry]: `ancestry-1`, `class-2`, `skill-2`, `general-3`,
    `archetype-2` (Free Archetype, Foundry's own group id) and `ancestry-paragon-1`;
  - a granted slot is `granted:<slot>` with `grantedBy` (Natural Ambition gives `granted:ancestry-1`; Versatile
    Human gives `granted:heritage`).
- **Values by `kind`:**
  - `pick` and `feat`: a ref;
  - `boosts`: `{ancestry, background, backgroundFree, class, free, alternateAncestryBoosts?}`. These are the
    prototype's source groups [proto `boosts.js`]. Fixed ancestry boosts and flaws are derived, not stored.
  - `skills`: an array of skill ids. The 16 slugs, or `lore:<Name>`.
  - `skill`: one skill id;
  - `languages`: refs or `{custom}`, because the prototype allows custom languages.
- **Marks:**
  - `imported` is `true` or `{confidence: exact|inferred|guessed, note}` (#657's confidence note).
  - `acknowledged` is the warn-and-allow acknowledgement [proto `ack`].
  - Orphaned granted slots and prerequisite problems are derived, not stored.
- **No retraining history.** Retraining means changing the earlier pick (#664). The rejected take C's `retrains`
  field is not carried.

### 3.3 Variants

`choices.variants` holds `{abp, freeArchetype, ancestryParagon, proficiencyWithoutLevel}` as booleans, and is open to
more keys. These are the Settings panel's per-character toggles (#668). Free Archetype and Ancestry Paragon are MVP;
ABP is live; Proficiency without Level is a placeholder. The rest were dropped by the owner after #674.

This is the record Pathbuilder lacks [capture: no variant switch in the export] and Foundry keeps outside the actor
[foundry].

### 3.4 Spellcasting

The record is `spellcasting.sources[]`, one per class, archetype, custom or unsupported source [proto `spells.js`]:

- **Every source:** `key` (`class:wizard`, `archetype:sorcerer`, `custom:<n>`, `unsupported:<n>`), `kind`, `name`,
  `grantedBy`, `tradition`, `ability`, and `type` (`prepared`, `spontaneous`, `charges` or `uses`).
- **Prepared:** `cantrips`, `spellbook` (the whole book), and `prepared: {"<slot rank>": [refs]}`.
  - A spell below the slot's rank is heightened, and a repeat is "prepared again". This matches the prototype's
    `extraPrepared` and records #662's decision that prepared choices are build data.
- **Spontaneous:** `repertoire: {"<rank learned at>": [refs]}` and `signature: {"<rank>": contentId}`.
- **Slot table:** `slotModifiers: {"<rank>": n}` is the per-rank custom modifier, and also how slots at a rank the
  table lacks get added.
- **Custom sources:** `slots`, `charges`, and `spells: [{spell, rank}]`.
- **Unsupported:** the imported caster described natively: `type`, `tradition`, `ability`, `proficiency` (rank),
  `slots`, and its lists (spells outside the boundary as unsupported refs). No Pathbuilder caster object is kept.

What is not stored:

- **Item sources** (staves, the shared Wands section, attached spells). They are derived from the inventory, as the
  prototype's `syncItemSources` does.
- **Focus and innate spells.** They follow from slots and selections.
- **Cast marks, focus spent and charges spent.** These are table state (#661).

### 3.5 Inventory

The record is `inventory.items[]`, a flat list, plus `money {pp, gp, sp, cp}` (lossless, [capture]). Each item is
`{uid, item: ref, qty, in, worn?, held?, invested?, nickname?, runes?, material?, spells?, container?, imported?}`.

- **`in`:**
  - `null`: carried loose, worn or held;
  - a container item's `uid`: inside it. Containers nest by parent id, as in Foundry's `containerId` [foundry].
  - `"not-carried"`: the prototype's Not carried section (`stash`), which counts no Bulk. The uid `not-carried` is
    reserved.
- **`container: true`** marks a structural container whose item the bundle does not know as one: an imported bag with
  an unrecognised name, or an Unsupported item that held things. Items whose `in` names it stay inside it. **A user's
  bag is never dropped or emptied** (owner); the import lists a warning.
- **Rules the schema enforces:**
  - an **invested item is never inside a container** (owner, #677);
  - a not-carried item is not worn, held or invested [proto `moveItem`].
- **`worn`** is build data: AC, investment and the worn-backpack Bulk rule depend on it, and the owner ruled worn body
  armor build data on #676.
- **`held`** (0, 1 or 2 hands) is part of the character's loadout and **persistent**: it is saved with the character
  and kept across sessions, not only a session-start default (owner). This settles the tension with #661's list and
  `CONTEXT.md`'s "equip toggles": what is held is character data, like what is worn.
- **`invested`** is meaningful only on items with the Invested trait, which is where Pathbuilder's flag is wrong
  [capture].
- **`nickname`** replaces the shown name everywhere and leaves the item untouched [proto `shown()`, `setNick`]. It is
  allowed on every item, pet equipment included (owner, #677).
- **`runes`** are the runes actually on the item, as numbers, like Foundry's [foundry] [rune]:
  - `potency`;
  - `striking` (weapons), `resilient` (armor), `reinforcing` (shields);
  - `property: [refs]`. Energy-Resistant's damage type is a `selections` entry, not part of the name.
  - Under ABP, fundamental runes do not exist (GM Core), so the engine ignores and flags any that are stored. Property
    slots under ABP equal the ABP potency (owner, #672). Dormant runes are derived.
- **`spells`** covers spells that are a *choice*:
  - attached spells (`attached: true`, the Attach spells option, #668);
  - the spell a generic wand or scroll holds (Foundry's "Magic Wand (1st-Rank Spell)" style).
  - A rules staff's own spells come from the bundle and are not stored.
- **Not stored, because they are table state (#661):** a shield raised, shield HP, consumed counts, charges spent.

### 3.6 Pets

The record is `pets[]`. Each pet is `{key, kind, name?, grantedBy?, equipment[], unsupported?, imported?}` plus a
block for its kind. The kinds are `animalCompanion`, `familiar`, `eidolon`, `construct`, `follower`, `swarm` and
`horde`, the viewer's own kinds [main `sheet.schema.json` `pet.kind`]. Constructs and followers are first-class kinds
(owner, #677). **Swarms and hordes are full pets like any other** (owner, #681): typed kinds with their own blocks, not
name-only. An out-of-boundary pet's `unsupported` holds only the granting feature's name and book.

| Kind | Block | Notes |
| --- | --- | --- |
| animal companion | `animal`, `incredible`, `specializations[]` | Mature is derived from feats. The incredible type takes effect at its feat's level. |
| familiar | `specific`, `form`, `abilities[{ability, option}]` | `option` is the native form of `"Ability (Option)"` (owner, #677): Skilled takes a skill id, Fast Movement a speed, Resistance two damage types. Abilities are re-chosen daily and are build data (#663). |
| eidolon | `type`, `preset`, `size`, `boosts{"5","10","15","20"}`, `transcendence`, `attacks[{role, name, damageType, option}]` | Eidolon attacks are modelled (owner, #677). Evolution feats stay in class feat slots (#663). |
| construct | none beyond the common fields | Its modifications are class choice slots; its tier comes from feats. |
| follower | `type` | Out-of-boundary followers keep their choices and show no numbers (#663). |
| swarm | `swarm: {creature, form, abilities[{ability, option}]}` | Swarmkeeper. Choices come from the archetype's hand-authored pet table; the shape mirrors the familiar's. Numbers in the snapshot like any pet. |
| horde | `horde: {creature, form, abilities[{ability, option}]}` | Necrologist undead horde. Same shape as the swarm. |

**The Pets map's stored answers map one to one** onto this record (SPEC "Pet answers"):

- `eidolon.preset` becomes `eidolon.preset`;
- `eidolon.boosts` becomes `eidolon.boosts`;
- `eidolon.transcend` becomes `eidolon.transcendence`;
- `familiar.skilledSkill` becomes the Skilled ability's `option`;
- `familiar.fastSpeed` becomes the Fast Movement ability's `option`.

So the one-time copy of viewer answers on import (#650) is mechanical.

### 3.7 Custom modifiers and baselines

- **`modifiers[]`** are `{stat, amount ≠ 0, note?}`, one per stat (#659's single arbitrary modifier, which replaced
  the older "overrides").
  - `stat` is a **stat key**: `ac`, `hp`, `perception`, `initiative`, `class-dc`, `speed`, `save:<id>`,
    `skill:<skillId>`, `strike:<item uid>`, `spell-attack:<source>`, `spell-dc:<source>`, `focus-dc`, `bulk`, or
    `pet:<petKey>:<any of these>`.
  - The prototype keys by label (`'Armor Class'`), which breaks on renames and nicknames.
  - The same keys name stats in the snapshot and should name table state's stats.
- **`baselines[]`** are `{target, value, note?}`: facts the import could not reconstruct as choices, such as
  `skill-rank:medicine = E` when the level of the second increase is unknown (#657). The engine honours a baseline
  until the user replaces it with real picks.

### 3.8 Import provenance

`import` holds only:

- `source` (`pathbuilder`) and `importedAt`;
- `differences[]`: `{what, level, engine, imported, note}`, the prototype's import-differences list plus import
  warnings (an unrecognised container, an Unsupported entry). `what` is a stat key, slot id, item uid or short label;
  `engine` and `imported` are plain numbers or strings, never copied export structures.

Import marks (`imported` with confidence and note) stay on slots, items, sources and pets, and baselines stay in
`choices.baselines`, because none of them embeds Pathbuilder data.

**Removed (owner):** `import.original` (the embedded export), `originalSha256`, `pathbuilderId`, and Unsupported
entries' `raw`. **Open item:** where, if anywhere, the original export is kept for the import-differences list and for
re-import. It cannot be inside the native file. Candidates for the spec: nowhere (differences are computed once at
import and stored as above; re-import means importing again); or a private, non-exported sidecar document beside the
synced character (`users/{uid}/characterImports/{id}`), never part of any native file or share copy.

### 3.9 What the prototype holds, field by field

| Prototype state [proto] | Native field |
| --- | --- |
| `state.level`, `state.slots[]` (`id`, `level`, `kind`, `cat`, `value`, `imported`, `ack`, `grantedBy`, `unsupported`) | `choices.level`, `choices.slots[]` (`cat` is derived from the id) |
| boost slot `{anc, bg, bgFree, cls, free, altAncestry}` | `boostPicks` |
| `state.overrides[] {stat, delta}` | `choices.modifiers[]`, keyed by stat key |
| `state.diffs[]` | `import.differences[]` (plain values) |
| `state.abp`, `state.variants` | `choices.variants` |
| `state.options.attachSpells` | **not in the character**: a per-user editor option (fog: where editor options live) |
| `sp.casters[]`: wizard (`book`, `prep`, `cantrips`), sorcerer (`rep`, `sig`), unsupported (`readonly`), custom (`kind`, `charges`, `spells`), `adj`, `slots` | `spellcasting.sources[]` (`spellbook`, `prepared`, `cantrips`, `repertoire`, `signature`, `unsupported`, `charges`, `spells`, `slotModifiers`, `slots`) |
| item-derived casters (`fromItem`, `fromWands`) | derived from `inventory` |
| `sp.focus`, `sp.innate` | derived from slots |
| `sp.used` (cast marks, focus, innate, charges) | table state, excluded |
| `state.gear[]`: `uid`, `id`, `name`, `qty`, `in` (`stash`), `worn`, `invested`, `nick`, `runes {pot, str, props}`, `magic`, `unsupported`, `imported`, `on`, `grip` | `inventory.items[]`: `uid`, `item`, `qty`, `in` (`not-carried`), `worn`, `invested`, `nickname`, `runes`, `spells`, unsupported ref, `imported`, `held` (persistent; `grip` is the hand count) |
| shield `raised`, `hp` | table state, excluded |
| `state.money` | `inventory.money` |
| `state.pets`: companion (`animal`, `incredible`, `spec`), familiar (`form`, `abilities`, `skilled`, `fastSpeed`, `resist`), eidolon (`type`, `preset`, `boosts`, `evolutions`), follower (`type`, `tier`, `unsupported`) | `pets[]` (`evolutions` are class feat slots; `tier` is derived) |
| `state.hpCur`, `hpTemp`, `petHp`, `conds` | table state, excluded |
| undo history, `picking`, `inspect` and other UI state | not data |

`wizard-prototype-import-l5.json` is this table filled in from the prototype's `?char=import` preset.

## 4. The computed snapshot

- **Envelope:** `computed = {derived: true, generatedAt, engine {name, version}, bundle, choicesHash, sheet}`.
- **Sheet contents:**
  - level, class line, size, attribute modifiers;
  - max HP, AC with the worn armor (shield lowered), the worn shield's numbers;
  - Perception, initiative, class DC, saves with ranks, skills and Lores with ranks;
  - Strikes (attack Stat, damage dice plus bonus Stat plus extra dice, trait names);
  - per spellcasting source (item sources included): attack, DC, slots or charges, plus the focus pool;
  - speeds, senses, languages, resistances, weaknesses, immunities;
  - Bulk (decimals, so not a Stat) with its limits, and the invested count;
  - each pet's numbers.
- **The Stat shape is reused.** `$defs/stat` is the viewer's `{value, breakdown[{label, amount, type}]}` with the
  same `bonusType` enum and the same invariant (the amounts sum to the value). It drops `actions`, which carry rules
  text. The viewer (and the native-viewer ticket
  [How do the viewer and sheet function take native characters alongside Pathbuilder exports?](https://github.com/enmaku/portfolio-site/issues/682))
  can render these numbers with its existing Breakdown component.
- **The whole sheet is not reused.** The viewer's sheet embeds rules HTML in every entry, which the format must not
  carry (#660). It also depends on the sheet function's name resolution.
- **Snapshot breakdown labels:**
  - a custom modifier is an `untyped` line labelled "Custom modifier";
  - an Unsupported entry's pinned number is labelled "<name> (from import, unverified)".
- **Staleness.** `choicesHash` is `sha256:` plus the hex SHA-256 of `choices` serialised by
  [RFC 8785 (JCS)](https://www.rfc-editor.org/rfc/rfc8785). The snapshot is fresh only when the hash matches the file's
  `choices` and `computed.bundle == rules.bundle`.
  - A reader with an engine recomputes when the snapshot is stale, or when its own engine or bundle differs.
  - A reader without one shows the snapshot and says "may be out of date" when the hash does not match.
  - `engine.version` is informational.
- **Writers** produce the snapshot on save when the engine is available, and may leave it out. Example 3 has none;
  such a file is still a complete character.
- **Conditions and other table state are never applied** to the snapshot.

## 5. Table state

There is no table-state field anywhere in the format (#661; owner on #677: "never in any export, file or shared").

Excluded explicitly:

- current HP, temp HP and shield HP;
- a shield raised;
- slot, focus, innate and charge use;
- consumed counts;
- conditions;
- pets' current HP.

Prepared spells, inventory quantity, worn and held items and investment are build data and are in the format (#661
points 5 and 6, #676 ruling, owner on #681 for held).

## 6. Versioning and migration

- **`schemaVersion` is an integer**, additive within a version, the same as the viewer's sheet:
  - producers may add optional fields;
  - readers ignore unknown fields;
  - a breaking change bumps the number.
- **Readers.** CritCrafter migrates older files on open with a chain of pure `vN → vN+1` functions (Foundry's runner
  pattern), and writes the new version only on save.
  - A reader that meets a **higher** version than it knows does not edit or re-save the file. It may still show
    `computed`.
  - Wanderer's Guide's strict equality check is rejected; it breaks every reader at every additive change.
- **Content migration** runs when the open bundle differs from `rules.bundle`:
  1. Every ref id that is missing from the bundle goes through the **bundle's alias table** (old id → new id). The
     alias table ships with the bundle, never in the character. On a hit, the ref is rewritten and its `name`
     refreshed.
  2. On a miss, the ref keeps its id and name and gets `status: "unresolved"`. It is never dropped (#657). It is
     listed in Needs attention until the user picks a replacement.
  3. `rules.bundle` is updated on save.
  - The alias table also maps Pathbuilder display names (`Energy Resistant - Fire`) to ids for import [rune]. It lives in
    the bundle, so no Pathbuilder name enters the character.
- **Forward compatibility for third parties:** `extensions`, the always-present `name` on refs, and `computed`.

## 7. Licensing

- **What the format carries:**
  - content ids and entry names;
  - the user's own data (name, nickname, details, notes);
  - computed numbers with Breakdown labels.
- **It never carries rules text,** descriptions, rule elements or images, **and no Pathbuilder data** (owner). Holding
  ids changes nothing about the bundle's licence obligations (#660).
- Deity names and other proper nouns in a character are the user's data. #660 only excluded deity *lists* from the
  bundle.
- Not legal advice.

## 8. Publication

- **Schema location:** in this repo as `docs/critcrafter/character-format/critcrafter-character.schema.json`, beside a
  `CHANGELOG.md` (one entry per additive change and per version bump) and the worked examples as fixtures.
- **Static copy:** the same file served from the site under a versioned path, for example
  `/critcrafter/schema/character/v1.json` from `public/`. The site deploys from GitHub Pages, so the file is static and
  readable cross-origin.
- **`$id`:** the draft uses the GitHub blob URL, as `sheet.schema.json` does today. Switch it to the served URL once
  that exists.
- **Name (owner: as drafted):** "CritCrafter character format". Format id `critcrafter-character`, served at
  `/critcrafter/schema/character/v1.json`, files named `*.critcrafter.json`.
- **Licence for the schema itself (owner): CC0-1.0**, so any tool may implement it without conditions. This is separate
  from the ORC/OGL notices on the rules tables (#660); the repo has no licence file today, so the published schema
  carries its own CC0 notice.

## 9. Mapping to and from the plain Pathbuilder export

### 9.1 What survives from the export-conventions proposal [conv]

| Proposal item | Plain export | Why |
| --- | --- | --- |
| `"Invested"` only on investable items that are invested | **kept** (bug fix) | Pathbuilder's own field, filled correctly. |
| `resistances` with the real, highest-per-type values | **kept** (bug fix) | Pathbuilder sums every armor row, worn or not [capture]. |
| ABP projected as Pathbuilder does, without the stale `"Potency Bonus"` | **kept** (bug fix) | [capture] variants-3. |
| `armor[].name` as the row's own name; real `armor[].qty` | **kept** (bug fix) | Pathbuilder names every armor row after the worn one [capture]. |
| Weapon nickname in `display` | **kept** | Pathbuilder's own `nameOverride` does exactly this [capture] (`Probe Blade`). |
| Container name in `containerName` (nickname when set) | **kept** | Pathbuilder's container name is user-typed [capture]. |
| A container item's row naming its parent bucket (nesting) | **kept** | It is the ordinary "item inside a container" row Pathbuilder writes (`Spacious Pouch I` inside `Probe Pack` [capture]). Only the bucket-to-row pairing relies on names. |
| Not carried as an item-less bucket named "Not carried" | **kept** | A plain Pathbuilder container. Consumers count its Bulk (accepted, #677). |
| Item spells merged into `Other Spells (Staves etc)` | **kept** | Pathbuilder's own pseudo-caster [gear] [capture]. |
| Armor and shield nicknames in `display` | **dropped** | Pathbuilder has no armor nickname [capture]; `display` gets the generated label. |
| Trailing `{"display": …}` on equipment and pet-equipment tuples | **dropped** | Extension. |
| `eidolons[]`, `constructs[]`, `followers[]` | **dropped** | Extension. These pets stay implied by `feats` and `specials`, as in Pathbuilder. |
| Familiar options as `"Skilled (Stealth)"` | **dropped**: bare, as Pathbuilder writes them (owner) | The option lives only in the native format. |
| `build.critcrafter` (`variants`, `gear`, `spellSources`, `projectionHash`, modifiers, raw data, baselines) | **dropped** | The native format carries all of it. A Pathbuilder export holds no native data (owner). |
| Swarms and hordes | **never written** | Pathbuilder doesn't support them (owner); they stay implied by `feats`, as in Pathbuilder. |

### 9.2 Native → plain export (projection)

- **Identity:**
  - `name` from `meta.name`;
  - `class`, `ancestry`, `heritage`, `background` from the slot refs' names;
  - `level`, `keyability`, `sizeName`, `languages`;
  - `deity` from the `deity` slot;
  - `gender` and `age` from `details`, else `"Not set"`.
- **`abilities`:** the scores from `computed` (modifier × 2 + 10, with partial boosts as Pathbuilder shows them).
  `breakdown` comes from `boosts-1`:
  - `ancestryFree` is the ancestry's free picks;
  - `ancestryBoosts` and `ancestryFlaws` are derived;
  - `backgroundBoosts` is background plus backgroundFree;
  - `classBoosts`;
  - `mapLevelledBoosts` is levels 5 to 20 (with capitalised names, Pathbuilder's casing [inv]).
- **`proficiencies`:** from the engine's ranks (0, 2, 4, 6, 8). **`lores`** from the Lore skill ids.
- **`feats`:** one tuple per filled feat slot.
  - Shape: `[name, option, category, level, slotKey, "standardChoice", parent]`.
  - Slot keys in Pathbuilder's words: `Free Archetype 2`, `Ancestry Paragon 1` [capture].
  - Granted feats are `"Awarded Feat"` rows [capture].
  - The option comes from `selections` (or `option`) as Pathbuilder spells it.
  - Unsupported feats are rebuilt from their native fields: `[name, option, category, level, slotKey, ...]`.
- **`specials`:** class features from the engine. Eidolon, construct and follower traces stay where Pathbuilder puts
  them.
- **`equipment`, `weapons`, `armor`, `equipmentContainers`, `money`:** as #676 and section 9.1 above.
  - Weapons and armor carry fundamental runes as `pot`, `str` (`striking`, `greaterStriking`, `majorStriking`) and
    `res` strings.
  - Property runes are Pathbuilder display names via the alias table.
  - Under ABP, these fields are overwritten as Pathbuilder does, so the real runes are lost in the plain export.
  - Pet equipment uses `[name, qty]` tuples.
- **`pets[]` and `familiars[]`:** companions and familiars in Pathbuilder's packed name forms [conv §1.4, §1.5].
  - Companions: `animal`, `mature`, `incredible`, `incredibleType`, `specializations`, `armor`.
  - Familiars: `specific` and `abilities`, with options bare as Pathbuilder writes them.
  - Eidolons, constructs, followers, swarms and hordes are not written.
- **`spellCasters`:** class and archetype sources, with the item sources merged into `Other Spells`.
  - Still map fog: heightened and repeat preparations, higher-rank repertoire entries, signature spells and house-rule
    casters. Nothing here decides them.
- **Computed keys Pathbuilder carries** (`acTotal`, `weapons[].attack`, `damageBonus`, `mods`, `attributes`): from
  `computed`, so the plain export always agrees with the native snapshot.
  - **Custom modifiers: still open (owner).** It waits on the custom-bonus capture added to
    [Capture Pathbuilder ABP exports for unworn armor, a second weapon, a shield and skill potency](https://github.com/enmaku/portfolio-site/issues/680). The candidate is
    Pathbuilder's own `mods` as `{"<label>": {"Untyped Bonus": n}}`, which the sheet function reads
    [main `derived/stat.js` L74-L83].
- **Never written:**
  - variants (only their traces: slot keys, ABP numbers, Proficiency-without-Level numbers [capture]);
  - worn and held state for non-armor items;
  - item-to-spell links;
  - baselines, the import record, table state.

### 9.3 Plain export → native (import)

The rules are #657, #676 §4 and #677 §3.2, now landing in native fields:

- **Picks:**
  - ancestry, heritage, background and class become ref slots by alias lookup, `imported: true`;
  - empty strings and `"Not set"` or `"None selected"` placeholders leave slots open [inv].
- **`boosts-1`** comes from `abilities.breakdown`, and `boosts-5` to `boosts-20` from `mapLevelledBoosts`.
- **Feats:**
  - a slot key gives the slot id (`Class Feat 2` → `class-2`, `Free Archetype 2` → `archetype-2` and sets
    `variants.freeArchetype`, `Ancestry Paragon 1` → `ancestry-paragon-1` and sets `variants.ancestryParagon` [var]);
  - `"Awarded Feat"` rows are grants and are not stored;
  - element 1 goes to `selections` when it can be mapped, else to `option`;
  - unmatched feats become unsupported refs described natively (name, category, level, option, book); the tuple is
    not kept.
  - A dual-class second class imports as Unsupported entries (owner, #674).
- **Skills:**
  - trained skills and increases are reconstructed where the sources can be told apart;
  - otherwise a **baseline** (`skill-rank:<id>`) is stored [#657].
- **Gear:**
  - tuples are parsed by value;
  - `"Invested"` is read only on Invested-trait items [capture];
  - an armor name is cross-checked against `prof` for Pathbuilder's worn-name bug;
  - a weapon nickname is a `display` that differs from the generated label;
  - containers pair with their item rows by name, with #676's fallbacks;
  - **an unpaired container stays a working container** (owner): it becomes an inventory item with `container: true`
    (an Unsupported item named after the bucket when no catalogue item matches), every item that pointed at it stays
    inside it, and an unrecognised name adds a warning to `import.differences`. A user's bag is never dropped or
    emptied, even when empty;
  - without worn information, only the worn armor and the equipped shield are worn.
- **ABP** is on when `mods.Perception` or `mods["Kineticist Impulse Attack"]` has a `"Potency Bonus"`, or when a save
  has one without an `"Item Bonus"`.
  - A save with both is Pathbuilder's stale bug: ABP is set off and the case is listed in differences.
  - Under ABP, no fundamental runes are imported [conv §3.2].
- **Pets:**
  - `pets[]` becomes animal companions and `familiars[]` becomes familiars. A familiar ability in `"(Option)"` form
    splits into ability plus option.
  - Eidolons, constructs and followers are created from `specials` and `feats` with their choices open, or filled from
    the viewer's stored answers once (#650).
- **Spellcasting:**
  - class and archetype casters become sources (lists only; slots come from the tables);
  - `Other Spells` drops spells an imported staff or wand already grants, and the rest become one custom source
    [gear];
  - unknown casters become unsupported sources described natively (type, tradition, ability, proficiency, slots,
    lists).
- **Numbers:**
  - `computed` is produced by the engine;
  - every disagreement with the totals the export carries goes into `import.differences` as plain values (rules win);
  - the export itself is not stored in the native file (see the open item in 3.8).

## 10. Invariants the schema cannot express

1. Slot ids are unique within `choices.slots`. Stat keys are unique within `choices.modifiers`.
2. Every `in` that is not `null` or `"not-carried"` names a container item's `uid` in the same list, with no cycles.
   Item uids are unique within the character, pet equipment included.
3. `signature[r]` is in `repertoire[r]`. A `grantedBy` names a slot id.
4. In `computed`, for every Stat, `sum(breakdown[].amount) === value`. `gen-examples.mjs` checks this.
5. `computed.choicesHash` is computed over RFC 8785 canonical `choices`. A mismatch means stale, not invalid.
6. Pet keys and spellcasting source keys are unique and stable for the character's life, because table state is keyed
   by them.

## 11. Worked examples

1. **`fighter-free-archetype-l10.json`** is built from the real capture
   `research/pathbuilder-probe-captures:docs/research/pathbuilder-probe-captures/variants-5-free-archetype-level10.json`
   (a throwaway Human Fighter 10 with Free Archetype). It shows:
   - imported slots, including the Archer Dedication in `archetype-2` from the slot key `Free Archetype 2`;
   - `variants.freeArchetype`;
   - the import-differences list in plain values: the saves one higher in the export because of the stale ABP bonus,
     the placeholders, awarded feats not stored;
   - no Pathbuilder data: the generator reads the capture, the file does not carry it;
   - a full rules-computed snapshot. The generator **asserts that AC 28, Longsword attack +18 and damage bonus +5 equal
     the export's own totals.** The saves differ from Pathbuilder's app by the stale +1.
2. **`summoner-pets-gear-abp-l7.json`** is hand-built. It shows:
   - ABP, and a Flaming rune in an ABP property slot;
   - an eidolon with boosts at 5 and planned at 10, and primary and secondary attacks;
   - a Pet-feat familiar granted through `granted:heritage`, with Skilled (`stealth`) and Resistance
     (`["fire", "cold"]`) and nicknamed, invested pet gear;
   - a Swarmkeeper swarm as a full pet (creature, form, an ability with an option) with its snapshot entry;
   - a held, nicknamed staff (persistent loadout);
   - Backpack → Spacious Pouch → potions nesting, nicknamed Rope and Bracers, an un-invested ring in a pouch, a tent in
     Not carried;
   - a staff with attached spells, a generic wand holding a chosen spell, a custom house-rule source;
   - a signature spell and a slot modifier;
   - custom modifiers on AC and on a pet stat;
   - a third-party `extensions` entry.
   - Its ids and numbers are illustrative.
3. **`wizard-prototype-import-l5.json`** is the reference prototype's `?char=import` character (store.js `loadPreset`,
   gear.js `starterInventory`, spells.js casters, `petPreset`). It shows:
   - the unsupported skill feat `Impulse Junkie` described natively (category, level, book);
   - the unsupported Elementalist caster (type, tradition, ability, proficiency, slots) and an unsupported item;
   - an imported bag with an unrecognised name kept as a working container (`container: true`) with its contents, and
     its import warning;
   - the out-of-boundary follower;
   - a heightened and a repeated preparation;
   - a planned level 6 pick and an acknowledged warning;
   - a baseline;
   - the AC custom modifier and differences from `state.diffs`.
   - It has no `computed`.

`gen-examples.mjs` validates all three with Ajv (draft 2020-12, using the main checkout's `node_modules`). It also
checks that seven broken variants fail:

- an invested item in a container;
- a ref that is both content and Unsupported;
- a zero modifier;
- a held item in Not carried;
- a wrong `format` id;
- an import difference carrying a copied export structure;
- a swarm without its block.

All checks passed.

## 12. Decisions and the alternatives

| Decision | Alternatives considered | Why |
| --- | --- | --- |
| A two-part file: `choices` (truth) plus an optional `computed` (derived, hashed) | choices only; snapshot only | The owner's ruling. Wanderer's Guide's v4 envelope shows the pattern works; tools without an engine still read numbers. |
| `<category>:<slug>` ids with a mandatory `name` | Foundry `_id` or UUID; names | Readable, independent of one upstream; renames go through aliases. |
| Store filled slots only, ids per Foundry `<group>-<level>` | the full derived slot list; Pathbuilder slot keys | No redundancy with the engine; Foundry naming is familiar and covers Free Archetype. |
| Flat inventory with `in` parent ids | a container tree (Wanderer's Guide) | Moves are one field; uids stay stable for table-state keys; same as Foundry and Pathbuilder. |
| Runes as numbers on the item, unchanged by ABP | Pathbuilder's strings; rewriting runes under ABP | Lossless; ABP is the engine's view, not a property of the item. |
| Variants inside `choices` | world or user settings (Foundry); left out (Pathbuilder) | The character's numbers depend on them; the Settings panel is per character. |
| Custom modifiers by stat key | by label (prototype) | Labels change with nicknames and renames. |
| Snapshot reuses the viewer's Stat, not the whole sheet | the whole sheet; a new shape | The sheet holds rules text; the Stat already has a renderer and an invariant. |
| Integer `schemaVersion`, additive, unknown fields ignored | semver; strict equality (Wanderer's Guide) | Matches the viewer's sheet; strict equality breaks readers on every addition. |
| `extensions` as the only preserved unknown data | keep all unknown keys | Bounded and namespaced; no silent half-understood data. |
| `held` as persistent loadout in `choices` | held only in table state | Owner: what is held persists with the character. |
| Native and Pathbuilder formats fully separate | embedding the original export or raw tuples | Owner: neither file ever contains the other. Unsupported entries are described natively. |
| Swarms and hordes as full typed pets | name only | Owner. |
| Unpaired imported containers kept as working containers | dropping empty ones (#676) | Owner: never drop or empty a user's bag. |

## 13. Owner answers and what is still open

The owner answered the first draft's nine questions on #681 (2026-12-23):

1. **Content ids:** `<category>:<slug>`, as drafted.
2. **Held state:** the character stores what is held and keeps it across sessions; `held` stays in `choices` as
   persistent loadout.
3. **Schema licence:** CC0.
4. **Name and path:** as drafted (`critcrafter-character`, `/critcrafter/schema/character/v1.json`,
   `*.critcrafter.json`).
5. **Fully separate formats:** neither file ever contains the other. `import.original`, `originalSha256`,
   `pathbuilderId` and Unsupported `raw` data are removed; Unsupported entries and casters are described natively.
6. **Familiar options in the plain export:** bare, as Pathbuilder writes them.
7. **Custom modifiers in the plain export:** still open; waits on the custom-bonus capture in
   [Capture Pathbuilder ABP exports for unworn armor, a second weapon, a shield and skill potency](https://github.com/enmaku/portfolio-site/issues/680).
8. **Swarms and hordes:** full typed pets in the native format; never in the Pathbuilder export.
9. **Unpaired imported containers:** kept as working containers with their contents; an unrecognised name is still a
   structural container, with a warning on import. Never drop or empty a user's bag.

**Still open:**

- Where, if anywhere, the original Pathbuilder export is kept for the import-differences list and for re-import, now
  that it cannot be in the native file (section 3.8 lists the candidates).
- Custom modifiers in the plain export (answer 7).
- The exact choice lists for swarms and hordes, which wait on their hand-authored pet tables.

## 14. Suggested fog and tickets (not created)

- **Task (now part of [Capture Pathbuilder ABP exports for unworn armor, a second weapon, a shield and skill potency](https://github.com/enmaku/portfolio-site/issues/680), per the owner):** capture the `mods`
  labels Pathbuilder writes for user "custom bonuses", so the plain export can carry custom modifiers.
- **Fog:** where the original export is kept, if anywhere (section 3.8).
- **Fog:** swarm and horde choice lists, from the Swarmkeeper and Necrologist pet tables.
- **Fog:** the eidolon attack-option vocabulary (`attacks[].option`) waits on the hand-authored eidolon tables from
  [the widened-boundary research](https://github.com/enmaku/portfolio-site/issues/671).
- **Fog (unchanged):** where per-user editor options live. `attachSpells` is not character data.
- **Fog (unchanged):** the spellcasting projection into `spellCasters`. The native record holds every case; only the
  plain export's projection is open.
- **For the spec:** one stat-key grammar shared by custom modifiers, the snapshot and table state (section 3.7), and
  the bundle's alias table format (old id → new id, plus Pathbuilder display names → id).
- **For #682:** the viewer can render `computed.sheet` with its Stat components. When the snapshot is stale it needs
  an engine or a "may be out of date" state.

## Sources

- Foundry pf2e, `https://github.com/foundryvtt/pf2e` at `da90f9cba5c4a803665751e15bfc642245c71c8e` (Apache-2.0):
  - `src/module/actor/character/data.ts` L75-L193;
  - `src/module/actor/character/feats/group.ts` L63-L73, L100, L154-L189;
  - `src/module/actor/character/feats/collection.ts` L18-L108;
  - `src/module/item/base/data/system.ts` L70-L122;
  - `src/module/item/base/data/values.ts` L23-L31;
  - `src/module/item/physical/data.ts` L19-L45, L112-L117;
  - `src/module/item/weapon/data.ts` L148-L152;
  - `src/module/item/spellcasting-entry/data.ts`;
  - `src/module/item/abc/document.ts` L30;
  - `src/module/migration/index.ts`;
  - `src/module/migration/runner/base.ts` L17-L21.
- Wanderer's Guide, `https://github.com/wanderers-guide/wanderers-guide` at `e9659d36aebc576d302ddd71637ce7780ab50c87`
  (GPL-3.0, read only):
  - `frontend/src/process/export/export-to-json.ts`;
  - `frontend/src/process/export/json/json-v4.ts` (envelope at L65-L69, content keys at L271-L304);
  - `frontend/src/process/import/json/import-from-json.ts`;
  - `frontend/src/schemas/content.ts` L490-L523, L851-L917, L1034-L1094.
- [RFC 8785, JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785).
- [JSON Schema draft 2020-12](https://json-schema.org/draft/2020-12/schema).
- Community: [Pf2ools schema](https://github.com/Pf2ools/pf2ools-schema),
  [PathfinderJson](https://github.com/JaykeBird/PathfinderJson),
  [Dyslexic Character Sheets post](https://www.patreon.com/posts/19069749),
  [Paizo forum: An Open API For Pathfinder RPG](https://paizo.com/threads/rzs2p2i5) (web search snippets only).
- Repo branches:
  - `research/export-conventions` (note §1-§3, §6);
  - `research/gear-export-projection` (§1, §3, §4);
  - `research/pathbuilder-probe-captures` (note and `variants-5-free-archetype-level10.json`);
  - `research/rune-rules` (§1, §4, §6);
  - `research/variant-rules`;
  - `research/pathbuilder-export-inventory` (`13-export-field-inventory.md` §1-§2);
  - `prototype/critcrafter-editor-layout` at `b62d8f3b` (README; `editor-prototype/store.js`, `spells.js`;
    `gear-prototype/gear.js`; `pets-prototype/pets.js`, `petData.js`; `levelup-prototype/build.js`, `boosts.js`,
    `progression.js`).
- `main`:
  - `docs/critcrafter/sheet.schema.json` (`$defs/stat`, `bonusType`, `pet`);
  - `docs/critcrafter/SPEC.md` (Pet answers);
  - `src/features/critcrafter/CONTEXT.md` (Table state, Unsupported entry, Override, Share key);
  - `functions/critcrafter/derived/stat.js` L74-L83;
  - `docs/critcrafter/fixtures/pathbuilder-exports/*.answers.json`.
- Tickets #646, #650, #657, #659, #660, #661, #662, #663, #664, #668, #672, #674, #676, #677, #678, #682.
