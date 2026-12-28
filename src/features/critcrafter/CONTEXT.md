# CritCrafter

A mobile-first **character viewer** for Pathbuilder 2e characters: a table-play companion for a player who forgot their sheet. The **character viewer** shows a character; it does not create or edit one. Character creation and editing belong to the planned **Desktop editor** (below).

The **Desktop editor** now lives in its own repo, [enmaku/critcrafter](https://github.com/enmaku/critcrafter), at [critcrafter.com](https://critcrafter.com). The terms below that belong to it are kept here because the **sheet function**, `firestore.rules` and account deletion for both are deployed from this repo.

Settled spec: [docs/critcrafter/SPEC.md](../../../docs/critcrafter/SPEC.md); operations: [docs/critcrafter/runbook.md](../../../docs/critcrafter/runbook.md). Say "character", never Strength of Thousands' "hero".

## Language

### CritCrafter

The portfolio **project** at `/projects/critcrafter?id=<Pathbuilder id>`: a phone-framed mobile **project** (**Projects → Mobile**) with a bottom bar cycling Stats, Skills, Gear, Spells and Actions. Shipped name: **CritCrafter** (nav entry, tab title, **shareable route**).

_Avoid_: Calling the mobile viewer a character builder or editor (that is the **Desktop editor**); naming the loaded character in the tab title or share card; "hero".

### Character viewer

The mobile CritCrafter surface that renders one **CritCrafter sheet** plus **table state**, for **Pathbuilder exports** only. A mobile-friendly version of the **Desktop editor** will later replace it; until then it gets bug fixes only. Does no rules lookup and no derived-stat math beyond recombining sheet numbers with **table state** (live AC, hands limit, HP, rests).

_Avoid_: Using it for an **Editor character** (a **Viewer link** opens the **Desktop editor**); computing bonuses client-side; offline or PWA caching in v1.

### Desktop editor

The planned desktop-layout CritCrafter surface: a full PF2e character creator (create, level up, edit, import a **Pathbuilder export**, produce Pathbuilder-compatible JSON), not a Pathbuilder add-on. Remaster only; MVP content boundary is Player Core and Player Core 2, GM Core variant rules, and every remastered class (with its features, class feats, focus spells and multiclass archetype: the dedication and its follow-up feats) and every remastered ancestry (with its heritages and ancestry feats) wherever published, levels 1 to 20, no homebrew. Other archetypes from those books are outside it. Ships as one release once the whole boundary is supported. Content outside the boundary that arrives by import is kept as an **Unsupported entry**. Stores pet data Pathbuilder does not export. Decisions: [desktop editor map](https://github.com/enmaku/portfolio-site/issues/639).

_Avoid_: Calling it the viewer; describing it as a Pathbuilder extension or sync.

### Editor character

The **Desktop editor**'s stored record: a versioned selections-by-slot record (ancestry, class, boosts and skill increases per level, feats per slot, spells, inventory, pets) referencing content by stable bundle entry id. The engine recomputes every number from it; the Pathbuilder-compatible export is only a projection of it. An imported **Pathbuilder export** is not kept with it; importing again fetches it afresh.

_Avoid_: Calling the stored record "the build" or a Pathbuilder export.

### Browser character

An **Editor character** saved in this browser's storage on this device, as Pathbuilder keeps local saves. Belongs to the browser, not to an account: signing in or out leaves it alone. Has no **Share key**. Lost if the browser's site data is cleared.

_Avoid_: "Draft", "local-only copy", or calling a downloaded file a save (a file is an export, and opening one is an import).

### Cloud character

An **Editor character** saved to the signed-in user's account. Always has a **Share key**. A character is either a cloud character or a **Browser character**, never both; the user moves it between the two.

_Avoid_: "Synced copy" (there is no local working copy behind it).

### Autosave

A **Desktop editor** setting, per character: with it on, a change to the **Editor character** is stored as soon as it is made; with it off, the change waits for Save and the tab shows an unsaved dot. It covers the character and not **table state**, which is kept beside it as it happens: turning Autosave off holds the build still, and the session played on it is still stored.

_Avoid_: Reading it as a freeze on the whole character for a session; expecting it to hold **table state** back.

### Custom modifier

A number the user adds to one stat of an **Editor character** (a weapon's attack and its damage are separate stats), with an optional note, applied after the engine and shown as its own line in the **Breakdown**. One per stat. Never silently dropped.

_Avoid_: "Override" (it adds to the computed number, never replaces it); "buff" (Pathbuilder's term).

### Dormant pick

A pick kept on an **Editor character** while the variant rule that gave its slot is off (a Free Archetype feat, say), along with whatever it grants. Not counted, and used again when the rule is turned back on. Runes beyond an item's slots are dormant in the same sense.

_Avoid_: "Disabled", "invalid" or "orphaned" pick.

### Backup

One file holding every **Editor character** in the user's library, with their folders. Restoring adds characters and never replaces the library. Carries no **table state** and no account data.

_Avoid_: Using it for the export of a single character.

### Share key

The random key (at least 128 bits, stable for the character's lifetime, regenerable) of a **Cloud character**. Every cloud character is always published at its last saved values; the key is what makes it readable, through its **Viewer link**. Only a **Cloud character** has one; a **Browser character** must move to the cloud before it can be shared. Deleting the character deletes its share document.

_Avoid_: "Publish" or "unpublish" as user actions; confusing it with the **Pathbuilder id** (`?id=`).

### Viewer link

The address that shares a **Cloud character**: `/projects/critcrafter/view/<share key>`. Opens the character read-only in the **Desktop editor**, always at its last saved choices and computed with the current **Rules bundle**. A visitor can only save a copy. On a phone-width screen the link says it needs a desktop browser. Carries no **table state** and nothing about the owner's account.

_Avoid_: `?c=`; assuming it opens the **Character viewer**.

### Unsupported entry

An imported feat, spell, item or other entry outside the **Desktop editor**'s content boundary. Shown by name, carries only the numbers the **Pathbuilder export** gave, cannot be edited or recomputed, is written back unchanged on export, and is flagged as unverified. Never silently dropped.

### Spellcasting source

One place a character casts spells from in the **Desktop editor**, shown as its own section of the Spells tab: a class caster, an archetype caster, an imported unsupported caster (an **Unsupported entry**), or a user-added source (a staff with charges, a wand, scroll or other item with uses, or a house-rule prepared or spontaneous caster). Each has a tradition and a casting ability. Sources inferred from the rules cannot be deleted; every other source can. Focus spells and innate spells are listed beside the sources, not as one. Decided in the spellcasting prototype (#662).

_Avoid_: "Caster" for a staff or wand; "spellcasting entry" (Foundry's term).

### Pathbuilder export

The `{ success, build }` JSON that `pathbuilder2e.com/json.php?id=N` returns for a shared build. The browser fetches it (Pathbuilder blocks scripted servers) and relays it verbatim to the **sheet function**. Carries proficiency ranks, final ability scores, name-only gear and spells, and some precomputed totals (`acTotal`, weapon attack and damage); skills, saves, class DC, max HP and bulk are not in it.

_Avoid_: Storing or caching an export anywhere; calling it a character file.

### Pathbuilder id

The numeric id in `?id=`. Accepted as a bare id or any Pathbuilder URL with `?id=N`, normalised to digits. The key for **table state** and **Recent**; the **sheet function** never sees it.

### Sheet function

`critcrafterSheet`, the Firebase `onRequest` function (an open endpoint by owner decision; App Check is off, `verifyAppCheck` can switch it back on) that turns a **Pathbuilder export** into a **CritCrafter sheet**: derived stats, name resolution against the **rules corpus**, sheet assembly. Plain CommonJS in `functions/critcrafter/`.

_Avoid_: "The API"; calling it from code that holds the Pathbuilder id.

### Rules corpus

The Firestore `rulesEntries` collection (plus `rulesMeta/current`) built from the Foundry `foundryvtt/pf2e` packs by a manually run, pinned-SHA ingest script. Readable only by the **sheet function** through the Admin SDK; never shipped to clients. Each entry carries its ORC or OGL licence tag. See [ADR 0031](../../../docs/adr/0031-critcrafter-rules-corpus-in-firestore.md).

_Avoid_: Hotlinking or scraping Archives of Nethys at runtime; client-side lookup.

### Rules bundle

The **Desktop editor**'s static copy of the rules content, built from the same pinned ingest run as the **rules corpus**, split per category and published with the site. Only the current bundle exists: an **Editor character** records the bundle it was last saved against and moves to the current one when opened, and the user is told which of its entries were renamed, changed numbers or became unresolved. See [ADR 0033](../../../docs/adr/0033-critcrafter-editor-ships-static-rules-bundle.md).

_Avoid_: "Offline data"; "rules cache" (the browser's copy is a cache of the bundle, not the bundle); keeping a character on an older bundle.

### Name resolution

How the **sheet function** matches an export name to a **rules corpus** entry: exact `nameKey`, then alias, then miss. Ambiguity resolves to the remaster entry, then by the export field's type hint. A miss is never given a placeholder: the entry has `rules: null` and an AoN search link.

### CritCrafter sheet

The versioned JSON envelope the **sheet function** returns, one key per screen (`header`, `stats`, `skills`, `gear`, `spells`, `actions`, `features`), defined by [sheet.schema.json](../../../docs/critcrafter/sheet.schema.json). Evolution is additive-only within a `schemaVersion`; unknown fields are ignored and an unknown version shows a "reload to update" state. Unknown numbers are `null`, never invented.

_Avoid_: "The build" (that is the **Pathbuilder export** body); hand-editing fixtures.

### Stat

A derived number with a **Breakdown**: `{ value, breakdown[], actions? }`. The function guarantees the amounts sum to the value; where Pathbuilder's own total disagrees, Pathbuilder wins and an "Other (from Pathbuilder)" line carries the difference. That applies only to totals the **Pathbuilder export** carries: anything the function derives on its own (such as every **pet** number) follows the published PF2e rules, even where Pathbuilder's screens show something else.

### Breakdown

The ordered, bonus-typed lines behind a **Stat**, shown by **tap-to-explain**.

### Tap-to-explain

Tapping a number (dotted underline) opens a bottom sheet with its **Breakdown** and linked corpus actions; tapping a name opens its rules text and licence tag.

### Warnings

`warnings[]` on the **CritCrafter sheet**: everything the function swallowed (unmatched names, breakdown residuals, unknown mods). No viewer UI in v1; logged by code and count only, never with detail.

### Features

The collapsed expansion at the bottom of Stats holding passive feats and class features.

### Action source group

A group on the Actions screen by origin: Class, Ancestry, General, Archetype, Familiar, Basic actions, Exploration, Skill actions. Sorted free, one, two, three actions, reaction.

### Pet

Umbrella term (Pathbuilder's word) for any lasting creature that belongs to a character: familiar (including the Pet general feat's pet), animal companion, eidolon, construct companion, follower, swarm, undead horde. Shown on the **Pets** tab, which appears only when the character has at least one. Summoned creatures, thralls, bonded animals, hirelings and other temporary or non-derived creatures are not pets.

_Avoid_: "Companion" as the umbrella (it is one kind of pet).

### Derived pet

A pet the **Pathbuilder export** does not carry: eidolons, construct companions, followers, swarms and undead hordes. Detected from a special or feat on the character (such as a Dragon Eidolon) and shown as a card named by its kind, since the export holds no name.

_Avoid_: Calling it an exported pet.

### Pet base table

The committed, licence-tagged tables of base numbers for animal companions, eidolons and construct companions, extracted once from a third-party Paizo-text source. Not part of the **rules corpus**: the corpus holds no pet numbers. A pet whose numbers come from one shows a source and licence line.

_Avoid_: "Pet data" or "corpus pets".

### Repair-only pet

A pet that regains Hit Points only through repair (a construct companion, or a familiar with the Construct ability), so ordinary 8 h and 24 h rests do not heal it; an Extended rest does. Its HP keypad says Repair, not Heal.

### Thrall

A necromancer's temporary undead: created in play by the Create Thrall grave cantrip or the Necromancer Dedication's own action, and destroyed after a minute. **Not a pet**: no card on the Pets tab and nothing of it is kept. The Spells tab shows its hand-authored stat block and the limit that creates it (`engine/thralls.js`, `tables/thralls-necromancer.json`).

_Avoid_: "minion" (the rules say a thrall is not one).

### Legacy

Pre-Remaster rules printings (OGL books such as Secrets of Magic). The corpus prefers remaster entries; a pet the function can tell was built from legacy rules (today only an eidolon) is computed with the legacy numbers and labelled legacy.

_Avoid_: "Old rules", "1e".

### Companion advancement

A step that improves an animal companion beyond young: Mature, then an incredible type (such as Nimble or Savage), then specializations.

_Avoid_: "Level-up" (the companion's level just follows the character's).

### Table state

What changes while playing a character, as opposed to what the character is: spell slot and focus usage, consumed counts, equip toggles, shield raised, current HP, temp HP and shield HP, and each **pet**'s own current HP and temp HP (an eidolon has none: it shares the character's pool). Kept as deltas over the sheet and clamped to its maxima; never part of an **Editor character** or an export. The shipped v1 **character viewer** keeps it per device, without **Conditions**. Planned with the **Desktop editor**: the editor tracks it too, with **Conditions**, and it syncs privately to the owner's account for a **Cloud character** (it stays in the browser for a **Browser character**), never through the **Share key**. Slot use is counted per rank of a **spellcasting source**, not per spell; which spells are prepared (including heightened and repeat preparations) is build data on the **Editor character**, not table state.

_Avoid_: Treating stored state as the source of truth over the sheet; per-day ability tracking.

### Condition

Planned with the **Desktop editor** (never added to the **character viewer**): a Player Core condition (frightened, drained, off-guard, ...), with its value where it has one, applied to a character or to a **pet** with its own stats. Part of **table state**. Changes by itself through a **rest**, or through what the rules bring along while they apply (Bulk's Encumbered, a worn item's Drained): that kind is worked out from the sheet and never stored. In the **Desktop editor**, one without a value is lowered away like a valued one at 1: the − on its pill removes it.

_Avoid_: Calling a situational bonus or a **Custom modifier** a condition; turn tracking.

### Live AC

`(worn armor acTotal, else unarmored AC) + (shield raised ? shield bonus : 0)`, one body armor at a time. Armor or a shield with unknown (`null`) AC changes nothing.

### Hands limit

Two hands. Equipping or raising a shield puts weapons away (earliest first) until it fits; equipping a weapon or widening a grip drops other weapons, then the shield (a buckler is lowered). A buckler takes a hand only while raised. No weapon starts held.

### Rest

Refocus, 8 h, 24 h or Extended, applied immediately with a toast (no per-rest prompt). 8 h regains Con modifier (minimum 1) × level HP, 24 h twice that, Extended all HP. Every 8 h or longer rest refills slots and focus and clears temp HP; rests never repair shields or reset consumables. In the **Desktop editor** an item that gives temporary HP by itself (the Belt of Long Life) gives them when it is invested and again after a 24 h rest, with a short message; investing it again the same day refills them (accepted). A rest also rests every **pet** with its own HP: same healing rule with the pet's Constitution, temp HP cleared. A construct companion or construct familiar can't be healed like a living creature, only repaired: 8 h and 24 h rests only clear its temp HP, and Extended still restores all HP.

### Recent

The landing row of the last three successfully loaded ids, labelled with the character name, kept in `localStorage`.

### Failure states

Every load failure offers a way back to the landing (the id box and **Recent**): network or CORS (Retry), Pathbuilder HTTP error (Retry), build not found, including a 200 without JSON or a `build` (no Retry), **sheet function** failure (Retry, hidden for `invalid_build`), unknown `schemaVersion` (no Retry), and the SoT hero source failures (unreachable: Retry; not found: Back, no Retry).
