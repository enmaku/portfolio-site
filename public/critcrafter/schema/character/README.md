# The critcrafter-character format, version 1 (draft)

A saved CritCrafter character: one JSON document per character, in a file named `*.critcrafter.json`. The schema is
[v1.json](v1.json), what changed is in [CHANGELOG.md](CHANGELOG.md), and complete characters are in
[v1/examples/](v1/examples/):

- [human-fighter-level-1](v1/examples/human-fighter-level-1.critcrafter.json)
- [fighter-free-archetype-level-5](v1/examples/fighter-free-archetype-level-5.critcrafter.json): Free Archetype, a custom modifier and another tool's `extensions`

The schema, this file and the examples are dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (SPDX: CC0-1.0). That does not cover the rules content a
character refers to.

## Reading a character

- `choices` is the only source of truth. `computed` is a snapshot of the numbers for programs without a rules engine.
- The snapshot is current only if `computed.choicesHash` is the hash of `choices` and `computed.bundle` equals `rules.bundle`.
- Ignore fields you don't know. Keep a content id you don't know, and treat it as unresolved.
- A higher `schemaVersion` than you know: you may show `computed`, but don't save the file.

## Writing a character

- Put your own data in `extensions`, under a key that is yours. CritCrafter keeps it; other unknown fields are lost when it saves.
- Leave `computed` out unless you worked the numbers out from these `choices`.

## Rules the schema can't check

- `choices.slots` has each id once; `modifiers` has one entry for each stat key.
- Item uids are unique within the character, pets' equipment included. So are spellcasting source keys and pet keys.
- An item's `in` names a container of the same inventory, and containers don't form a loop. An invested item is in none.
- `computed.choicesHash` is `sha256:` and the hex SHA-256 of `choices` in [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785)
  canonical form.
- The lines of each `computed.sheet.stats` entry add up to its value.
- CritCrafter writes slots in order of level, then id, and modifiers in order of stat key, so that the same choices have the
  same hash. Another order is read the same but hashes differently.
