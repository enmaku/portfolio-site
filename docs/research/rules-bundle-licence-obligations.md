# Licence obligations of the static rules bundle and the editor's hand-authored tables

Research for wayfinder ticket #660 (map #639, the desktop editor; ADR 0033). Date: 2026-12-15.

**This is research, not legal advice. Counsel has not reviewed anything here.** Every claim is marked **(verified)** when I read the primary source in this session, **(measured)** when I computed it from the Foundry pack JSON, **(heuristic)** when it depends on a keyword rule I wrote, **(from branch X)** when taken from an earlier research branch, and **(unverified)** when I could not confirm it. No Pathbuilder or Archives of Nethys data was used.

## Sources read (primary)

- ORC licence full text and the official AxE (Answers and Explanations), https://paizo.com/orclicense, fetched 2026-12-15 (**verified**). Section references below are to the licence text unless "AxE".
- OGL 1.0a text and Paizo's Section 15 list, as shipped by Foundry in `static/licenses/OpenGameLicense.md` (raw GitHub, `v14-dev`, fetched 2026-12-15). I read sections 1 to 15; that this copy equals Wizards' original byte for byte is **unverified**.
- Foundry's ORC notice, `static/licenses/ORCLicense.md` (same fetch): ORC Notice, attribution list, Reserved Material statement, "no Expressly Designated Licensed Material" (**verified**).
- Paizo licences page, https://paizo.com/licenses, and Community Use Policy, https://paizo.com/licenses/communityuse (last updated 2024-08-22), fetched 2026-12-15 (**verified**). The Community Use FAQ and the Compatibility License text were not retrievable (client-rendered page or HTTP 403); their contents are **unverified**.
- Foundry `foundryvtt/pf2e` at the ingest's pinned commit `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` (local read-only clone `/Users/enmaku/code/foundry-pf2e`): `LICENSE` (Apache-2.0), `README.md` licence section, `CONTRIBUTING.md`, and the `system.publication` fields of the pack JSON (**verified / measured**). Upstream `static/licenses/` lists `ORCLicense.md`, `OpenGameLicense.md`, `ambientcg.txt`, `iconics-assets.txt`, `rexard-game-dev-assets-eula.txt`, `shoony-icon.txt`, `svg-icons.txt` (`gh api`, **verified**; the sparse clone has no `static/`).
- In this repo: `src/features/critcrafter/about/aboutContent.js`, `docs/critcrafter/LICENCE.md`, `scripts/critcrafter-ingest-lib.mjs`, `functions/critcrafter/data/pets/licence-review.json`, `docs/critcrafter/SPEC.md`, ADRs 0031 to 0033. Earlier branches: `research/editor-rules-data-sources` (#647), `research/foundry-rule-element-coverage` (#655).

## Answers

### 1. What the ORC requires (verified, ORC text)

- **Grant (II.a)**: worldwide, royalty-free, non-exclusive, non-sublicensable, irrevocable; terminable only for our breach (V.a: automatic, reinstated if cured within 60 days). All media and formats. "Use" (I.l) expressly includes making material available to the public for access at a time the user chooses, so a public static host is within the grant for Licensed Material.
- **Licensed Material (I.e)**: expressions "reasonably necessary to convey functional ideas and methods of operation", including statistics, traits, classes, proficiencies, abilities, spells, skills, actions, equipment, backgrounds, conditions, spell and ability effects, items, monster statistics. **Reserved Material (I.h)** is what is not essential to the mechanics: trademarks, trade dress, art, music, "clearly expressed and sufficiently delineated characters ... settings, locations, worlds, plots, or storylines, including proper nouns and the adjectives, names, and titles derived from proper nouns". Licensed Material "shall in no event include" Reserved Material unless the licensor expressly designates it (I.e.1). AxE: descriptive text not required for operation (its example is rich creature description) is outside the grant, text that affects play is inside, and a famous wizard's name or a spell's origin story is Reserved.
- **Required notice (III)**, "in a reasonable manner based on the medium, means, and context": (a) the ORC Notice; (b) an Attribution Notice naming "each Licensor or creator of the Licensed Material You Used", including upstream licensors, plus how we want to be credited for our own Adapted Licensed Material; (c) a Reserved Material Notice for *our own* Reserved Material, if any; (d) Expressly Designated Licensed Material, if any. The licence text itself need not be reproduced (AxE).
  - ORC Notice text: "This product is licensed under the ORC License located at the Library of Congress at TX 9-307-067 and available online at various locations. All warranties are disclaimed as set forth therein."
- **Share-alike (II.b)**: for **Adapted Licensed Material** (our derivative, to the extent it would itself be Licensed Material under I.e.2, never Reserved Material) every recipient gets an irrevocable offer under the ORC; we may not add terms or apply Effective Technological Measures that restrict recipients. AxE: using ORC material in a Work means licensing "the relevant portions of the entire Work" back out; for software, only the game mechanics go back, not code, and no source disclosure is required. Database rights (II.c): if we put Licensed Material in a database where we hold sui generis rights, the database (not its individual contents) is Adapted Licensed Material.
- **No endorsement (II.d.i)**. Trademarks are not granted. AxE: stating compatibility is possible under nominative fair use (a legal doctrine, not an ORC right); Paizo's licences page says compatibility *logos* need the separate Compatibility License.
- **ORC and OGL do not convert** (Paizo licences page, verified): content that exists only under the OGL cannot be released as ORC Licensed Material, and ORC material cannot be released as OGL Open Game Content. AxE: OGL content "may only be Used under and in terms of the OGL"; for one work under multiple licences the AxE calls "separate, clearly distinct works or reference documents for each license" the clearest option (that passage is about ORC plus Creative Commons; applying it to ORC plus OGL is my inference).

### 2. What the OGL 1.0a requires for legacy-tagged entries (verified, OGL text)

- Sec 2: the OGL notice must be affixed to any OGC we Use; no terms added or subtracted; "No other terms or conditions may be applied to any Open Game Content distributed using this License."
- Sec 6: update the COPYRIGHT NOTICE with "the exact text" of the notice of any OGC we copy. Sec 15 is that notice: "Open Game License v 1.0 Copyright 2000, Wizards of the Coast, Inc" plus each source's exact line.
- Sec 8: "clearly indicate which portions of the work that you are distributing are Open Game Content." Sec 10: "You MUST include a copy of this License with every copy of the Open Game Content You Distribute." Sec 7: no Product Identity use, and "You agree not to indicate compatibility or co-adaptability with any Trademark or Registered Trademark in conjunction with a work containing Open Game Content" without a separate agreement. Sec 11: no marketing with contributor names. Sec 13: terminates unless cured within 30 days of becoming aware.
- Product Identity (1(e)) turns on the owner's designation, but the definition also lists categories (names and descriptions of characters, spells, special abilities, places, equipment). Paizo's per-book Product Identity declarations are printed in each book and were **not retrieved** (unverified). Paizo's licences page (verified) says Product Identity includes "Paizo's trademarks and copyrighted non-rules content, like characters, locations, organizations, deities, events, as well as art and maps".

### 3. Can ORC-tagged and OGL-tagged entries share one bundle?

- **What the boundary holds (measured at `a70593f`)**: all 5,086 entries in the 14 relevant packs whose `publication.title` is Player Core, Player Core 2, GM Core or Monster Core are `license: ORC`, `remaster: true` (ancestries 16, ancestry-features 10, backgrounds 63, classes 16, class-features 341, feats 1,817, heritages 106, spells 663, equipment 1,266, actions 166, familiar-abilities 55, conditions 43, hazards 32, Monster Core actors 492). Zero OGL entries; zero entries with a missing or empty licence (all 18,479 tagged entries across those packs carry `license`, `remaster`, `title`). So **the boundary bundle can be ORC-only**. OGL arises only for (a) the pet base tables (14 OGL books, `docs/critcrafter/LICENCE.md`), (b) legacy closure entries (#655 notes 28 class features, 31 feats and 65 spells tagged Core Rulebook, OGL, that may be needed), (c) later non-core waves.
- **Recommendation (judgement)**: keep OGL-derived data in **separate files** from ORC data, each carrying its own tag and notice reference, so no file or record mixes licences. Neither licence says two licences may not appear in one application; the risk is a single derived record or table mixing ORC and OGL material, since ORC II.b and OGL Sec 2 each forbid extra terms and neither converts into the other. Whether one UI may show both, and what licence a hand-authored table drawing on both carries, is **unverified** and a counsel question.
- Each entry keeps its own tag (`license`, `remaster`, `title`) because OGL Sec 8/15 and ORC attribution are per source. The key is `license`, never `remaster` (#647).

### 4. Reserved Material and Product Identity: the content boundary

Measured on boundary entries at `a70593f`; keyword matching of descriptions and details against about 40 Golarion setting and deity names (**heuristic**, incomplete):

- **Deities**: none of the 483 `deities` entries is tagged with a boundary book (measured; also #655). Deity names are Reserved Material (ORC) or Product Identity (OGL) per Paizo's licences page, so a deity list is not covered by the grant.
- **Setting proper nouns inside boundary text**: about **196** of the 5,086 entries match at least one (Golarion 39, Pharasma 37, Darklands 35, Hell 25, Asmodeus 11, Elysium 11, Nirvana 11, Sarenrae 10, then Torag, Irori, Desna, Tian Xia, Abadar, Shelyn, Erastil, Iomedae, Avistan, Axis, Inner Sea, Absalom, Nethys, Calistria, Pathfinder Society, Lost Omens, others). By pack: Monster Core 132, equipment 23, class-features 19, spells 10, feats 5, backgrounds 3, ancestries 2, hazards 1, actions 1. Examples: the Human and Gnome ancestries mention Golarion; the spell Avatar lists many deities; cleric-related class features name deities.
- **Entry names carrying setting proper nouns** (11 found): Call of the Green Man, Wayfinder, Frozen Lava of Barrowsiege / Mhar Massif / Droskar's Crag and Eternal Eruption of the same three (6), Divine art piece created by Shelyn, Tankard owned by Cayden Cailean, Treerazer. Also the 6 `artifact`-trait items (Forgefather's Seal, Serithtial, Mirror of Sorshen, Shot of the First Vault, Philosopher's Extractor, Blackaxe) and the 2 `unique` Monster Core creatures (Grim Reaper, Treerazer). Whether each is Reserved is **unverified**.
- **Monster Core actors**: all 492 carry `details.publicNotes` (creative lore prose, e.g. an adamantine dragon's natural history), a `blurb` field and an `img` token path. Lore prose is the "creative description not required for operation" the AxE puts outside the grant. Pet statistics need only numbers and traits.
- **Flavour prose in descriptions generally**: all boundary `description` fields ship as HTML today; whether introductory flavour paragraphs are inside the grant is **unverified**, and it affects the existing viewer corpus equally.
- **Art**: every boundary entry has an `img` (2,136 under `systems/pf2e/icons`). Foundry's art carries per-asset licences (ambientcg, iconics-assets, Rexard EULA, shoony-icon, svg-icons) and Paizo art is Reserved Material. Do not ship `img`.
- **Journals have no licence tag**: the 7 documents in the `journals` pack (GM Screen, Ancestries, Classes, Hero Point Deck, Remaster Changes, Domains, Archetypes, 7 to 271 pages each) have no `publication` (measured; pages only have `name`, `text`, `src: null`). They are not usable as tagged text. The only Free Archetype prose in the packs is on a GM Screen page (#655), and GM Core variant rules must be authored by hand from the book.
- **Trademarks**: "Pathfinder" and its logo are not licensed by either licence. The notice already disclaims compatibility; keep it. OGL Sec 7 forbids indicating compatibility with a trademark alongside OGC without a separate agreement; whether "Pathbuilder-compatible JSON" (a third-party product, not Paizo's mark) matters is **unverified**.
- **Community Use Policy as possible cover for proper-noun references (unverified interplay)**: the Policy (verified) lets a free, non-commercial, unofficial project "descriptively reference trademarks, proper names (characters, deities, artifacts, places, etc.), locations, ..." from Paizo Material. It requires a verbatim notice ("... uses trademarks and/or copyrights owned by Paizo Inc., used under Paizo's Community Use Policy (paizo.com/licenses/communityuse). We are expressly prohibited from charging you to use or access this content. ... is not published, endorsed, or specifically approved by Paizo ..."), reproduction of Paizo credits, visible up-to-date contact information, free access without "hassle", and it is revocable at will, carries an indemnity, and is non-transferable. **Correction to #647**: the sentence "does not allow you to use Paizo's IP in products that also contain game mechanics" sits under the *Fan Content Policy* heading on the licences page, not under Community Use. The Community Use page itself says it applies to "software", and the licences page lists "online references and tools" and "character sheets". Whether Community Use can be combined with ORC for deity and place names in an editor that also ships mechanics is **unverified**; I would not rely on it for the bundle given the revocation, indemnity and "free from hassle" terms. Cleaner: strip proper nouns where possible and document the residual risk.

### 5. Citing Foundry as a table source

- **Code**: Apache-2.0 (repo `LICENSE`, verified). Apache 4(a) to 4(d) (give recipients the licence, keep notices, mark changes) applies only if we copy Foundry source code (for example TypeScript tables); copying game-mechanic numbers rests on the ORC/OGL basis instead. The README applies Apache to "All HTML, CSS and Javascript", not to the pack JSON. Where Foundry keeps spell-slot and boost tables in `src/` is **unverified** (sparse clone).
- **Content**: Foundry's README says Paizo information is "used with permission granted by the license agreement between Paizo. Inc and Foundry Gaming LLC", that the system is "published for free with the endorsement of Foundry Gaming LLC", and points others to the Community Use Policy (verified). That agreement is private and does not pass to us. **The current notice** (`aboutContent.js`, "Source and attribution") says text is "published with permission of Paizo Inc. and the Foundry VTT project": stronger than we can show and close to the implied endorsement ORC II.d.i forbids. Say instead that the data is taken from the open `foundryvtt/pf2e` repository at a pinned commit and our basis is the ORC/OGL on the underlying text.
- Citing Foundry (repo, commit SHA, pack, entry id) as the provenance of a table value needs nothing beyond honest attribution, no endorsement claim and the per-entry licence tag. A citation does not create a licence; the licence comes from the Paizo book.
- Foundry's ORC attribution list names Player Core, GM Core, Player Core 2, NPC Core, Rage of Elements, Howl of the Wild and others, but **not Pathfinder Monster Core** (no match in either licence file; verified), although its 492 Monster Core actors are tagged ORC. The Monster Core credit line must come from that book's own ORC notice (**unverified**, not retrieved).
- **Conflict to resolve**: Foundry's ORC attribution list includes *Pathfinder Rage of Elements*, but the committed pet rows titled Rage of Elements are `license: OGL` (module tag, agreeing with Pf2eTools' book licence in `licence-review.json`), and the repo notice lists the book in the OGL Section 15 list. One source is wrong or the book carries both. Check the book's own notices before shipping RoE-derived tables (**unverified**).

### 6. Hand-authored tables

- Numbers and names authored from printed rules (boost schedule, proficiency schedule, spell slots, HP and AC formulas, GM Core variant schedules) are mechanics. To the extent they reproduce ORC mechanics they are Adapted Licensed Material: they need the ORC Notice and attribution to the book each schedule comes from, and the II.b share-alike offer applies. Tables from OGL-era books need the OGL, Section 15 lines for those books, and separate files (see 3).
- **This repository is public with no licence file** (`gh repo view`: visibility PUBLIC, licenseInfo null). Committing tables with no stated licence does not make the ORC offer. State in the table files, and in `docs/critcrafter/`, that rules data and tables are offered under the ORC (OGL for legacy files). The ORC does not require offering our code (AxE); whether engine logic counts as "new game mechanics we developed" is **unverified**.
- Rewritten rules text is also Adapted Licensed Material; copying printed wording beyond what is functional is outside the grant (AxE). Keep table cells to numbers and ids, with `source` (book, page) and `license` per row. A row whose book and tag are unknown does not ship.
- Third-party module data (TikaelSol/PF2e-Animal-Companions) and Pf2eTools rows were reviewed per row in `licence-review.json`; their repository licences cover code or compilation, and the book tag is the basis, as the existing notice says.

### 7. Storing user characters in accounts

- The ORC grants *us* rights in Licensed Material; user-created characters (names, notes) are the users' content, so account storage does not change the licence. What does matter (analysis, **unverified**):
  1. If stored characters or share-key exports embed **copies of rules text**, those copies are Licensed Material "Used" and need the notice and tags; store ids and names only and resolve text from the bundle (consistent with #657's selections-by-id model).
  2. User notes may contain Reserved Material or others' IP; the ORC is silent. A short terms line making users responsible for their text is prudent (outside the ORC).
  3. If Community Use were ever relied on, the project must be free and ungated; mandatory sign-in would be doubtful, local-first with optional sync is closer. Not needed on the ORC route.
  4. ORC II.b forbids restrictions on recipients of Adapted Licensed Material: **keep the bundle and tables public and unauthenticated**; sync is the only account feature.
  5. Privacy and deletion duties for stored characters are outside this ticket.

### 8. Publishing the bundle on a public static host

- ORC (verified): "Use" includes making material available to the public on demand; the grant is worldwide and all-media. Permitted, provided the III notices accompany it, no endorsement is implied, Reserved Material is not carried, and no access restriction is added to Adapted Licensed Material (II.b). OGL (verified): "Distribute" includes "publicly display, transmit"; Sec 10 (copy of the licence with every copy), Sec 8 (identify OGC).
- The site publishes through GitHub Pages (README and CI, not re-read here). GitHub Pages terms were **not read** (unverified).
- Anyone can lift a public bundle, and the ORC lets us add no terms to the Licensed Material. Our own code and schema (not game mechanics) may carry our terms (AxE). Whether the bundle's compilation attracts database rights covered by II.c is **unverified**.

## Checklist for the spec

Files and data

1. Every bundle entry keeps `license`, `remaster`, `title` from `system.publication` (Monster Core actors from `system.details.publication`). The build fails on a missing or empty tag, or a title not on an allowed-books list.
2. Build **separate files per licence**: ORC categories in one set, any OGL rows (pet tables, legacy closure) in another. A build test asserts each file is single-licence and no record mixes licences.
3. Each file or manifest entry carries licence id, notice-text id, pinned ingest sha and date, schema version. Each hand-authored table row carries `source` (book, page) and `license`; the table file header points to the notice.
4. Ship licence assets beside the bundle: the ORC Notice, the ORC attribution list, the OGL 1.0a text and Section 15 (only if an OGL file is shipped), the Reserved Material statement, the no-endorsement and no-compatibility statement, and the counsel caveat while it stands.
5. Strip `img`, token art, `publicNotes`/`blurb`, journals and GM-only description text; keep numbers, traits, ids and functional rules text; strip or flag setting proper nouns (list below).
6. Add a licence statement to the repo (and the tables directory) that rules data and tables are offered under the ORC (OGL for legacy files), so the II.b offer is actually made.

UI

7. Reuse the "Rules text licence" dialog, reachable from the editor shell footer and the about screen, and show each entry's own licence tag and source book wherever its text appears (as the viewer does). Show the notice matching the entry's licence.
8. The ORC Attribution Notice names the licensors of **every book whose Licensed Material is used**: Player Core, Player Core 2, GM Core, Monster Core and any other book in the shipped tables. The current notice names only the Core Rulebook in its Section 15 line and no ORC book. Take exact lines from the books' own notices (Foundry's list lacks Monster Core). Add the credit line for our own contribution (III.b.ii).
9. Replace "published with permission of Paizo Inc. and the Foundry VTT project" with a provenance statement (Foundry repo, pinned commit); keep the no-endorsement and no-compatibility statements; use "Pathfinder" descriptively with the trademark line.
10. Keep the counsel caveat visible until a review is recorded in `docs/critcrafter/LICENCE.md`.

Process

11. Generate the ORC attribution list and the OGL Section 15 list from the distinct `title`s in the shipped files, with a test against the hand-kept notice text (as `aboutContent.test.js` does for pets), both from the same pinned run as the bundle.
12. Corpus and bundle come from the same pinned ingest; the notice shows the sha.
13. Bundle and tables stay public and unauthenticated; account sync stores ids and user text only, never copies of rules text.
14. Add a Reserved Material review step to the ingest: a committed deny and allow list, reviewed whenever the SHA changes; a test fails on a new entry whose name or text matches the proper-noun list and is not on the allow list.

## Exclusion and marking list

Exclude from the bundle

- `img` and token art on every entry.
- Journals (GM Screen, Domains, Archetypes, Ancestries, Classes, Hero Point Deck, Remaster Changes): no licence tag.
- Monster Core `details.publicNotes` and `details.blurb` (492 of 492 carry notes), and all non-pet Monster Core data unless the editor needs it.
- Deity and domain lists as data (deity names are Reserved or Product Identity; 0 deities in boundary books). If a deity field is needed, accept free text.
- `description.gm` text (1 boundary entry) and other non-player-facing notes.
- Pathbuilder and AoN data.

Mark `reservedReview` in the build until decided

- Names with setting proper nouns (11, heuristic): Call of the Green Man, Wayfinder, the six Frozen Lava / Eternal Eruption entries, Divine art piece created by Shelyn, Tankard owned by Cayden Cailean, Treerazer.
- The 6 `artifact` items and the 2 `unique` Monster Core creatures (Grim Reaper, Treerazer).
- About 196 entries whose descriptions name a deity or Golarion place (132 are Monster Core): per entry choose keep (functional), replace the proper noun, or drop the sentence. The AxE gives the test (needed to operate the rule?), not a list.
- Any `license: OGL` or `remaster: false` entry that enters via closure: OGL file set only, with Section 15 and Sec 8 identification.
- Pet rows from Rage of Elements (tag conflict) and rows with `verdict: single-source` in `licence-review.json`.
- Never "upgrade" an OGL tag to ORC; Paizo says conversion is not allowed.

## Unverified points

1. Whether non-functional flavour prose in boundary descriptions is inside the ORC grant (also affects the existing viewer).
2. Whether ancestry, creature, class and spell *names* count as Reserved proper nouns; I found no Paizo list, and Foundry ships them.
3. Paizo's per-book Product Identity designations and Monster Core's own ORC attribution and Reserved Material notices (not retrieved).
4. Whether one app may show ORC and OGL material together, and what licence a table drawing on both carries.
5. How far ORC II.b share-alike reaches (tables, compiled bundle, schema, engine logic) and whether our database rights are engaged.
6. Rage of Elements: ORC in Foundry's attribution list, OGL in the module and Pf2eTools.
7. Whether Community Use can cover deity and place names in a free editor that also contains ORC mechanics; the Community Use FAQ and Compatibility License were not read.
8. That Foundry's OGL copy equals Wizards' 1.0a text, and that Foundry's Section 15 list is complete for every OGL title we ship (only the 14 pet-table books were checked present).
9. GitHub Pages terms for hosting a rules bundle; whether mandatory sign-in for sync is "hassle".
10. Where Foundry's `src/` keeps spell-slot and boost tables, and whether copying numbers avoids Apache duties.
11. Whether "Pathbuilder-compatible" wording is a compatibility claim that matters under either licence.
12. All counts come from the clone at `a70593f` (2026-11-22); upstream has moved on, so rerun at ingest time.
