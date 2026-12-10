# Open, reusable PF2e data sources for a character editor, and their licences

Research for wayfinder ticket #647 (map #639, the desktop editor). Date: 2026-12-10. Not legal advice; counsel has not reviewed anything here. Facts are marked **(verified)** when I read the primary source in this session, **(from branch X)** when taken from an earlier research branch in this repo, and **(unverified)** when I could not confirm them.

## Summary

1. **No source carries an editor on its own.** Every candidate has the *content* (names, prose, level, traits, prices) but none has the *engine tables* an editor needs as clean data: ability-boost levels, proficiency-rank progression by level, spell slots per day, HP and AC formulas, feat-slot schedules. Foundry has some of them (feat and skill-increase levels per class) and encodes most feat effects as rule elements. Prerequisites are prose everywhere.
2. **Foundry `foundryvtt/pf2e` packs are the best MVP carrier.** They are already ingested (7 of the packs' types), carry a per-entry licence tag (ORC or OGL, plus `remaster` and source book), cover the full remaster class and ancestry list, are updated weekly, and are the only source with machine-readable effects (rule elements). The repo's licence for code is Apache-2.0 and its Paizo agreement does not extend to us; our basis is the ORC/OGL on the underlying text, as `docs/critcrafter/SPEC.md` already states.
3. **Wanderer's Guide has the most editor-shaped data** (typed "operations", ancestry/class/background rows with boosts and grants) but the repo is GPL-3.0 and I found no content licence for its 57 MB `data.sql`. Treat it as a design reference and cross-check oracle, not a bundle.
4. **Pf2eTools is a stale second opinion.** MIT code, per-source licence tag (OGL 121, ORC 19 of 140 sources), content to roughly mid-2025, and several remaster classes absent. Already used by this repo for legacy eidolons only.
5. **Pathbuilder data and Archives of Nethys are not bundle candidates.** Pathbuilder: no licence, "do not ship" (from branch `research/pathbuilder-rules-data`). AoN: AoN's own permission (Community Use) is non-commercial and not transferable, there is no API terms, and the Elasticsearch endpoint rejects non-allowlisted browser origins. Oracle and alias-pair source only.
6. **Missing from all of them**: see section "What is missing".

## Licence ground rules (primary sources)

- **ORC** (https://paizo.com/orclicense, read 2026-12-10, **verified**). "Licensed Material" includes "those expressions reasonably necessary to convey functional ideas and methods of operation of a game", and the definition lists, among others, "statistics, attributes ... traits, classes ... proficiencies, abilities, spells, skills, actions ... and equipment", "backgrounds, classes ... conditions ... spell and ability effects ... items and equipment". Grant: worldwide, royalty-free, non-sublicensable, non-exclusive, irrevocable (II.a), terminable only for breach; no commercial-use restriction appears. Database rights are covered (II.c). Conditions: ORC notice, attribution of each licensor, Reserved Material notice for our own (III.a-d); no implied endorsement (II.d); "Adapted Licensed Material" (our derivatives, to the extent they would themselves be Licensed Material) must be offered onward under the ORC, and we may not add terms or technical measures that restrict recipients (II.b). "Reserved Material" (trademarks, art, "settings, locations, worlds, plots ... proper nouns") is excluded, so deities, places and named NPCs are outside the grant.
- **Paizo licences page** (https://paizo.com/licenses, **verified**): ORC and OGL content is usable only under its own licence; ORC material cannot be relicensed as OGL and vice versa; neither licence grants the Pathfinder logo or a compatibility claim (separate Compatibility License).
- **OGL 1.0a** for pre-remaster content (text as hosted at https://2e.aonprd.com/Licenses.aspx, **verified**): section 7 forbids indicating compatibility with any trademark "in conjunction with a work containing Open Game Content"; each source's Section 15 notice must be carried. This repo already keeps a Section 15 baseline (`docs/critcrafter/LICENCE.md`).
- **Paizo Community Use Policy** (https://paizo.com/licenses/communityuse, last updated 2024-08-22, **verified**): free and non-commercial projects only, unofficial, indemnification, revocable at will; it covers logos, covers, blog text and Paizo-published art in the Community Use Package. The Paizo licences page says it "does not allow you to use Paizo's IP in products that also contain game mechanics (ie. that are released under the ORC or OGL)". An editor contains game mechanics, so the ORC/OGL route governs rules text and the CUP is relevant only to art or logos. Foundry's own README says it relies on a Paizo/Foundry agreement and points others to the CUP (**verified**), which is another reason not to treat Foundry's permission as ours.
- Consequence for every source: the rules text is usable under ORC (remaster) or OGL (legacy) regardless of who compiled it; what each *compiler* adds (selection, markup, schema, rule elements, tables) has its own, unclear status, covered per source below.

## Source by source

### 1. Foundry VTT PF2e system (`foundryvtt/pf2e`)

- **Licence (verified)**: GitHub API reports Apache-2.0 for the repo; README: "All HTML, CSS and Javascript ... Apache License v2", "Game system information and mechanics are licensed under the Open Game License (OGL 1.0a)", Paizo information "used with permission granted by the license agreement between Paizo Inc and Foundry Gaming LLC", art licensed per-pack. `static/licenses/` ships `ORCLicense.md` and `OpenGameLicense.md`. The README's blanket "OGL" line is out of date relative to the data: individual entries carry their own tag (below). The Paizo/Foundry agreement is private and does not transfer. Apache-2.0 applies to code, not to the JSON content.
- **Per-entry licence tag (verified, local clone at `a70593f`, 2026-11-22)**: `system.publication = {license, remaster, title}` on every entry. Measured:

  | Pack | Entries | ORC | OGL | Remaster flag true |
  | --- | --- | --- | --- | --- |
  | feats | 6,486 | 4,819 | 1,667 | 4,985 |
  | class-features | 882 | 786 | 96 | 816 |
  | heritages | 357 | 249 | 108 | 251 |
  | backgrounds | 547 | 259 | 288 | 269 |
  | ancestries | 54 | 38 | 16 | 38 |
  | classes | 29 | 28 | 1 | 29 |
  | spells | 2,036 | 1,505 | 531 | 1,628 |
  | equipment (all item types) | 6,005 | 4,275 | 1,730 | 4,430 |
  | actions | 592 | 500 | 92 | 509 |
  | deities | 483 | 450 | 33 | 450 |

  `license` and `remaster` are independent (some remaster-era entries are still OGL), so the licence key must be `license`, never `remaster` (matches `research/pf2e-remaster-name-drift`).
- **Coverage of player-facing remaster content (verified)**: 29 classes including Animist, Commander, Exemplar, Guardian, Necromancer, Runesmith; 54 ancestries; 357 heritages; 547 backgrounds; 184 etched-rune equipment entries (potency, striking, resilient, property runes as items); legacy entries coexist (see name drift).
- **Structure (verified by reading packs)**:
  - Classes: `hp`, `keyAbility`, `trainedSkills.additional`, `attacks`/`defenses`/`savingThrows`/`perception` as rank numbers at level 1, `ancestryFeatLevels`, `classFeatLevels`, `generalFeatLevels`, `skillFeatLevels`, `skillIncreaseLevels`, and an `items` map of class features by level. This is the best machine-readable class progression I found. Later rank increases (for example Weapon Expertise) are class-feature items whose effects are rule elements (`ActiveEffectLike`, `MartialProficiency`).
  - Ancestries: `hp`, `speed`, `size`, `boosts`, `flaws`, `languages`, `vision`, granted feature items. Backgrounds: `boosts`, `trainedSkills` (including lore), granted feat. Heritages: `ancestry` link plus rule elements (313 of 357 have `rules`).
  - Feats: `level`, `category`, `traits`, `prerequisites` as **prose** (`{"value":[{"value":"trained in at least one skill"}]}`); 4,024 of 6,486 feats have a non-empty prerequisite, none structured. Effects as rule elements: 2,567 of 6,486 feats have `rules` (ItemAlteration 999, ActiveEffectLike 800, GrantItem 657, FlatModifier 620, RollOption 582, ChoiceSet 303). Rule element counts across class-features: 618 of 882 with `rules`.
  - Spells: 13 of 2,036 have rule elements; effects are prose plus data (rank, defense, duration, area, traditions). Equipment: 1,430 of 6,005 with rules (FlatModifier 1,099); rune items have **empty** `rules` (their effect is applied by system code from the item's runes fields, not data) (verified for `striking.json`, `weapon-potency-2.json`).
  - Skills, languages, ability boost levels (5/10/15/20), proficiency formulas and spell slot tables are not in the packs (no skills pack; `wizard-spellcasting.json` only grants "Cast a Spell"). They live in system TypeScript, which is not in my sparse clone; the exact file is **unverified**.
- **Maintenance (verified)**: default branch `v14-dev`, pushed 2026-12-10; 189 commits in the 30 days before the clone; releases `pf2e-8.7.1` and `pf2e-8.7.2` (2026-11-28). Weekly cadence tracking Paizo releases.
- **Name drift**: renames happen in place with no alias or legacy-name field; 34 of 171 AoN-paired renamed spells and 30 of 209 renamed feats still exist under the legacy name; 4 feat names exist in both editions (all from branch `research/pf2e-remaster-name-drift`, measured 2026-11-21). The existing alias table (AoN pairs plus hand label table) resolves 240 of 275 export names; the 35 misses are not drift. The same table covers the editor if it keys on Pathbuilder names.
- **Already ingested here (verified from `scripts/critcrafter-ingest-lib.mjs`, `docs/critcrafter/SPEC.md`)**: only feats, spells, actions, class-features, heritages, backgrounds, equipment, familiar-abilities; stored fields are name, nameKey, level, traits, rarity, action cost, bulk, price, spell data, sanitised description HTML, aliases and licence. **Not stored**: prerequisites, `rules` (rule elements), ancestries, classes, deities, boosts, skill and level progression. The pinned SHA is `a70593f`, 17,020 documents, in Firestore with client access denied (function-only), so an editor needs either a new read path or a bundled export.

### 2. This repo's Firestore `rulesEntries` corpus

- **Licence**: inherits Foundry's per-entry tags; the in-app notice is `src/features/critcrafter/about/aboutContent.js`, with the counsel caveat still open (`docs/critcrafter/LICENCE.md`).
- **Coverage**: see above; about 16.9k relevant entries before familiar abilities (`docs/critcrafter/runbook.md`, ingest log). It is a *viewer* corpus: it has no ancestry, class, boost or prerequisite data, so it cannot feed an editor without widening the ingest.
- **Structure**: flat documents with description HTML. Reads go through the function (Admin SDK); there is no client read path (`firestore.rules` denies all), so a desktop editor must either call a new function, or ship a build-time snapshot.
- **Maintenance**: manual ingest, dry run by default, mirror semantics, rollback by re-pinning (runbook).
- **Name drift**: nameKey and alias machinery already exist and are the right place to reuse for editor names.

### 3. Wanderer's Guide (`wanderers-guide/wanderers-guide`)

- **Licence (verified)**: repo LICENSE is GPL-3.0 (GitHub API, `LICENSE.txt`). README and docs describe an open-source builder, a public API and self-hosting, and do not mention a licence for the content. `data/data.sql` (57,620,770 bytes, downloaded and parsed) has no licence header; only 73 rows carry a `publication.license` tag, all `"ORC"` and all Starfinder Tech Core, so per-entry provenance is essentially absent. The website's terms page is a client-rendered shell (HTTP 200 for any path), so its terms are **unverified**. Net: the rules text underneath is Paizo's (ORC/OGL), but WG's compilation and its operations (authored JSON) have no stated content licence, and a GPL repo that contains a content dump does not tell us its terms apply to the data.
- **Coverage (verified, dump parsed)**: 104 content sources (Pathfinder and Starfinder, many "(backport)" and "(in progress)"); 14,940 ability blocks (11,556 feats, 2,328 class features, 679 heritages, 140 actions), 118 ancestries, 656 backgrounds, 59 classes (includes Starfinder), 2,731 spells, 7,174 items, 166 languages, 1,277 traits, 1,591 creatures. Player Core, Player Core 2, GM Core, Howl of the Wild, Battlecry, Rage of Elements and others are present as published sources.
- **Structure**: the most machine-readable of all candidates. Rows hold `operations`: typed JSON (`addBonusToValue`, `adjValue`, `select`, `giveAbilityBlock`, `giveSpell`, `giveSpellSlot`, `conditional`, and so on, documented in `docs/guides/operations.mdx`). Non-empty operations: ancestries 118/118, classes 59/59, backgrounds 655/656, feats 4,233/11,556, class features 2,160/2,328, items 993/7,174. Prerequisites are string arrays; 5,621 ability blocks have one, usually feat names (`{"Quick Draw"}`), sometimes prose (`trained in at least one skill`), so only feat-to-feat prerequisites are quasi-structured. Class and ancestry rows include the full progression as operations, which is exactly what an editor needs and what no other source has; but the engine that interprets them is WG's frontend (GPL).
- **Maintenance (verified)**: repo pushed 2026-12-08, CI and E2E; rate limits on the API (240 per 60 s per IP for the anonymous JWT) and authenticated access (`Authorization` header, POST only). The dump is a snapshot in git, not an API contract.
- **Name drift**: spells and items appear renamed in place like Foundry (a crude field match on `data.sql`: `Sure Strike` 1, `True Strike` 0; `Repair Toolkit` 1, `Repair Kit` 0), so the same alias table would be needed; legacy and remaster sources coexist as separate `content_source` rows.

### 4. Pf2eTools (`Pf2eToolsOrg/Pf2eTools`)

- **Licence (verified)**: MIT for the repository (`LICENSE.md`, "Copyright (c) 2017 TheGiddyLimit and contributors"). `data/sources.json` tags every source with `license`: 121 OGL and 19 ORC, plus each source's copyright entries, which is a better per-source tag than most. The README says only "official" Paizo data is included and aims at "a 1:1 copy of the original data". No separate data licence is stated; MIT over compiled Paizo text does not alter the ORC/OGL basis.
- **Coverage**: 140 sources, newest releases Rival Academies (2025-03-05) and Shining Kingdoms (2025-06-04); has Player Core (PC1), PC2, Howl of the Wild, Treasure Vault, Rage of Elements, Dark Archive (verified in `sources.json`). **Class files** (`data/class/`): remaster versions exist only for bard, cleric, druid, fighter, ranger, rogue, witch, wizard (`-pc1`); I did not find Animist, Exemplar, Commander, Guardian, Necromancer, Runesmith, and no remaster Barbarian, Monk, Champion or Sorcerer file (directory listing 2026-12-10; maybe elsewhere, treat as **likely gap**).
- **Structure**: tagged text (`{@feat Rock Runner|PC1}`) with `prerequisites` as a tagged string, `leadsTo`, `remaster` flag, `featType`, activity and traits. Effects are prose; no rule elements or operations.
- **Maintenance (verified)**: commits on 2026-10-25, 2026-06-07 and 2026-02-17: occasional, volunteer, content stops at 2025.
- **Name drift**: keeps legacy and remaster as **separate records** (`True Strike` in CRB and `Sure Strike` in PC1 both present; `Light` in both CRB and PC1; `Magic Missile` legacy only), so exact-match against a mixed-edition Pathbuilder export hits without an alias, but nothing links a pair (verified by parsing spell files). Already used here for legacy Secrets of Magic eidolons (`docs/critcrafter/SPEC.md`).

### 5. Pathbuilder rules data (from branch `research/pathbuilder-rules-data`, #624)

- Re-verified today only that `https://pathbuilder2e-data.b-cdn.net/data_remastered80.txt` is still served, 3,929,004 bytes, `access-control-allow-origin: *`, `cache-control: public, max-age=2592000`. A browser `fetch` was not tested.
- **Licence**: none attached; the product's earlier research found no ToS; our ADR 0032 decided not to read it. Ship nothing from it. The earlier branch records 245 tables (feats ~113, class specials ~71, spells 14, items 13, ancestries, backgrounds, classes), content only with proficiencies and HP as prose, no progression tables, and engine logic only in the 4.2 MB bundle.
- **Use**: its names are the *key* an editor's export must round-trip, so it is a naming authority for the Pathbuilder side, never a data source.

### 6. Archives of Nethys (AoN)

- **Licence and stance (verified)**: footer and Licenses page: "uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy ... We are expressly prohibited from charging you to use or access this content" (https://2e.aonprd.com/Licenses.aspx). The joint Paizo/AoN statement (https://www.archivesofnethys.com/movingforward.html, dated July 24) says the commercial licence was replaced by a "much less formal" agreement, art outside the Community Use Package is being removed, and AoN remains an official rules archive. That is AoN's permission, not ours, and covers no data compilation; there is no API terms or robots.txt (from branch `research/aon-text-embedding`, 2026-11-21).
- **Endpoint (from branch, partly re-verified)**: `elasticsearch.aonprd.com/aon/_search` is anonymous and read-only (I re-queried it today: index `aon-20261116-195046`, `Assurance` returns `prerequisite` as prose plus `remaster_id`), but the CORS allowlist rejects arbitrary origins (403 from non-localhost, non-AoN origins), so a browser cannot use it.
- **Structure**: prose plus `legacy_id`/`remaster_id` pairs; prerequisites prose; no effects. A category count query for `rune` returned 0, so runes live under another category (**unverified** which).
- **Use**: alias pairs at ingest and an oracle for checks, as SPEC already says. Not a bundle source.

## Comparison table

| Source | Licence of the data | Remaster player coverage | Machine-readable prereqs | Machine-readable effects | Maintenance | Name-drift handling | Role |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Foundry pf2e packs | Per-entry ORC or OGL tag; repo code Apache-2.0; Paizo deal not ours | Full (29 classes, 54 ancestries, 357 heritages, 547 backgrounds) | No (prose) | Yes, rule elements on about 40% of feats and 70% of class features | Weekly | In place, no alias field; legacy often deleted | **MVP carrier** |
| `rulesEntries` (ours) | Inherits Foundry tags | Viewer types only; no ancestries, classes, prereqs, rules | No | No | Manual ingest | nameKey plus alias table | Reuse the machinery, widen the ingest |
| Wanderer's Guide | GPL-3.0 repo; no content licence found; per-row tag on 73 rows | Broad, Starfinder mixed in, some "in progress" | Partly (feat names) | Yes, typed operations incl. class and ancestry progression | Active | In place | Design reference and oracle |
| Pf2eTools | MIT repo; per-source OGL/ORC tag | Through mid-2025; several remaster classes likely missing | Tagged text only | No | Sporadic | Both editions kept as separate records, no pair link | Cross-check for legacy |
| Pathbuilder data | None; do not ship | Full (it is the live product) | Columns `req_feats`, `req_specials` (partly structured) | No (engine is in code) | Monthly | It is the reference | Naming authority only |
| Archives of Nethys | CUP for AoN only; text is ORC/OGL; compilation unclear | Full | Prose | No | Monthly-ish | `legacy_id`/`remaster_id` pairs | Aliases and oracle |

## Recommendation

- **MVP carrier: Foundry pf2e packs**, bundled or snapshotted at a pinned SHA, extending the existing ingest rather than starting another one. Add ancestries, ancestry-features, classes, and carry `prerequisites` and `rules` through unchanged; keep the per-entry `license`/`remaster`/`title` tag on every record and show the notice that matches the entry whose text is displayed. This keeps one licence story (ORC/OGL on the text, per-entry tag as basis, counsel caveat open), one alias mechanism and one update procedure.
- **Names**: key editor choices on the Pathbuilder name (the export is the round trip target), resolve through the existing exact, alias, label-table order, and show the entry's own edition.
- **Do not bundle** Pathbuilder data, AoN, or Wanderer's Guide content. Use WG's operations guide and dump as a reference model for how to encode boosts, grants and choices, and Pf2eTools only where Foundry lacks a record (legacy eidolons, as now).
- **Engine layer is ours**: expect to author a small, committed tables file (boost schedule, proficiency rank schedule, spell slots, HP and AC formulas, feat-slot fallback) from the printed rules and cross-check it against Pathbuilder export totals as the viewer already does ("Pathbuilder total wins" goldens). Rewritten rules text would be Adapted Licensed Material under ORC II.b; keeping the tables as numbers and names only and linking to entries by id reduces how much text that applies to (judgement, not counsel).
- **Hand-parse prerequisites** (feats with `skill rank`, `ability score`, `class`, `feat` clauses) into structured form at ingest, with unparsed prose kept as display text and shown as an unchecked warning rather than guessed.

## What is missing from all sources

- Structured prerequisites (all sources: prose or names only). A parser plus a fall-through to "cannot verify" is needed.
- Ability boost levels (5/10/15/20), Gradual Ability Boosts and Free Archetype variants, proficiency-without-level, spell slot tables, HP and AC formulas, skill/feat slot fallbacks where a class has none: absent from packs or only as WG operations or engine code. Foundry's TypeScript source holds some; not verified here.
- Rune effects as data: Foundry rune items have empty `rules` (effects applied in system code); WG items carry operations on only 993 of 7,174 items.
- Cross-edition mapping of every Pathbuilder label (a small hand table exists, `scripts/critcrafter-pathbuilder-aliases.json`; labels such as `Detective Dedication` are not drift).
- Skill, language and other small enumerations that live only in system code (Foundry) or WG tables.
- Player-facing homebrew and third-party material: out of scope, no clean licence.
- Per-book Reserved Material lists (from branch `research/aon-text-embedding`: not retrieved) and counsel review of the ORC share-alike boundary for any derived tables.

## Open uncertainties

- Whether Wanderer's Guide's maintainers license the content dump or API data to third parties (no statement found; ask or read the site terms in a browser).
- Whether Pf2eTools has remaster class data elsewhere in the repo (listing only; not parsed).
- Where Foundry keeps spell slot, boost and skill tables in `src/` (not in the sparse clone, not fetched).
- Whether a browser `fetch` of Pathbuilder's CDN works; whether the CDN keeps old data files.
- Counts for Foundry come from a local clone at `a70593f` (2026-11-22); upstream has had at least one release since (`pf2e-8.7.2`, 2026-11-28).
- AoN category for runes; AoN's stance on bulk reuse (nothing found in any primary source).

## Sources

- ORC: https://paizo.com/orclicense; Paizo licences: https://paizo.com/licenses; Community Use Policy: https://paizo.com/licenses/communityuse (all fetched 2026-12-10).
- OGL 1.0a text and AoN licence: https://2e.aonprd.com/Licenses.aspx; AoN and Paizo statement: https://www.archivesofnethys.com/movingforward.html; AoN index: https://elasticsearch.aonprd.com/aon/_search.
- Foundry: `https://github.com/foundryvtt/pf2e` (README, `static/licenses/`, GitHub API for licence, releases and push date); local clone `/Users/enmaku/code/foundry-pf2e` at `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (read-only, packs parsed).
- Wanderer's Guide: `https://github.com/wanderers-guide/wanderers-guide` (`LICENSE.txt`, `README.md`, `data/data.sql`, `docs/guides/content-data.mdx`, `docs/guides/operations.mdx`, `docs/api-reference/`).
- Pf2eTools: `https://github.com/Pf2eToolsOrg/Pf2eTools` (`LICENSE.md`, `README.md`, `data/sources.json`, `data/class/`, `data/feats/feats-pc1.json`, `data/spells/`).
- Earlier branches: `research/pathbuilder-rules-data` (`docs/research/pathbuilder-rules-data.md`), `research/pf2e-remaster-name-drift` and `research/aon-text-embedding` (`pathbuilder-records/docs/14-remaster-name-drift.md`, `13-aon-text-embedding.md`).
- Repo: `docs/critcrafter/SPEC.md`, `docs/critcrafter/runbook.md`, `docs/critcrafter/LICENCE.md`, `scripts/critcrafter-ingest-lib.mjs`, `functions/critcrafter/data/pets/`.
