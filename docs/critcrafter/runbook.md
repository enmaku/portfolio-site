# CritCrafter function operations runbook

Operating the rules corpus and the `critcrafterSheet` function. Decisions are in [SPEC.md](SPEC.md) (Corpus, Function boundary, Ops and tests); this file is the procedure.

Firebase project: `enmaku-portfolio-site` (`.firebaserc`). Region `us-central1`. Firestore emulator port `8080`, Functions emulator port `5001` (`firebase.json`).

> **Status:** the ingest script (`scripts/critcrafter-ingest.mjs`, `npm run critcrafter:ingest`) and the `critcrafterSheet` function (`functions/critcrafter/`) are implemented and rehearsed against the emulators; this runbook matches their real flags and log fields. Where this runbook and the code disagree, fix whichever is wrong and keep them in step.

## What the ingest does

A manually run Node script, `scripts/critcrafter-ingest.mjs`, reads a local clone of `foundryvtt/pf2e` at a **pinned SHA** (`packs/pf2e/` only). One run builds the Desktop editor's static rules bundle (see "Rules bundle" below) and, with `--apply`, writes the `rulesEntries` collection and `rulesMeta/current` with the Admin SDK.

- Every run upserts every entry that is new or changed (unchanged docs are not rewritten), then deletes documents not seen in that run, so the corpus **mirrors the pinned SHA exactly**. Re-running the same SHA is safe (idempotent).
- Aliases are built at ingest from AoN `legacy_id`/`remaster_id` pairs (same category, distinct names; fetched server-side from `elasticsearch.aonprd.com`, politely, once per run) plus the committed Pathbuilder label table `scripts/critcrafter-hand-authored/pathbuilder-names.json` (`label -> {type, name}`, shared with the bundle's alias table; the script warns about labels with no matching entry). Aliases are stored as `nameKey`s (lowercase, accents and apostrophes dropped, other punctuation collapsed to a space), the same normalisation as the `nameKey` field.
- `rulesMeta/current` (`{sha, ingestedAt, counts}`) is written **last**. A half-finished run therefore leaves a visibly stale `rulesMeta`.
- It is not a deployed function, not in CI and not scheduled.

### Flags

| Flag | Meaning |
| --- | --- |
| *(none)* | **Dry run.** Builds the rules bundle and writes its files to `--bundle-out`. Offline: Firestore, AoN and `.env` are not touched. |
| `--compare` | Also prints the target banner, per-type counts, alias counts and the diff against the stored corpus (added, changed, deleted, with the first few ids). Reads Firestore, writes nothing to it. |
| `--apply` | Everything `--compare` does, then writes the corpus. A bundle error stops the run before Firestore is reached. |
| `--force` | With `--apply`, bypass the guard below. |
| `--packs <dir>` | Required. Path to the local `foundryvtt/pf2e` clone (`packs/pf2e/` and `static/lang/` inside it). |
| `--sha <sha>` | The full 40-character commit the clone must be at; the script refuses to run if `HEAD` differs. Defaults to `PINNED_FOUNDRY_SHA` in `scripts/critcrafter-ingest-lib.mjs`, the one pin for corpus and bundle. |
| `--bundle-out <dir>` | Where the bundle goes. Defaults to the gitignored `.tmp-critcrafter-bundle/`. |
| `--hand-authored <dir>` | The hand-authored layer. Defaults to `scripts/critcrafter-hand-authored/`. |

**Guard:** `--apply` refuses if more than 10% of existing documents would be deleted, or the total count drops by more than 10%, unless `--force`.

### Pointing at an environment

- **Emulator:** `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` (the Admin SDK honours it; nothing reaches production).
- **Production:** unset that variable. The script loads the repo-root `.env` (gitignored), reads `VITE_FIREBASE_PROJECT_ID` and uses Application Default Credentials from the `GOOGLE_APPLICATION_CREDENTIALS` service account key that `.env` already sets, the same route as `npm run bgg-update`. **From a git worktree** (agents work in them) the gitignored `.env` is not checked out: the script falls back to the main checkout's `.env`, so no `gcloud` login or copied key is needed; just run the same command. Never print, log or commit the key. **Credentials are never a blocker for this script: do not ask the owner to run `gcloud auth`; `.env` already has them.** If it fails with `Could not load the default credentials`, it prints the same hint as the BGG scripts. Check the banner (`TARGET: EMULATOR ...` or `TARGET: PRODUCTION project <id>`) before passing `--apply`.
- Wrap every command as `npm run critcrafter:ingest -- <flags>` (or `node scripts/critcrafter-ingest.mjs <flags>`).

## Rules bundle

The Desktop editor's static copy of the rules ([ADR 0033](../adr/0033-critcrafter-editor-ships-static-rules-bundle.md)), built from the same clone, commit and ids as the corpus. `npm run critcrafter:ingest -- --packs <clone>` writes `manifest.json` plus one file per licence and category, `orc/feat.<hash>.json`.

- **Unchanged input gives identical files.** The hash is of the content, and no file holds a date or commit. Changing one entry renames only its category's file.
- **`bundle` is `<version>-<hash>`.** The version rises by one when the content differs from the committed manifest (`public/critcrafter/rules/manifest.json`).
- **What is in** (`critcrafter-boundary-lib.mjs`): the four core books; every remastered class and ancestry with its features, class feats, focus spells, multiclass archetype, heritages and ancestry feats; and whatever those grant, offer in a closed choice list, or give in their text (spells and activities only), legacy tags included. Class archetypes and other archetypes from outside the core books are out, with the options that lead to them. Decisions about single entries are in `boundary.json`. Counts against the research: [rules-bundle-coverage.md](rules-bundle-coverage.md).
- **References are bundle ids.** Where Foundry has `Compendium.pf2e.feats-srd.Item.Toughness`, the entry's `system` has `feat:toughness` in the same field. One that resolves to nothing fails the build. One that leads out of the bundle on purpose (the effect compendiums, class archetypes) is removed with the option or rule element it belongs to, and the run says how many. Links in descriptions and `text` fields keep Foundry's form and may lead out of the bundle.
- **The alias table** is the `alias` category: rows `{ kind, from, to: [ids] }`. `kind: "id"` maps an old entry id to its new one: found by Foundry `_id` against the published bundle, carried from then on, or written by hand in `renamed-ids.json`. `kind: "name"` maps the `nameKey` of a Pathbuilder display name; with several ids the importer chooses. The run warns about ids that vanished without an alias.
- **Tags are carried as shipped.** ORC and OGL entries never share a file. A missing licence, remaster or title tag fails the build. Foundry ships two documents without a title in the bundle's packs: one is out (`KNOWN_UNTITLED`), the other gets its book from `boundary.json`. A new one fails the build until it has been read.
- **Licence notices.** The run writes `orc/NOTICE.txt` and `ogl/LICENSE.txt` beside the files, crediting every book in them. A shipped book without a row in `attributions.json` fails the build before anything is written. When the notices change, commit them in `public/critcrafter/rules/` with the bundle.
- **Setting names.** The run warns about entries that name Paizo's setting and have no recommendation in `setting-names.json`. Add one, then run `npm run critcrafter:setting-names` to rewrite [setting-names-review.md](setting-names-review.md).
- **Left out:** images, journals, deities, hazards, effects, and all Monster Core prose (creatures carry statistics and Strikes only).
- **Hand-authored corrections and tables** are merged in last: `scripts/critcrafter-hand-authored/README.md`.

### The committed bundle

The site serves `public/critcrafter/rules/`, which is committed because CI has no Foundry clone. After any change to the ingest scripts, the pin or the hand-authored layer, regenerate it and commit the result with the change:

```bash
npm run critcrafter:bundle -- --packs ~/code/foundry-pf2e-909e0d0
```

The clone must be at `PINNED_FOUNDRY_SHA`. Running it again without a change leaves the folder as it was.

**Conflicts: regenerate, never merge by hand.** Two branches that both regenerated leave files of both bundles side by side, sometimes without git reporting a conflict. When you merge a branch whose bundle differs, take the other side's folder whole, then regenerate:

```bash
git merge --no-commit <other-branch>                             # resolve the sources (scripts, hand-authored layer) first
git rm -rfq public/critcrafter/rules
git checkout <other-branch> -- public/critcrafter/rules
npm run critcrafter:bundle -- --packs ~/code/foundry-pf2e-909e0d0
git add -A public/critcrafter/rules && git commit
```

`editor/rules/publishedBundle.test.js` fails if a listed file is missing or altered, or if a file of another bundle was left behind. It can't tell that a source changed without a regeneration.

### How the editor loads it

`src/features/critcrafter/editor/rules/`: the manifest is always fetched, then the files it lists that aren't in IndexedDB (`critcrafter-rules`), all at once, each checked against its `sha256`. If a listed file is gone or wrong, the manifest is read again, and a new release starts the load over on the new manifest. So a bundle is always put together from one manifest. Any static host works; there is no service worker.

## When to run

On demand only. Triggers:

1. You want newer Foundry content.
2. Name-drift clusters show up in the `warnings[]` code counts (saved query 2 below), for example many `name_unmatched` for names that have a remaster rename.
3. **The first production ingest is the v1 launch gate** (ticket 9 cannot close without it).

Record the SHA you ran in the table at the bottom of this file.

## Procedure: ingest

1. **Clone and pin.**
   ```bash
   git clone --filter=blob:none --sparse https://github.com/foundryvtt/pf2e.git ~/code/foundry-pf2e   # first time only
   cd ~/code/foundry-pf2e && git sparse-checkout set packs/pf2e static/lang
   git fetch origin && git checkout <sha>
   ```
   Use a full 40-character SHA. Never track a branch.
2. **Emulator rehearsal.** In one terminal: `firebase emulators:start --only firestore`. In another:
   ```bash
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run critcrafter:ingest -- --packs ~/code/foundry-pf2e --sha <sha> --compare  # diff only
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run critcrafter:ingest -- --packs ~/code/foundry-pf2e --sha <sha> --apply    # write
   ```
   Check the per-type counts look sane (order of magnitude at SHA `a70593f`: 6486 feats, 6005 equipment, 2036 spells, 591 actions, 881 class features, 357 heritages, 547 backgrounds, plus 117 familiar abilities (`familiar-abilities` pack, type `familiarAbility`) once that pack is ingested; 16903 documents before it, 17020 after) and that the guard did not trip.
3. **Verify against fixtures on the emulator.** Run the function tests and the fixtures regenerate script with the emulator corpus (`FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run critcrafter:regen-fixtures`; it refuses to run without that variable). Use one project id for both steps, for example `VITE_FIREBASE_PROJECT_ID=demo-critcrafter` on the ingest and regenerate commands and `--project demo-critcrafter` on the emulators, because the emulator keeps data per project. Per-fixture warning counts must not rise compared with the previous SHA (the first ingest sets the baseline: write the counts into the table below).
4. **Production compare.** Unset `FIRESTORE_EMULATOR_HOST`; run the same command with `--compare`. Read the diff: added, changed, deleted. A large delete count with a small SHA gap means something is wrong.
5. **Production apply.** Same command with `--apply`. If the guard trips and you have read the diff and agree with it, repeat with `--force`.
6. **Confirm.** Read `rulesMeta/current` in the Firebase console (Firestore, production): `sha` equals what you pinned, `counts` match the `--compare` output.
7. **Regression check.** Run saved query 2 (below) for the new corpus SHA after loading each fixture character through the viewer once; warnings per fixture must not exceed those under the previous SHA. If they do, roll back (next section) and investigate.
8. **Log it** in the table at the bottom.

Interrupted run: `rulesMeta/current` still names the old SHA, so the corpus is visibly stale rather than silently mixed. Re-run the same command; upserts are idempotent.

## Procedure: rollback

There is no Firestore export, backup job or staging project. Rollback is **re-running the ingest at the previous pinned SHA**; mirror semantics make the result exact (entries added since are deleted, changed entries restored).

1. Look up the previous SHA in the table at the bottom (also the prior value of `rulesMeta/current.sha`).
2. `git -C ~/code/foundry-pf2e checkout <previous-sha>`.
3. `--compare`, then `--apply` against production, exactly as in the ingest procedure. The delete guard may trip if the bad ingest added more than 10% new documents; confirm the diff and use `--force`.
4. Confirm `rulesMeta/current.sha`, then rerun the regression check.

The function holds a warm-instance in-memory cache of corpus entries, cleared when an instance recycles. After a rollback, a stale warm instance can serve old text for a short while; this resolves on its own as instances recycle. To force it, redeploy the function: `firebase deploy --only functions:critcrafterSheet`.

## Procedure: function deploy and App Check

- Deploy: `firebase deploy --only functions:critcrafterSheet` (and `--only firestore:rules` for the deny-all `rulesEntries` and `rulesMeta` rules).
- App Check: **not enforced** (open endpoint by owner decision, see `functions/index.js`; pass `verifyAppCheck` there to enforce it). If enforced again: register a reCAPTCHA key in the Firebase console for the production site origin; other projects calling this endpoint must register their own App Check app.
- Site key wiring (viewer side, `src/features/critcrafter/viewer/appCheck.js`): after registering the reCAPTCHA v3 site in the Firebase console (App Check, Apps, the web app), put the **site key** (public) in `.env` and in the production build environment as `VITE_FIREBASE_APPCHECK_SITE_KEY`; the viewer also needs `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_APP_ID`. With the site key unset the viewer sends no token (emulator use) and an enforcing function answers 401. The secret key stays in the console and never enters the repo. For local dev against the production function, add a debug token in the console and set `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` (honoured only when `import.meta.env.DEV`). Restart the dev server after editing `.env`. Registration and enforcement are owner console steps; the code does nothing until the key exists.
- Ceiling on cost and abuse: App Check plus `maxInstances` (about 10). There is no per-IP rate limit and no billing budget or alert in v1 (owner decision). Revisit if Firebase usage in the console ever looks unusual.
- Cost reference: an ingest is about 20k writes and 20k reads, cents. Normal viewer use is expected to be insignificant.

## Procedure: pet base tables

Not part of the ingest and never run in CI. The pet base tables under `functions/critcrafter/data/pets/` are written by `npm run critcrafter:pets-extract` (`scripts/critcrafter-pets-extract.mjs`) from three pinned upstream commits (the pins are constants at the top of the script): the TikaelSol Foundry module, the Foundry pf2e summoner class features, and Pf2eTools. The run also writes `docs/critcrafter/pets-licence-review.md` and refreshes the Section 15 block in `LICENCE.md`.

1. Re-run (fetches the pinned sources into the gitignored `.tmp-critcrafter-pets/`; needs network): `npm run critcrafter:pets-extract`. `-- --check` exits 1 if any committed file would change; use it to prove the tables reproduce.
2. To pick up a new animal (for example a gap row such as Cu Sith), change the module pin to the commit that has it, re-run, read the diff and the review table, then run `node --experimental-test-module-mocks --test functions/critcrafter/petTables.test.js scripts/critcrafter-pets-extract-lib.test.mjs`. A new row with a `mismatch` verdict, or a new Pf2eTools disagreement, fails the tests until it is read and accepted in the test's known-differences list.
3. Never edit the JSON by hand. The only hand-held data are in the script's lib: the Psychopomp correction, the gap-row names and the Boarhound alias.

## Monitoring

Monitoring is the function's structured logs plus two saved queries in Logs Explorer (Google Cloud console, project `enmaku-portfolio-site`). There are no dashboards or alert policies.

The function writes one structured entry per request, with **only** these fields, never the body, names, item names, `warnings[].detail` or the Pathbuilder id:

```json
{
  "message": "critcrafter.sheet",
  "requestId": "…",
  "requestBytes": 48211,
  "responseBytes": 61890,
  "durationMs": 740,
  "corpusSha": "<40-char foundry sha>",
  "warningCounts": { "name_unmatched": 6, "breakdown_residual": 1 },
  "errorCode": null
}
```

Failures log `message: "critcrafter.error"` with `errorCode` set to the stable error code: severity `ERROR` for `internal`, `WARNING` for caller errors (`invalid_build`, `bad_json`, `too_large`, `method_not_allowed`, `app_check_failed`), so saved query 1 only catches the function's own failures.

### Saved query 1: server errors

Name it `critcrafter-errors`. Anything the function failed on that was not the caller's fault:

```
resource.type="cloud_run_revision"
resource.labels.service_name="critcrafterSheet"
(severity>=ERROR OR jsonPayload.errorCode="internal" OR httpRequest.status>=500)
```

Expect a few rare cold-start or timeout entries; a run of `internal` after a deploy or an ingest means roll back.

> Service names for 2nd-gen functions are the lower-cased function name in some projects. If the query returns nothing, open any log entry of the function once and copy its exact `resource.labels.service_name`.

### Saved query 2: warnings by corpus SHA

Name it `critcrafter-warnings`. Shows every successful request that produced warnings, with the corpus it ran against:

```
resource.type="cloud_run_revision"
resource.labels.service_name="critcrafterSheet"
jsonPayload.message="critcrafter.sheet"
jsonPayload.warningCounts:*
```

To count a code per corpus SHA, add a field filter (for example `AND jsonPayload.warningCounts.name_unmatched>0`) and compare the number of hits for `jsonPayload.corpusSha="<old>"` against `jsonPayload.corpusSha="<new>"` over the same fixture loads. If Log Analytics is enabled on the `_Default` bucket (a one-time upgrade in the console, optional), the same grouping is one query:

```sql
SELECT JSON_VALUE(json_payload.corpusSha) AS corpus_sha,
       COUNT(*) AS requests,
       SUM(CAST(JSON_VALUE(json_payload.warningCounts.name_unmatched) AS INT64)) AS name_unmatched
FROM `enmaku-portfolio-site.global._Default._AllLogs`
WHERE JSON_VALUE(json_payload.message) = 'critcrafter.sheet'
GROUP BY corpus_sha
ORDER BY MAX(timestamp) DESC
```

Use this query after every ingest (procedure step 7). A rise in per-fixture warnings against the previous SHA is a regression.

Firebase request logs keep default retention.

## Ingest log

Keep one row per production ingest; the previous row is the rollback target.

| Date | Foundry pf2e SHA | Counts (feat / spell / action / classFeature / heritage / background / equipment) | Fixture warnings | Notes |
| --- | --- | --- | --- | --- |
| 2026-11-22 | `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` | 6486 / 2036 / 591 / 881 / 357 / 547 / 6005 (16903 total) | not measured (baseline pending) | First production ingest. Emulator rehearsal first; `rulesMeta/current` and doc count confirmed in production. Step 3 run on the emulator: critcrafter function and script tests 86/86 pass, fixtures regenerate with no diff, but `regen-fixtures` still uses the stub builder (ticket #500), so per-fixture warning counts are not available. Regression check (step 7) not run: the function is not deployed yet. |
| 2026-11-22 | `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` | 6486 / 2036 / 591 / 881 / 357 / 547 / 6005 (16903 total) | not measured (needs deployed function) | Same-SHA re-ingest, no `--force`: first wrote 8041 docs (item facts for #500), then 8817 docs (strict allowlist HTML sanitiser). 0 added, 0 deleted both times; follow-up dry run shows 0 changed, `rulesMeta/current` at this SHA. Step 7 regression check pending function deploy. |
| 2026-11-22 | `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc` | 6486 / 2036 / 591 / 881 / 357 / 547 / 6005 + 117 familiarAbility (17020 total) | not measured | Same-SHA re-ingest adding the `familiar-abilities` pack (#518), run from a git worktree using the main checkout's `.env`. Dry run: 117 added, 0 changed, 0 deleted, guard ok. Applied: wrote 117. Follow-up dry run: 0 added/changed/deleted, 17020 docs. Tough and Accompanist spot-checked (ORC, Player Core). |
| 2026-12-25 | `909e0d084efa09a58c66da24c75f85d2fcc7ced1` | 6486 / 2036 / 591 / 881 / 357 / 547 / 6005 + 117 familiarAbility (17020 total) | unchanged | New pin (#716) and Pathbuilder names (#717, #687). Emulator rehearsal first; fixtures regenerate with no diff. Compare: 0 added, 135 changed, 0 deleted, guard ok. Applied: wrote 135; follow-up compare shows 0 changed. Step 7: 26 exports posted to the deployed function match the committed fixtures except `generatedAt`. |
| 2026-12-27 | `909e0d084efa09a58c66da24c75f85d2fcc7ced1` | 6486 / 2036 / 591 / 881 / 357 / 547 / 6005 + 117 familiarAbility (17020 total) | not measured | Same-SHA re-ingest for the names added in #806 (Spacious Pouch I-IV, Void Siphon). Compare: 0 added, 6 changed, 0 deleted, guard ok. Applied: wrote 6; follow-up compare shows 0 changed. Step 7: 28 sheets posted to the deployed function (from `9b8503ec`) match the committed fixtures except `generatedAt` (#1059). |
