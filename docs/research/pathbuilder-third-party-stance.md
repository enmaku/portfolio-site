# Pathbuilder 2e: author's stance on third-party tools, and who relies on json.php

Ticket: enmaku/portfolio-site#625 (map #621). Researched 2026-12-09. Read-only public sources only; no request was made to pathbuilder2e.com. `pathbuilder2e.com`, Patreon, Paizo and Fantasy Grounds pages returned HTTP 403 to the fetch tool, so the author's own words could not be read first-hand (see Open uncertainties).

## Summary

1. **Official stance / terms / API / rate limits:** no published API, terms, rate limit or third-party policy was found. The earlier in-repo probe (#477) found `terms.html` is 404. Nothing the author published on the question could be read. Unverified: Discord, FAQ, in-app help.
2. **Known tools reading these endpoints:** many, and all rely on `json.php?id=` specifically: Foundry Pathmuncher, Wanderer's Guide (browser-side fetch), rpg-sage (Discord bot), Charkeeper, Pioneer VTT, pf2e-mcp, and others found by GitHub code search. No tool found uses `fetch_emailed.php`.
3. **Has it broken or changed before:** yes. (a) Sept 2026: the export upload (`post_json.php`) answered `{"success":false,"error":"Invalid ID."}`; Pathmuncher's maintainer relayed that a Patreon post said the server was under attack and the function was disabled. (b) Older Patreon post titles/snippets mention Cloudflare "under attack mode" stopping JSON sharing, and a DDoS (unread, search paraphrase). (c) **2026-12-09**: Pathmuncher shipped v2.1.0 "support upcoming changes to pathbuilder ids": `json.php?id=` will take a 6-character alphanumeric code (example `FSC5MA`); numeric ids "still work". (d) A 2025 Reddit comment says the JSON structure changes whenever the author pleases (secondary, search summary only). No CORS-change report was found.
4. **Official route:** none found and none visibly requested. Pathmuncher's maintainer told a user to "raise this with the Pathbuilder dev". A Demiplane forum thread asked Demiplane (not the author) to import Pathbuilder-format JSON.
5. **Export id instability handling:** tools mostly do not handle it; the user re-exports and pastes the id each time. pf2e-mcp documented that the id is per account, that a fetch silently returns whichever character was exported last, and that the payload has no timestamp, so staleness cannot be detected. Pathmuncher also offers pasted JSON or file upload. No tool uses the share-copy id.

## Risk assessment

**Medium.**
- Not low: the endpoint is undocumented and unsupported, was disabled at least once in 2026 under attack, Cloudflare blocks scripted clients (a server-side proxy is a non-starter), the id format is changing right now, and no contract covers the response shape. robots.txt (per #477, not re-read by me) disallows AI-training crawlers and sets `ai-train=no`; that concerns crawlers, not a user's browser fetching their own character.
- Not high: many independent tools, including a browser-direct one (Wanderer's Guide), have used `json.php` for years; CritCrafter's pattern (user-initiated, one fetch, the user's own character) matches theirs; CORS is `*` (per #477); no complaint, takedown or ban was found.
- Practical risks: id validation that assumes digits will reject new 6-character codes; refetching on every page load could trip a throttle (rpg-sage's code comments claim 10 requests/min/IP, unattributed); the author can switch the feature off without notice.

**Asking the author for an official endpoint: worthwhile, low cost, low expectation.** He is a solo developer with a Patreon and Discord and is evidently under abuse pressure. A short request (stable per-character id or a documented read-only endpoint, confirmation that third-party read use is tolerated, advance notice of the id change) costs little and could address the one-id-per-device problem. Do not make the plan depend on it. Unverified: whether he accepts such requests.

## Evidence

### Author / site (first-hand reading failed)
- Patreon posts by `redrazors` surfaced by search (403 on fetch): "429 Error on Website: Looks like I got DDOS attacked...." https://www.patreon.com/redrazors/posts/429-error-on-i-150564516 ; "Update" https://www.patreon.com/posts/update-103794059 . A search summary says one post enabled Cloudflare "under attack mode", which also stopped backend features like JSON sharing, and another said someone was targeting a weakness in backend scripts and JSON export might stay off for a day. Paraphrase only; unverified in detail.
- pathbuilder2e.com home page: 403, so terms/privacy/help links were not read. https://pathbuilder2e.com/
- In-repo #477 resolution (earlier probe by the repo owner): no published API, rate limit or terms; `terms.html` 404; browser cross-origin GET to `json.php` works (ACAO `*`); curl gets a Cloudflare 403 challenge; robots.txt `Content-Signal: search=yes, ai-train=no`, AI-training crawlers disallowed; ids sequential. https://github.com/enmaku/portfolio-site/issues/477
- The map's starting findings on `fetch_emailed.php` (CORS `*`, no token) are first-party observations, not re-checked here. https://github.com/enmaku/portfolio-site/issues/621

### Tools reading json.php
- Pathmuncher (Foundry PF2e/SF2e) fetches `https://pathbuilder2e.com/json.php?id=<id>` with `fetchJsonWithTimeout`: https://github.com/MrPrimate/pathmuncher/blob/0a049efcd20c4eb875d3ef57e27d24cc21a795bb/src/app/Pathmuncher.js . README: user pastes the "Export JSON" id, JSON, or a file: https://github.com/MrPrimate/pathmuncher
- Wanderer's Guide, plain browser `fetch('https://pathbuilder2e.com/json.php?id=...')`, reads `json.success` and `json.build`: https://github.com/wanderers-guide/wanderers-guide/blob/f0b01b23c39bd4fea23409e974a413a23e56cd17/frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts
- rpg-sage (Discord bot): serial queue with a 6 s gap and the comment "Pathbuilder limits requests to 10 / minute per IP" (source not given): https://github.com/rpg-sage-creative/rpg-sage/blob/8aeb2c6f82a68f073706bdc71a9b783edfa982ee/src/gameSystems/p20/import/fetchCore.ts
- Charkeeper (Rails), server-side `Net::HTTP.get`: https://github.com/kortirso/charkeeper/blob/bd307c366c6188b9fb78e008220f5eecabfcbbac/app/services/import_context/pathfinder2/pb_id_service.rb
- Pioneer (VTT), server-side, host-pinned, numeric-id regex, "No rate limit or cache on the fetch endpoint": https://github.com/DavidDudson/pioneer/blob/d09278aa044cf593d3cfcf6f05578fb49500e96e/libs/interop/pathbuilder/src/export-url.ts and https://github.com/DavidDudson/pioneer/pull/1555
- Other repos whose code matches "pathbuilder2e.com/json.php" (matches only, not read): TheCraiggers/Pathfinder-Discord-Bot, significantotter/kobold, reonZ/pf2e-toolbelt, tuhs1985/pf2e-pathbuilder-tableplop, Artica2012/VirtualGM, nanashi-03/dice-goblin, rjenks/pf2e-mcp, edf825/pfcards (GitHub code search, 2026-12-09).
- Fantasy Grounds forum (search snippet; page 403): "if the mobile app provides the JSON ID, then you can go to https://pathbuilder2e.com/json.php?id=<THE ID> to get it on your computer." https://www.fantasygrounds.com/forums/archive/index.php/t-77652.html
- Older Foundry importer (2020), upload-and-get-id flow: https://reddit.birdcat.cafe/r/FoundryVTT/comments/j1yrf9/pf2_pathbuilder2e_json_export_with_import_to ; https://github.com/kobseryqum/foundry-pathbuilder2e-import (listed as not working on foundryvtt.com).
- Reddit 2025 thread, structure-changes remark (search summary only, not read): https://redlib.ssps.io/r/FoundryVTT/comments/1lkuabt/pf2e_question_to_import_a_character_from

### Breakage / changes
- Pathmuncher issue 59 (2026-09-07, open): export POST to `https://pathbuilder2e.com/app/post_json.php` returns `{"success":false,"error":"Invalid ID."}`; maintainer: "a recent post on his Patreon suggested his server is under attack and he has had to disable this function". https://github.com/MrPrimate/pathmuncher/issues/59
- Pathmuncher commit "Pathbuilder id changes" (2026-12-09) and CHANGELOG 2.1.0 "support upcoming changes to pathbuilder ids"; README: "a 6 character code such as `FSC5MA`; older numeric IDs still work"; same endpoint, id now URL-encoded, input no longer numeric-only. https://github.com/MrPrimate/pathmuncher/commit/698eaf021aa3973207f29b030e3490a1e596ef02 ; https://github.com/MrPrimate/pathmuncher/blob/main/CHANGELOG.md
- Pathmuncher 1.6.2: ids had reached seven digits and the UI showed only six. Same CHANGELOG.
- Pathmuncher issue 2 (2023): users confused the Pathbuilder character id with the JSON export id. https://github.com/MrPrimate/pathmuncher/issues/2

### Export id instability
- pf2e-mcp issue 118 (2026-10-04): the id is per account, not per character; fetching returns whichever character was exported last, with `success: true`; the player confirmed it is stable per user. https://github.com/rjenks/pf2e-mcp/issues/118
- pf2e-mcp issue 80 (2026-09-09): the payload is a snapshot at export time; re-export refreshed the same id; "Nothing in the payload carries an export timestamp". https://github.com/rjenks/pf2e-mcp/issues/80
- Mitigations seen: show name/class/level so a mismatch is visible (proposed in #118); paste-JSON fallback (Pathmuncher). Not seen: any tool handling multiple characters per account, or using `fetch_emailed.php`.

### Official route
- No API request found. Demiplane thread (2024) asks Demiplane to import Pathbuilder-format JSON; no author statement: https://forums.demiplane.com/t/pathbuilder-json-import-for-3rd-party-conetent/3293
- Pathmuncher maintainer: "You need to raise this with the Pathbuilder dev" (issue 59 above).

## Open uncertainties
- What the author has actually written (Patreon, Discord, FAQ, in-app help, terms): inaccessible to the fetch tool. A human should read the Patreon posts above and the in-app Help.
- Shape of the "upcoming" id change: only Pathmuncher's README and commit mention it. Is it a new random code replacing the sequential counter, and does it change the per-device overwrite behaviour? Our 2026-12-03 probe saw numeric `264031`. CritCrafter should accept both forms and treat ids as opaque strings.
- Whether the 10 requests/min/IP limit is real (one unattributed code comment) and whether it applies to `fetch_emailed.php`.
- No tool found uses `fetch_emailed.php`, so it has no third-party precedent and could change unnoticed.
- Safari/Firefox, deleted/private builds, whether CORS stays `*`.
- Tools listed as "matches only" were not read, so their handling of ids and errors is unknown.
