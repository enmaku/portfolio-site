# Pathbuilder rules data: can a share copy feed CritCrafter?

Research for wayfinder ticket #624 (map #621). Date: 2026-12-09. Read-only: two GETs on the public CDN (`data_remastered80.txt`, `Pathbuilder2eWebRemastered112.0.js`) plus one HEAD on `data137.txt`, files kept in a temp dir and not committed. No `pathbuilder2e.com` calls were made.

## Summary

1. **What the data file is.** `data_remastered80.txt` is 3,929,004 bytes: `LZString.compressToBase64(JSON.stringify({table: csvText, ...}))`. It decodes to 11,207,444 chars, 412 keys (246 non-empty, i.e. 245 tables plus `sqlite_schema`; the rest are empty `sqlite_autoindex_*` stubs). It is a SQLite dump of **content**: feats (~113 tables), class specials (~71), spells (14), items (13), ancestries, backgrounds, classes, pets (6), plus `traits`, `conditions`, `languages`, `copyright`. Tables are keyed by table name; rows by feat `id` (`GENERAL_Toughness`) or `name`. Versioning is by file name: the bundle hardcodes `data137` (legacy), `data_remastered80` (Remaster) and `data_starbuilder27`, so the data version is a constant inside the app bundle, not a manifest. The CDN sends `access-control-allow-origin: *`, `cache-control: public, max-age=2592000`, `last-modified` 2026-11-04.
2. **Is it enough to reproduce the export's computed fields?** No. The data holds content and prerequisites, not the engine. Class proficiencies and HP are **prose** in `classes_new` (`"Trained in Fortitude<br>Expert in Will"`, `"8 plus your Constitution modifier"`). There is no table for ability-boost levels, skill-increase levels, feat slots per level, proficiency-rank progression (for example Weapon Expertise at 5), spell slots per day, or the HP and AC formulas. Those, the typed-bonus modifier pipeline, and the per-feat hooks live only in the 4.2 MB Kotlin/JS bundle (514 named classes: 59 `Class*`, 122 `Ancestry*`, 32 `Caster*`; feat behaviour keyed by string id). Only a few mechanical columns are data-driven: `prof_trained/expert/master/legendary/magic` on feat rows, armour `acBonus`/`dexCap`, ancestry `hp`/`speed`/`size`, eidolon and animal base stats.
3. **Terms.** No licence or terms of use are attached to the data file or CDN response. The only licence text inside it is the `copyright` table: 60 rows of book credit lines (Paizo books, tagged by `type` 1 and 5, which we infer to be OGL and ORC; not confirmed). Earlier repo research (`pathbuilder-records/docs/11-legal-and-licensing.md`, §8) found no ToS or EULA on the product (snapshot, not re-verified today). The compilation, prose edits and any Pathbuilder-authored text are presumably Pathbuilder's work with no grant to third parties; the underlying rules text is Paizo's OGL/ORC content. Our own ADR 0032 already decided not to read Pathbuilder's data files for lack of a licence. Do not ship it; ask the owner of Pathbuilder if we ever want to.
4. **Size.** Faithful reimplementation of the engine (content compile, level-by-level slot resolution, modifier pipeline, 29 classes, 40+ ancestries, feat hooks, casters, variant rules): roughly **15,000 to 30,000 lines** of JS plus a rules-content artifact, with permanent upkeep as Pathbuilder ships releases (this is the whole "clone" the repo's blueprint calls a multi-milestone project; its MVP is "30% of the original's surface"). Hybrid (export for the character, `hashMapPetData` as a pet overlay): roughly **300 to 800 lines** (id plumbing, parse and normalise `hashMapPetData`, feed the existing pet derivation, tests and fixtures) on top of the existing `functions/critcrafter/` code (about 3.7k lines non-test, of which about 2.4k in `derived/` and `pets/`). These are judgement estimates, not measured.

Recommendation implied by the evidence: do not use the share copy as the main feed. At most use the hybrid, and only for pets.

## Evidence

### 1. Structure, size, versioning, keying

- Download: `GET https://pathbuilder2e-data.b-cdn.net/data_remastered80.txt` returns HTTP 200, `content-type: text/plain`, `content-length: 3929004`, `access-control-allow-origin: *`, `cache-control: public, max-age=2592000`, `last-modified: Wed, 04 Nov 2026 08:07:30 GMT`, BunnyCDN. Starting findings on the map said the file is "not readable cross-origin from the page"; the response headers say it is (ACAO `*`), but I fetched with curl, so a real browser fetch was not tested.
- Bundle: `Pathbuilder2eWebRemastered112.0.js`, 4,201,003 bytes, one minified line, `access-control` not checked, same `last-modified` window (2026-11-04).
- Decoding (own 40-line LZ-string port, matches `pathbuilder-records/docs/02-data-files.md` §2): 11,207,444 chars; 412 keys, 246 non-empty. Matches the repo note's 245 tables.
- Biggest tables (chars): `items_all` 2.44M (3,002 rows), `spells` 2.04M (1,379 rows), `feats_archetype` 1.19M, `backgrounds` 240K, `items_weapons_magic` 224K, `feats_general` 164K, `specials_universal` 145K. About 10.5M chars of the total is table text.
- Versions: the bundle contains `this.qhr_1=80`, `this.rhr_1=137`, `this.phr_1=27`, `this.shr_1="data137"`, `this.thr_1="data_remastered80"`, `this.uhr_1="data_starbuilder27"`. The file name is the version; a new data release means a new file name, found only by reading the new bundle (whose own name is read from `/version.json`, which is Cloudflare-blocked to non-browsers). Whether old data files stay on the CDN is unverified (`data137.txt` still returns 200).
- Keys: per-table rows. Feat rows: `id`, `name`, `level`, `traits`, `actions`, `prof_*`, `req_feats`, `req_specials`, `text_descrip`, `src`, `url` (18 or 20 columns, per `sqlite_schema`). Class rows: `name,traits,description,keyAbility,hp,perception,saves,skills,attacks,defenses,classDC,spells,src,url`.

### 2. Data versus engine

What the data does carry as structured values:

- Pet base data CritCrafter does not otherwise have a licence for: `pets_animals` (stats, attacks, advanced-form text), `pets_eidolons` (`array1`/`array2` ability arrays, AC and dex cap, speed, senses), `pets_followers` (per-level stat lists), `pets_familiar_abilities`, `pets_familiar_specific`.
- Armour numbers (`acBonus`, `dexCap`, `strength`, `checkPenalty`), weapon dice and groups, ancestry `hp`/`speed`/`size`, feat `prof_*` grants and prerequisites.

What it does not carry (checked in decoded tables, and by reading the repo's earlier engine analysis, `pathbuilder-records/docs/07-rules-engine.md`):

- Class proficiencies and HP are HTML prose (`classes_new.saves` = `"Trained in Fortitude<br>Trained in Reflex<br>Expert in Will"`; `hp` = `"8 plus your Constitution modifier"`), not numbers. Rank increases by level (Weapon Expertise, Armor Mastery, Juggernaut, and so on) are not columns anywhere I could find; `specials_class_*` rows are name, level, prose.
- No boost schedule, skill-increase schedule, feat-slot schedule or spell-slot table. The bundle has literal level arrays for these (the arrays `[2,4,6,8,10,12,14,16,18,20]`, `[5,10,15,20]`, `[3,5,7,9,11,13,15,17,19]` occur 26, 4 and 4 times), consistent with the repo blueprint's "caster slot tables are literal data; copy them".
- The modifier pipeline (typed bonuses, highest wins), proficiency-without-level, Gradual Ability Boosts, Free Archetype, ABP, partial boosts and the `bonushp` quirks are code (`07-rules-engine.md` §§2-5, 9).
- Feat and special effects on numbers are "hard-coded hooks keyed on feat id ... the single biggest maintenance cost in the codebase" (`07-rules-engine.md` §6). The bundle contains 169 distinct `GENERAL_*` ids alone and thousands of quoted `PREFIX_Name` ids overall (4,403 by a crude regex; many are not hooks).
- A share copy's raw selections (`hashMapFeatSelections`, `hashMapAbilityBoosts`, `hashMapSkillIncreases`, `hashMapSpecialSelections`, `hashMapProficiencyBonus`, `hashMapStartingProficiencies` ... 44 `hashMap*` field names in the bundle) are therefore inputs to that engine; the export is its output (`attributes`, `proficiencies`, `acTotal`, `abilities`, plus feats as tuples, as in `many-pets-oracle.json`, whose top-level keys include `abilities, attributes, proficiencies, mods, acTotal, pets, familiars`).
- CritCrafter's own contract already relies on this: `SPEC.md` ("Pathbuilder total wins", viewer does no derived-stat math; "No export carries any pet number, so every pet number is computed by the function"), and ADR 0032 (pet numbers come from committed ORC/OGL tables; "reading Pathbuilder's own data files (no licence)" was considered and rejected).

### 3. Terms of use

- Response headers and file content contain no licence, ToS or usage grant. `copyright` has 60 rows of Paizo book credits; `type` values are `1` (38 rows), `5` (21 rows) and one `GNG Remastered`. The string "Open Game" and "ORC License" do not appear anywhere in the decoded data, so the OGL/ORC mapping of `type` is an inference. Pathbuilder's own Licenses dialog shows the ORC notice and OGL 1.0a text (`11-legal-and-licensing.md` §9).
- `11-legal-and-licensing.md` §8 records: no ToS, EULA, clickwrap or anti-reverse-engineering clause found in the product (landing page has no ToS link, `terms.html` is 404). Snapshot only; not re-verified here because I may not call `pathbuilder2e.com`. `SPEC.md` (last section) adds that `robots.txt` carries `Content-Signal: ai-train=no` with AI-training crawlers disallowed, which argues for browser-only fetching and no crawling.
- Legal analysis in the repo is about copying code, format and ideas; it says to extract rules text from Archives of Nethys or other licensed sources, "not from Pathbuilder's data files" (§9 practical note, and `docs/critcrafter/LICENCE.md` / `pets-licence-review.md` for the per-row tags CritCrafter already tracks).
- Practical reading: the rules text inside is Paizo OGL/ORC content (usable with the licence notices CritCrafter already ships), but the assembled database, Pathbuilder's edits, and the CDN files are Pathbuilder's, and silence is not permission. A page fetching the file from a user's browser at runtime is a different act from committing or redistributing it. Not legal advice; counsel has not reviewed.

### 4. Size comparison

- Existing: `functions/critcrafter/` non-test, non-data JS is about 3,707 lines, of which `derived/` and `pets/` are about 2,422.
- Faithful reimplementation: the repo's own plan lists six milestones (data, core character with the biggest piece being feat selection with prerequisites, sheet, spells, output, extras) and says the minimum viable clone is about 30% of the original's surface. The reference is a 4.2 MB minified Kotlin/JS bundle, 514 classes, 245 tables, monthly releases (data 80, app 112). Our function would additionally need rule fidelity against Pathbuilder's totals for every class and ancestry to keep today's "Pathbuilder total wins" goldens meaningful. Estimate 15k to 30k lines plus tables, plus per-release upkeep.
- Hybrid: needs `hashMapPetData` parsing for animals, familiars, eidolons (boosts at level 5+), follower unknowns, merge with the export's `pets[]`/`familiars[]`, user-facing second id, error states, and goldens. Estimate 300 to 800 lines. It also improves pet data (separate `nickname` and `petName`, `specificGainedLevel`, eidolon boosts) per the map's starting findings.

## Open uncertainties

- Whether a **browser** `fetch` of the CDN data file works cross-origin from our page (headers say ACAO `*`; curl only here).
- Whether old data files (`data_remastered79` and earlier) remain on the CDN, and how often the data version changes (only one `last-modified` observed: 2026-11-04).
- Whether Pathbuilder has any ToS elsewhere (account pages, Google Play, Patreon) not seen in the earlier snapshot; legal status of reading the CDN file from a third-party page was not assessed by counsel.
- Meaning of `copyright.type` 1 versus 5 (assumed OGL versus ORC).
- Whether any rank-progression or slot tables exist in the data under names I did not match (I checked headers for boost, level, progress, slot, and the class tables; none found), and exact count of feat hooks in the bundle (only string counts).
- Whether `hashMapPetData` carries `mature`/`incredible` flags, followers, and constructs (map left these unverified); this note did not inspect a share-copy payload.
- LOC estimates are judgement, not measured.

## Sources

- `https://pathbuilder2e-data.b-cdn.net/data_remastered80.txt` (fetched, decoded, 2026-12-09), `.../data137.txt` (HEAD), `.../Pathbuilder2eWebRemastered112.0.js` (fetched, grepped).
- `pathbuilder-records/docs/02-data-files.md`, `07-rules-engine.md`, `08-export-and-integrations.md`, `09-clone-blueprint.md`, `11-legal-and-licensing.md`.
- `docs/critcrafter/SPEC.md`, `LICENCE.md`, `pets-licence-review.md`, `docs/adr/0032-critcrafter-pet-base-tables-committed-json.md`, `docs/critcrafter/fixtures/pathbuilder-exports/many-pets-oracle.json`.
- Map #621 "Starting findings" comment.
