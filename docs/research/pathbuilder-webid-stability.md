# Pathbuilder `webID` as a Firestore document key (ticket #632, map #621)

Question: is Pathbuilder's `webID` (UUID keying IndexedDB `pathbuilder2e_db` > `saves`) a safe, stable key for Firestore documents across copies, imports, Drive restore and device changes?

Method: repo reverse-engineering notes, plus a static read of the public bundle `Pathbuilder2eWebRemastered112.0.js` (CDN, 4.2 MB, one minified line, fetched once with curl to the scratchpad, not committed). No pathbuilder2e.com endpoint was called, no browser or devtools was used. Bundle citations are character offsets into that one-line file (`@N`), with the minified names quoted so they can be grepped. Everything that needs a live app is marked **UNVERIFIED** and listed at the end.

## 1. Summary

### Verdict

`webID` is a **good per-browser-profile identity for a locally saved character, but not a safe global key on its own**.

- It is stable across edits, renames, level-ups, folder moves and `Backup`/`Restore` on the same profile.
- Every deliberate copy path (Copy in the file manager, Save As, cross-mode import, opening a Share Copy) mints a **new** UUID, so duplicates do not collide.
- It is **not** unique across devices by design. Backup/Restore re-inserts records under their existing keys, so two devices can legitimately hold the same `webID` with diverged content (last writer wins locally, no merge, no version check).
- Drive-stored characters have **no** `webID` (identity is `googleFileID`), and a character that moves between local and Drive changes identity.
- There is **no modified timestamp inside the character JSON**. The only change signal is `saveIDs.timestamp`, a device-clock `Date.now()` rewritten on every save. It can go backwards after a restore.

Recommended Firestore key: `users/{uid}/pathbuilderCharacters/{webID}` (scope to the signing-in user, never a bare global `webID`), with a content hash and the device's `saveIDs.timestamp` stored as fields. Details in section 4.

### Operation vs `webID` behaviour

| Operation | `webID` result | Evidence | Status |
| --- | --- | --- | --- |
| New character | none until first save; minted on first local save | `vir`: `null==i.y3l()&&i.z3l(...d2k())` @981783 | read from code |
| Autosave / any edit | unchanged; overwrites `saves[webID]` and `saveIDs[webID]` | `vir` @981783, `cie` @982718 | read from code |
| Rename character | unchanged (key is not name-derived) | `bie` builds metadata from `y3l()` @980451 | read from code |
| Folder move (file manager) | unchanged; only the `saveIDs` row is rewritten (`cie`) | `rA.ui2` @1141335 area | inferred |
| Copy in file manager | **new UUID** | `Nj.rir`: `i.z3l(null)` then `aie(i)` @1136490 | read from code |
| Save As / change save location | **new UUID** on the `Ws.vi2` path (`z3l(null)`); `Ws.ui2` keeps the id and only rewrites `saveIDs` | @901383 | read from code; UI-label mapping UNVERIFIED |
| Import from other mode (appends " (Imported)") | **new UUID** | `iA.rir` @1138672 | read from code; UI trigger inferred |
| Open Share Copy (`launch.html?build=N`) | cleared (`z3l(null)`); new UUID on first save | `Ws.jic` @899065, `fi3` @925930 | read from code |
| Google Drive save | Drive copy has `webID` null, `googleFileID` set, `cloudStorage` true | `Cl` @191241 | read from code |
| Drive file back to local | `webID` null, so **new UUID** on local save | `xif`/`aie`/`vir` @904081 | inferred |
| Local to Drive | local record deleted via `mi7` (`zs.oi5`); `webID` identity ends | @896517 | inferred; UNVERIFIED |
| Backup (Export Database) | writes `{saveIDs[], saves{key:value}, portraits, customFiles, folders}` to `pathbuilderexport.pbex`, keys preserved | `No`/`Go`/`Oo` @184372, `Bo.hi5` @979529 | read from code |
| Restore / Import Database | `put(value, key)` per record: **same `webID` is overwritten in place**, no merge, no timestamp compare; foreign records are added under their old `webID` | `ep.ak2` @1060703, `_c.tit` @991596 | read from code |
| Starbuilder characters | same stores and same UUID space; `isStarbuilderCharacter` flag in `saveIDs` | `bie` @980451 | read from code |
| Delete | removes `saves[webID]` and `saveIDs[webID]` | `mi7` @981783 | read from code |
| Clear site data / new device | all `webID`s lost; characters return only by Restore (same ids) or Drive (new ids) | repo doc 08 line 295 | repo doc |

### Change-detection signal

- In the character JSON: none. The character serializer descriptor lists 185 fields (@1380000 to @1413000: `characterRef`, `webID`, `folderID`, `cloudStorage`, `googleFileID`, `emailedBuildID`, `shareCode`, `editToken`, ...) and no `timestamp`, modified or version field. The `timestamp` and `id` descriptors in the bundle sit above offset 1433000, in other classes.
- In `saveIDs`: `timestamp = Date.now()` set by `bie` on every save (@980451). Device clock, millisecond epoch. Restore copies the backup's `saveIDs` row verbatim (`ak2`), so it can move backwards.
- Autosave cadence: not a timer. `wif()` has about 200 call sites (counted) that fire on UI edits; `xif` saves immediately through `aie` -> `vir` (@904081, @981783). A re-entrancy flag (`si3_1`/`ti3_1`) coalesces overlapping saves into one trailing save. Expect a write per edit burst, each bumping `saveIDs.timestamp`. The 30-minute `setInterval` (@921671) is the `version.json` check, not a save.
- Practical signal: compare a content hash of the `saves[webID]` string; use `saveIDs.timestamp` only as a hint. `vir` forces `cloudStorage=false` and `googleFileID=null` before serializing, so those fields are normalised in local saves.

## 2. Risks for Firestore keyed by `webID`

1. **Same `webID`, different content on two devices.** Restore re-inserts under the old key. Devices A and B restored from one backup then edited independently share a key with diverged content, and neither knows. A bare-`webID` doc is overwritten by whichever device syncs last. Mitigation: store `contentHash`, `baseHash` (hash at last sync), `deviceId`; flag a conflict when local and remote both changed from the base. Never auto-overwrite.
2. **Cross-user collision on shared files.** A `.pbex` backup passed between two people carries identical `webID`s. Scope docs under the signed-in owner.
3. **Duplicates after copy.** Not a key risk (copies get a fresh UUID), but copies keep the same `characterName`, so the list will show same-name rows with different keys. Do not dedupe by name.
4. **Identity changes on location moves.** Local to Drive and Drive to local alter or drop `webID`; a synced character moved to Drive looks deleted-and-new. Drive characters have no `webID`; key them `drive:{googleFileID}` or leave out of scope.
5. **UUID generation quality.** `d2k` builds a v4-shaped string with `Se("[xy]").lb("xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx", Fh)` (@1015040). The callback `Fh` is not resolvable from the minified code. The only default RNG seeding seen is `Math.random()*2^32` (`c_` @33030). If `Fh` uses it, generation is non-cryptographic with a 32-bit seed per page load. Accidental collision among one user's few dozen characters is still negligible, but it is not a security boundary. **UNVERIFIED**.
6. **Restored rows keep the backup's `saveIDs.timestamp`** and overwrite newer local data without a prompt in the code read. A "newest timestamp wins" sync would then push old data. Prefer hash-plus-base detection.
7. **Shared portrait key.** `Nj` does not clear the portrait key, so copies share one `portraits` entry (`zir` @984542 mints a key only when null). Key portraits by portrait id, not `webID`.
8. **Deletes.** A local delete leaves no tombstone; the extension must remember "seen before, now absent" itself.

## 3. Evidence

### 3.1 Repo notes
- `pathbuilder-records/docs/01-architecture.md` lines 162-171: `pathbuilder2e_db` v3, `saves` keyed by `webID`, `saveIDs` row `{characterName, classLevel, timestamp, webID, isStarbuilderCharacter}`, `folders` store.
- `pathbuilder-records/docs/03-character-model.md` lines 12-20 and 164: `webID` is "UUID v4, primary identity"; `folderID`, `googleFileID`, `shareCode`/`editToken`.
- `pathbuilder-records/docs/08-export-and-integrations.md` lines 9-31 (IndexedDB, deletes from both stores), 253-262 (Share Copy), 265-268 (Drive keyed by `googleFileID`), 289-297 (Backup/Restore replaces local data; clearing site data deletes saves).
- `pathbuilder-records/docs/09-clone-blueprint.md` line 117 and doc 08 line 335 already propose `webID` as primary key. None of the docs describe copy or restore semantics; the bundle supplies them.

### 3.2 Bundle (`Pathbuilder2eWebRemastered112.0.js`)
- **Schema versions.** `Js` opens `pathbuilder2e_db` at version 3 (@155156). Upgrade handler `a_`: `oldVersion<1` creates `portraits, saves, saveIDs, data, customFiles, customBGs, folders`; else `oldVersion<3` creates `folders`. No data migration code, only store creation. The code would throw `ConstraintError` if a v2 database already had `folders`, implying v2 lacked it. A separate `pathbuilder2e_firebase_db` (v2, @998413) caches Firebase data. Earlier-version contents cannot be reconstructed from the bundle.
- **ID generation.** `Hh.d2k` (@1015040), called only from `vir` when `webID` is null. No other place assigns a new `webID`.
- **Save.** `vir` (@981783): sets `cloudStorage=false`, `googleFileID=null`, mints `webID` if null, writes `localStorage.prefLastCharacterID` and `prefLastCharacterModeStarbuilder`, serializes, `saves.put(json, webID)`, then in `onsuccess` builds metadata via `bie` and `saveIDs.put(meta, webID)` through `cie` (@982718).
- **Metadata.** `bie` (@980451): `hl(name, ancestry+" "+class+" "+level, Date.now(), webID, folderID, isStarbuilder)`. The `FileMetaData` serializer (`fl` @189874) lists `characterName, classLevel, timestamp, webID, folderID, isStarbuilderCharacter`. So `saveIDs` also carries `folderID`, which the repo doc omits.
- **Autosave.** `xif` (@904081) gates on `u3k()`, the read-only flag `thx_1`, a first-save prompt for account type 1 with no `webID` and no `googleFileID`; then `g3j()` (cloud) saves to Drive, else `chx_1.aie` (local).
- **Copy.** `rA.vi2(0)` loads the record with `wir`, hands it to `Nj.rir` (@1136490): `z3l(null)`, set folder, `aie(i)`, insert a row with `Date.now()` and the new `webID`.
- **Save As / location.** `Ws.vi2` (@901383) clears `webID` and firebase id then `aie`. `Ws.ui2` keeps `webID` and only rewrites `saveIDs`. `Ws.ti2` clears only the firebase id. `Ws.si2` saves, then deletes the Drive file if one existed (`Ts`).
- **Import.** `iA.rir` (@1138672): `z3l(null)`, name suffix " (Imported)", `aie`.
- **Share Copy open.** `fi3` (@925930) POSTs `fetch_emailed.php`, parses `.build`, nulls the portrait key; `Ws.jic` (@899065) nulls `webID`, Drive id and firebase id. The character is not in IndexedDB until the user saves.
- **Drive.** `Cl` (@191241) uploads with `webID=null`, `googleFileID=n`, `cloudStorage=true` to `googleapis.com/upload/drive/v3/files/<id>`. Listing (`zl`, just after) reads `appProperties.{level, timestamp, className, ancestry, starbuilderCharacter}` and file `id, name, modifiedTime` from the `appDataFolder`. Drive's change signal is separate from `saveIDs`.
- **Backup/Restore.** Export `No` -> `Go` -> `Oo` (@184372) builds `{saveIDs, saves{key:value}, portraits, customFiles, folders}`; `Bo.hi5` downloads `pathbuilderexport.pbex`. Restore `ep.ak2` (@1060703) re-puts every `saveIDs` row by its own `webID` and every `saves`/`customFiles`/`folders`/`portraits` entry by key (`_c.tit/uit/vit/wit` @991596). Overwrite on key match; no prompt, no compare.
- **Delete.** `cl.mi7` (@981783) deletes from `saves` and `saveIDs` by `webID`.

### 3.3 Community sources
Searches for duplicate, changed or lost Pathbuilder 2e character ids found nothing about `webID` or ids. Only weakly relevant: Paizo forum threads "Characters Lost in Transit" (https://paizo.com/threads/rzs2t4xl) and "Changes to Pathbuilder?" (https://paizo.com/threads/rzs43vrg), which (per search summaries, threads not read in full) attribute missing characters to a different Google account, cleared browser data, or confusing Pathbuilder with Pathbuilder 2e. They support "identity is lost when browser data is cleared or the account differs", not duplicate or changed ids. No public tooling referencing `pathbuilder2e_db` or `webID` was found.

## 4. Recommendation for the sync design

- Doc path `users/{uid}/pathbuilderCharacters/{webID}`; never a global collection.
- Per doc: `webID`, `characterName`, `classLevel`, `isStarbuilderCharacter`, `folderID`, `contentHash` (of the exact `saves` string), `baseHash`, `saveTimestamp` (device `saveIDs.timestamp`), `deviceId`, `syncedAt` (server timestamp), plus the payload.
- Sync icon states from comparing local hash to the doc: synced, local-changed, remote-changed, conflict (both changed from the same base). Do not rely on timestamp ordering.
- A new `webID` with the same name is a new character (copies are legitimate).
- Drive characters (no `webID`): out of scope, or key `drive:{googleFileID}`.

## 5. Open uncertainties and live checks needed

All need the owner's live app; none were attempted.

1. Confirm the UI labels behind `Ws.vi2/ui2/ti2/si2`, `rA.vi2` and `iA` (which button is Save As, Move, Copy, Import) and that each yields the stated `webID` outcome. Method: note `saves` keys before and after each action.
2. Confirm Local to Drive deletes the local record, and Drive to local mints a new UUID.
3. Confirm restore overwrites a newer local record without a prompt, and that `saveIDs.timestamp` then equals the backup's value.
4. Confirm the real `.pbex` structure (`ak2` reads `t.saveIDs` as an array of JSON strings; `saves` as a key to value map).
5. Confirm the randomness source of `Fh` (UUID digit generator).
6. Confirm what `u3k()` (save guard) checks and the real write cadence while typing in notes fields.
7. Confirm two browser profiles or browsers on one machine never share a `webID` without Restore (expected: they do not).
8. Confirm Drive-uploaded JSON has `webID` null (expected from `Cl`, which mutates the live character).
9. Pre-v3 schema history: not recoverable from the bundle.
10. Bundle drift: this read is build 112.0; later builds may change any of the above, so the extension must tolerate a missing `webID` and unknown fields.
