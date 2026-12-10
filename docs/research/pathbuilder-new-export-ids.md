# Pathbuilder's new 6-character export ids (ticket #629, map #621)

Researched 2026-12-09 from public sources only (GitHub API, web search). Pathbuilder's own pages, Patreon and Paizo were not reachable, and no pathbuilder2e.com endpoint was called.

## Summary

1. **What the scheme is: unknown.** No public source describes it. The only evidence is one Pathmuncher commit and its README line: "a 6 character code such as `FSC5MA`; older numeric IDs still work". The commit message is "Pathbuilder id changes"; the changelog says "support upcoming changes to pathbuilder ids". Nothing says what a code identifies.
2. **Per character, per export or per account: unverified.** No source says. Do not assume it fixes the overwrite problem. A code is only a fix if one character keeps one code across edits and devices, and nothing confirms that.
3. **Payload: unverified.** Nothing says the `json.php` response changed. Pathmuncher's diff touches only the id input and URL building, which implies the same endpoint and a payload Pathmuncher can still parse. That is an inference, not a statement from anyone.
4. **Validation: nothing is known server-side.** Pathmuncher's change is client-side only: it dropped the numeric-only input attributes and now sends `encodeURIComponent(String(id).trim())`. It does no length, charset or case check and does not change case. The one example, `FSC5MA`, is uppercase letters (and could contain digits; only A-Z is shown). Case sensitivity is unknown.
5. **When it reaches the live app, and whether numeric ids are retired: unknown.** Pathmuncher says "upcoming" changes and "older numeric IDs still work" (present tense). No date for rollout or for retiring numeric ids was found. The map's own probe (#625) saw a numeric `prefJsonID` in the owner's live app on 2026-12-09, so it is not live there yet.
6. **Other tools:** only Pathmuncher has adapted. Every other tool read still treats the id as a number or passes it through untouched (table below). No issue, PR or commit in any of them mentions the new codes.
7. **What CritCrafter and SoT need:** accept a short alphanumeric code as an opaque string alongside digits, stop numeric normalisation for codes, URL-encode it, and stop assuming numeric ids elsewhere (details below). Safe to do now.

## Evidence

### Pathmuncher (the only primary source)

- Commit `698eaf02`, "Pathbuilder id changes", 2026-12-09T13:04:04Z; release v2.1.0 tagged 13:08:38Z the same day. https://github.com/MrPrimate/pathmuncher/commit/698eaf02 (diff read with `gh api repos/MrPrimate/pathmuncher/commits/698eaf02 -H "Accept: application/vnd.github.diff"`).
- The whole diff is three small hunks:
  - `README.md`: "Enter the 6 digit user ID number from the pathbuilder" becomes "Enter the export ID from Pathbuilder (a 6 character code such as `FSC5MA`; older numeric IDs still work)".
  - `src/app/Pathmuncher.js` (fetch): `json.php?id=${pathbuilderId}` becomes `json.php?id=${encodeURIComponent(String(pathbuilderId).trim())}`. Same host, same `json.php`, same `id` query parameter.
  - `templates/importer.hbs`: the input loses `inputmode="numeric" pattern="[0-9]*"`, gains `spellcheck="false"`; placeholder `123456` becomes `FSC5MA`.
- The importer reads the field with `String(data.pathbuilderId ?? "").trim()` (`src/app/PathmuncherImporter.js` lines 193 and 298): no case folding, no length or charset check anywhere. https://github.com/MrPrimate/pathmuncher/blob/main/src/app/PathmuncherImporter.js
- CHANGELOG 2.1.0: "support upcoming changes to pathbuilder ids." https://github.com/MrPrimate/pathmuncher/blob/main/CHANGELOG.md
- The `encodeURIComponent` call is defensive; it matters only for characters outside `A-Za-z0-9-_.~`. It is not evidence that codes contain such characters. The example is URL-safe.
- Observation (not a source claim): the old README said "6 digit" and today's numeric ids are also six digits (264031 in the map's findings), so codes have the same length as old ids. Whether that means anything is unknown.

### What the old id is (context for "does it fix it")

- The map (#621) records that the numeric export id is per account and per device slot (`localStorage.prefJsonID`), always returns the last export, and resets on a new device. pf2e-mcp issues 80 and 118 corroborate it (per #625).
- Pathmuncher issue #59 shows the upload request: `POST https://pathbuilder2e.com/app/post_json.php` with body `{"build":{...},"id":-1}` and the failure `{"success":false,"error":"Invalid ID."}`. So the client sends an id with the upload (here `-1`, apparently "no id yet"). It is the only public glimpse of how ids are minted, and says nothing about the new codes. https://github.com/MrPrimate/pathmuncher/issues/59

### Other tools (read 2026-12-09 via the GitHub API)

| Tool | Handling today | Adapted to codes? |
| --- | --- | --- |
| Pathmuncher | string, trimmed, URL-encoded | Yes, v2.1.0 |
| Wanderer's Guide | `importFromPathbuilder(pathbuilderJsonId: number)` then `fetch(...json.php?id=${id})`: https://github.com/wanderers-guide/wanderers-guide/blob/main/frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts | No (latest commits 2026-12-08, none about it) |
| rpg-sage | `sageCommand.args.getNumber("id")`, queue item `id: number`: https://github.com/rpg-sage-creative/rpg-sage/blob/develop/src/gameSystems/p20/import/fetchCore.ts | No (last commit 2026-08-03) |
| Charkeeper | interpolates `data['build_id']` into `json.php?id=` with no numeric check: https://github.com/kortirso/charkeeper/blob/main/app/services/import_context/pathfinder2/pb_id_service.rb | Not changed; this file would pass a string through. Upstream form and params not read |
| pf2e-toolbelt (Foundry) | `importFromUrl(code: number)`: https://github.com/reonZ/pf2e-toolbelt/blob/main/src/tools/character-importer/sheet/import.ts | No |
| Strength of Thousands | digits-only parser, `Number(id)`, numeric stored `pathbuilderId` | No (see below) |
| pf2e-mcp, Pioneer | not located or not re-read in this pass | Unverified |

GitHub issue and PR searches for the new scheme returned nothing outside this repo. Web searches found no announcement, only old guides describing a "6 number" id (e.g. https://www.fantasygrounds.com/forums/archive/index.php/t-77652.html). The author's Patreon was not readable.

### What our code needs

Current parser (`src/features/critcrafter/viewer/pathbuilderId.js`): `parsePathbuilderId` accepts a bare `^\d+$` (returns `String(Number(...))`, which also strips leading zeros) or a URL whose `?id=` is digits; anything else returns `null`. `pathbuilderJsonUrl(id)` interpolates the id unencoded.

Callers in this repo:
- `src/features/critcrafter/components/CritcrafterLanding.vue` line 14: landing input; null means bad id.
- `src/pages/projects/CritcrafterPage.vue` line 21: `parsePathbuilderId(route.query.id)`; null with a present `id` shows the bad-id state. Line 35 uses the id as the table-state store key; any string without a `sot:` prefix is fine.
- `src/features/critcrafter/viewer/loadSheet.js` line 43: `fetch(pathbuilderJsonUrl(id))`.
- `docs/critcrafter/SPEC.md`: documents the route as `?id=<digits>` and the landing rules as "digits, or any URL with `?id=N`"; both need rewording.

Needed in CritCrafter:
1. Parser: accept digits (keep current normalisation) and alphanumeric codes (pass through trimmed, no reinterpretation). Because the real charset and length are unknown, prefer a loose `^[A-Za-z0-9]+$` with a sane length cap over a strict 6-character regex; a too-strict pattern is exactly what breaks the current digits-only parser. Preserve case (do not upper-case) until it is known whether the server is case-sensitive. Keep reading `?id=` from URLs with the same pattern.
2. `pathbuilderJsonUrl`: `encodeURIComponent(id)`, matching Pathmuncher.
3. Anywhere an id is assumed numeric: check the Recent list and store key for `Number()` or numeric sorting, the SPEC text, the `?id=<digits>` comments, and any digit-only hint or placeholder on the landing input.
4. Tests in `pathbuilderId.test.js`: code accepted, case preserved, whitespace trimmed, digits still normalised, `?id=` URL with a code accepted, junk and symbols rejected.

Needed in Strength of Thousands (`enmaku/strength-of-thousands`, sibling parser, same rules):
- `src/domain/pathbuilder.js`: `parsePathbuilderId` returns `Number(id)` and throws on non-digits; `pathbuilderJsonUrl` is unencoded.
- `heroes/*.json` store `"pathbuilderId": 264031` (a number). `src/domain/heroesApi.js` line 42 rejects non-integer ids in `planHeroRefresh`; `isPathbuilderIdInRoster` compares with `===`, so a stored number never matches a code. `src/pages/HeroesPage.vue` line 94 renders it via `String(...)`. `scripts/campaign-dev-plugin.mjs` also references it (not read in detail).
- So the change is wider than the parser: allow number-or-string `pathbuilderId`, or move to strings with a migration of existing hero files, and decide how a refresh by code matches a hero imported under the old number (they will not match if codes are a different identity from old ids, which is unknown).
- The Heroes-page CritCrafter button uses `?hero=<slug>` (per SPEC), so the button link itself does not depend on the id.

## Open uncertainties

- What a code identifies (character, export or account) and whether it is stable across edits and devices. This decides whether the overwrite problem is fixed.
- Whether a code is a re-encoding of the existing numeric id (same width hints at it) or a new key space, and whether old ids map to codes.
- Charset, exact length, case sensitivity, and how the server answers malformed ids.
- Whether the `json.php` payload gained fields (timestamp, handle) or changed shape.
- Rollout date and the retirement date for numeric ids ("upcoming" is the only word given).
- How Wanderer's Guide, rpg-sage, pf2e-toolbelt, Pioneer and pf2e-mcp will adapt; none has yet.
- Charkeeper's upstream form validation was not read.
- The author's own announcement (Patreon, Pathbuilder site) could not be read.
- Cheapest way to settle most of this: once the owner's app shows a 6-character code, read `localStorage.prefJsonID` after exporting two different characters and after an edit, and compare.
