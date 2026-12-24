# Which Pathmuncher-corpus warnings are real sheet-function bugs?

Research for [#683](https://github.com/enmaku/portfolio-site/issues/683). Investigation only: no code on `main`
was changed. Scripts and raw output are in [`pathmuncher-warnings/`](pathmuncher-warnings/).

**Inputs.** The 261 Pathmuncher Pathbuilder exports in `docs/critcrafter/fixtures/pathmuncher/exports/`
(Pathmuncher commit `0a049efc`), the sheet function on `main` at `a7e0f96`, and a local `foundryvtt/pf2e`
clone at `a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc`, the SHA of the production corpus (runbook ingest log).

**Real-corpus run: done.** The Foundry clone was ingested into a Firestore emulator of my own (port 8188,
project `demo-critcrafter`, 17020 entries, same counts as the production ingest), and every export went
through the real handler (`createSheetHandler`, `firestoreStore`) with
[`run-corpus.mjs`](pathmuncher-warnings/run-corpus.mjs). Two runs:

| Run | How | `name_unmatched` | Output |
| --- | --- | --- | --- |
| shared | one handler for all 261 exports (as on a warm Cloud Functions instance) | 168 | [`warnings.json`](pathmuncher-warnings/warnings.json) |
| fresh | a new handler (cold resolver cache) per export | **133** | [`warnings-fresh.json`](pathmuncher-warnings/warnings-fresh.json) |

All other counts are the same in both runs and match the synthetic run, plus two codes only the real corpus
gives: `bulk_unknown` x2, `weapon_hands_assumed` x1. The 35 extra misses in the shared run are a
**resolver cache bug** (section 1). That was not on the ticket's list, and it is the most important finding.

## Verdicts

| Warning | Count | Verdict | Action |
| --- | --- | --- | --- |
| *(found)* resolver cache eviction | 35 spurious `name_unmatched` | **Real bug**, live in production on any warm instance | **New bug ticket A** |
| `mods_unknown_type` | 5 | Real bug: the ABP `"Potency Bonus"` drop | **Existing #679**. Add `jack-necromancer9.json` as a fixture |
| `mods_unknown_label` `Kineticist Impulse Attack` | 1 | Already covered | **Existing #679** |
| `mods_unknown_label` `Lore: Undead` | 1 | **Real bug**: a label format mismatch, not a missing Lore | **Add to #679** (or its own small ticket, see 2.2) |
| `eidolon_type_unsupported` | 7 | Expected by spec #653; answering the preset gives numbers | Fine |
| `focus_multiple_traditions` (magus) | 1 | **Real gap**: Imaginary Weapon shows +17, the rules give +15 | **New bug ticket D** (low priority) |
| `focus_multiple_traditions` (mythic) | 1 | Expected: the chosen tradition (occult) is right | Fine (noise) |
| `caster_dropped` `Archetype Psychic` | 1 | Information lost: the only place the occult +15 / DC 25 lived | Part of **ticket D** |
| `caster_dropped` `Otherworldly Magic` | 1 | Expected: the edge build never picked its cantrip | Fine |
| `name_unmatched` | 133 (fresh) | Mostly real resolution gaps, sorted in section 6 | **New tickets B and C**; some out of scope |
| `bulk_unknown`, `weapon_hands_assumed` | 3 | 2 from `Axe Musket - Melee` (bucket 6.2), 1 from Pathbuilder's `Special Unarmed Foxfire` pseudo-weapon | Through ticket B; Foxfire is fine |

## 1. Resolver cache eviction (new, not in the ticket)

`createSheetHandler` builds one resolver per handler, so on a warm instance the name cache is shared
across requests (`functions/critcrafter/index.js` L14-L15, "warm-instance cache"). `fetchKeys`
(`functions/critcrafter/resolve.js` L55-L74) first drops every key that is already cached
(`filter((k) => k && !cache.has(k))`), then calls `remember()` for the new keys, and `remember` evicts the
oldest keys past `cacheMax` (3000, L48). `resolve()` reads with `cache.get` and never refreshes recency.
So once the cache is full, a key this request needs, found cached and so not fetched, can be evicted by
the same request's new keys. `resolve()` then misses and the sheet warns `name_unmatched` for a name that
**is** in the corpus.

Evidence:

- Shared run: 168 misses. Fresh run: 133. The 35 differences are all `name_unmatched`, all for names whose
  exact `nameKey` is in the corpus (`Alarm`, `Suggestion`, `Quick Climb`, `Unified Theory`, `Arctic Rift`,
  `Dubious Knowledge`, ...; listed in `in_corpus` when
  [`bucket-misses.py`](pathmuncher-warnings/bucket-misses.py) runs on `warnings.json`). A direct emulator
  query found `spell:suggestion`, `feat:quick-climb`, `spell:weapon-of-judgment`.
- [`cache-eviction.cjs`](pathmuncher-warnings/cache-eviction.cjs) reproduces it with `memoryStore` and
  `cacheMax: 5`: request 1 caches `Alarm`; request 2 asks for `Alarm` plus five new names; `Alarm` no
  longer resolves.

In production, a warm instance that has seen about 3000 distinct names starts dropping random entries
from sheets (text, actions and spell details shown as unmatched). The function's own tests never fill the
cache, which is why nothing caught it. Possible fixes (for the ticket, not decided here): re-insert a
cache hit at the head of the LRU, or pin the request's keys until `resolve` is done, or evict only keys
not in the current request.

## 2. `mods_unknown_type` and `mods_unknown_label` (`jack-necromancer9.json`)

The export is an ABP Necromancer 9. Its `build.mods` is:

```json
{"Arcana": {"Potency Bonus": 1}, "Kineticist Impulse Attack": {"Potency Bonus": 1},
 "Fortitude": {"Potency Bonus": 1}, "Reflex": {"Potency Bonus": 1}, "Will": {"Potency Bonus": 1},
 "Perception": {"Potency Bonus": 1}, "Lore: Undead": {"Potency Bonus": 2}}
```

### 2.1 Potency Bonus: confirmed #679

The five `mods_unknown_type` are Fortitude, Reflex, Will, Perception and **Arcana**: `MOD_TYPES` in
`functions/critcrafter/derived/stat.js` L74-L83 has no `potency bonus`, so `linesFor` warns and drops the
line (L100-L104). That is exactly #679. The sheet shows (spot check,
[`spot-checks.cjs`](pathmuncher-warnings/spot-checks.cjs)) Fortitude 16, Reflex 17, Will 15, Perception 15,
Arcana 19. Each is 1 below the rules. `Kineticist Impulse Attack` (#679's second bullet) is the first
`mods_unknown_label`.

This export also answers an open point in #679's evidence
(`research/export-conventions`, `export-conventions.md` L296-L298 and open question 7: "skill potency label
... not seen at L5 or L10"): **Pathbuilder writes ABP skill potency as `mods.<Skill>["Potency Bonus"]`
(`Arcana`), and for a Lore as `mods["Lore: <Name>"]`**. The amounts match ABP at level 9 (Perception +1
from 7, saves +1 from 8, one skill +2 at 9 and one +1). Recommend it as #679's real-world fixture: it covers
saves, Perception, a core skill, a Lore and the stray `Kineticist Impulse Attack` for a non-kineticist,
and it comes from a real character, not the probe account.

### 2.2 Why `Lore: Undead` finds no Lore

The Lore **is** on the character: `build.lores` is `[["Undead", 6], ["Necromancy", 2]]`, and the sheet
shows `Undead Lore` at 19. The miss is a label format mismatch.
`deriveSkills` (`functions/critcrafter/derived/skills.js` L53-L66) asks the mods index for
`[loreName, name]`, that is `"Undead"` and `"Undead Lore"`. Pathbuilder's own name for a Lore skill is
`"Lore: <Name>"`: the same form shows in its level-up records (`pathbuilder-records/docs/03-character-model.md`
§4.7, "`"Lore: X"` entries are lore skills"), in feat choices (`["Assurance", "Lore: Piloting", ...]` in
`generated/fighter-01.json`) and in `142926-wizard20.json`'s skill increases (`"Lore: Academia"`). The mods
key follows that form, so no lookup matches and `reportUnused` warns.

Effect: once #679 is fixed, Undead Lore would still be **2 too low** (19, rules 21), because the potency
line is never read. The fix is a third label, `Lore: ${loreName}`, in that list. It is not specific to ABP
(any Lore bonus Pathbuilder writes to `mods` has the same key), but ABP skill potency is the only case in
the corpus (one `Lore:` key across all 261 exports). **Recommendation: add it to #679** as an acceptance
line ("a `Lore: <Name>` mods key applies to that Lore"), since #679's fixture would show it anyway.

## 3. `eidolon_type_unsupported` (summoner-09 to -14, -19): expected

`generated/summoner-09` to `-14` have `Elemental Eidolon (Air)` ... `(Wood)` and `summoner-19` has
`Swarm Eidolon`, all level 20, with no `petAnswers`. The spec says exactly this: SPEC.md "Eidolon": "Elemental
and Swarm eidolons get a card with no numbers and `eidolon_type_unsupported` until the user answers" the
preset question, and spec #653 user story 7 and "the only four kinds" item 2. `eidolon.js` L364 warns only
when `!answers.preset`. Spot check: posting `summoner-09` with the preset answer `Adaptable Elemental`
gives a card with numbers (AC 41, Fortitude 29) and no eidolon warning. The `(Air)` suffix resolves fine.
**Fine as is.** (The pets map is #653's parent, not #621; #621 is the Pathbuilder share-copy map.)

## 4. `focus_multiple_traditions` and `caster_dropped`

`deriveFocus` (`derived/spells.js` L91-L121) gives the whole focus block **one** attack and DC, from the
entry with the highest bonus, and lists the others only in the warning. SPEC.md "Derived stats" says "focus
attack and DC" (singular), so this is the v1 design. The question is whether it gives wrong numbers.

### 4.1 `315329-magus9.json`: wrong number for the psi cantrip (real gap)

`build.focus` has `arcane/int` (Int +4, expert, `Dimensional Assault`) and `occult/int` (Int +4, trained,
`Imaginary Weapon`, `Shield (Archetype)`). The function picks arcane: attack +17, DC 27.

- Dimensional Assault is a magus conflux spell (Foundry `spells/focus/magus/dimensional-assault.json`, traits
  `focus`, `magus`); it makes a Strike, with no spell attack or DC. Arcane is right for it, but it never
  uses the number.
- Imaginary Weapon comes from Psychic Dedication. Foundry's `psychic-dedication.json`: "You're trained in the
  spell attack modifier and spell DC statistics ... they are occult psychic spells". It is a spell attack
  ("Make a melee spell attack roll", `imaginary-weapon.json`). Its rules number is Int 4 + trained 2 + level
  9 = **+15**. The sheet shows +17.
- The second warning, `caster_dropped` for `Archetype Psychic` (occult, trained, no slots, no spells), drops
  the only caster entry whose attack (+15) and DC (25) were right for it (`assemble.js` L387-L390). So the
  right number appears nowhere on the sheet.

**Verdict: real but small** (2 points, one spell, one character in 261). Ticket D below. The occult entry
in `focus` carries everything needed (ability bonus, proficiency, item bonus and its own spell list), so
a fix can show an attack and DC per tradition entry, or attach each focus spell to its entry's numbers.

### 4.2 `mythic-sorcerer12.json`: chosen tradition is right (fine)

`focus` has `occult/cha` (expert, `Tentacular Limbs`) and `Unassigned/General` (all zeros, `Spellsurge`).
Foundry's `wildspell-dedication.json`: "You gain the Spellsurge focus spell. This spell is of your main
casting tradition", which is occult for this aberrant sorcerer. The function picks occult (+20), which is
right, and Spellsurge has no attack or save anyway (`spellsurge.json`: an aura with chosen effects).
The warning only names Pathbuilder's empty placeholder entry. **Fine**; a later polish could skip
all-zero `Unassigned` entries before warning, so the warning shows only when a choice matters.

*Aside, not a warning:* the same export's `Mythic Magic` caster (proficiency 0, slots `{4: 5}`) gets attack
+4 (Charisma only, "Untrained"). Foundry's `mythic-magic.json` says those spells "use mythic proficiency
to determine your spell attack rolls and spell DCs" and are cast by spending a Mythic Point. The export
cannot say so (`proficiency: 0`). SPEC.md does not mention mythic rules at all, so this is recorded, not ticketed.

### 4.3 `edge/barbarian-01.json` `Otherworldly Magic` (fine)

An innate arcane caster (Cha, trained) with one cantrip slot and an empty list: the edge builds were made
"without the rules above: attributes and skills unassigned, feats whose choices ..." (`UPSTREAM-README.md`
"Edge-case builds"). The cantrip was never chosen, so there is nothing to show. **Fine.**

## 5. `bulk_unknown` and `weapon_hands_assumed` (real corpus only)

- `314710-gunslinger1.json`: `Axe Musket - Melee`, Pathbuilder's row for the melee mode of a combination
  weapon. It misses the corpus (`Axe Musket` exists), so Bulk and hands are unknown too. Fixed with the
  suffix handling of ticket B.
- `304883-thaumaturge1.json`: `Special Unarmed Foxfire` in `weapons[]`, Pathbuilder's pseudo-weapon for the
  kitsune's Foxfire unarmed attack. It has no Bulk by nature. Fine (the 0 line already says "Unknown bulk,
  counted 0").

## 6. `name_unmatched` against the real corpus

133 misses (cold cache) over 51 distinct names: 111 in `generated/`, 14 in `edge/`, 8 in the named real
exports. Full list with files: [`buckets-fresh.txt`](pathmuncher-warnings/buckets-fresh.txt) (machine
buckets), sorted by hand below. Foundry facts come from the clone at the corpus SHA; renames and removals
come from Foundry's own `packs/pf2e/journals/remaster-changes.json`.

| Bucket | Names | Warnings | Action |
| --- | --- | --- | --- |
| 6.1 Foundry disambiguates, Pathbuilder doesn't | 14 | 51 | Ticket B |
| 6.2 Pathbuilder decorates, Foundry doesn't | 19 | 21 | Ticket B |
| 6.3 Alias-table gaps (spelling or naming) | 6 | 34 | Ticket C |
| 6.4 Remaster renames, merges and removals | 6 | 13 | Ticket C (renames, merges); removals fine |
| 6.5 Out of scope / not in Foundry | 6 | 14 | Fine |

### 6.1 Foundry appends a disambiguator (14 names, 51 warnings)

Foundry names a feat `X (Class)` or `X (Ancestry)` when two exist; Pathbuilder writes the bare `X`. The
resolver has no rule for it.

`Counterspell` 10 (Foundry: `(Prepared)`, `(Spontaneous)`), `Trample` 9 (`(Centaur)`, `(Sarangay)`; the bare
`Trample` in Foundry is a bestiary ability), `Tusks` 8 (`(Orc)`, `(Half-Orc)`), `Irrepressible` 7
(`(Halfling)`, `(Nephilim)`), `Tumble Behind` 3 (`(Rogue)`, `(Swashbuckler)`), `Guardian's Deflection` 2,
`Incredible Companion` 2, `Mature Animal Companion` 2, `Specialized Companion` 2, `Shattering Strike` 2,
`Predictive Purchase` 1, `Soulsight` 1, `Spirit Familiar` 1, `Tree Climber` 1.

Most are ambiguous, so plain stripping is not enough: the pick needs the character's class, ancestry or
caster type (and Pathbuilder's feat row carries `Druid Feat 8`, `Elf Feat 1` and so on). Two heritages
follow the same pattern without parentheses: `Ancient-Blooded` (Foundry `Ancient-Blooded Dwarf`) and
`Battle Ready` (`Battle-Ready Orc`), counted in 6.3.

### 6.2 Pathbuilder adds a suffix (19 names, 21 warnings)

- Psi cantrips `(Amped)`: 12 names, 14 warnings (`Daze`, `Detect Magic`, `Figment`, `Frostbite`, `Guidance`,
  `Ignition`, `Message`, `Phase Bolt`, `Shield`, `Telekinetic Hand` x2, `Telekinetic Projectile` x2,
  `Warp Step`), all in `spells.focus` of the psychics. The amp is part of the psi cantrip; the spell is the
  base name.
- `Shield (Archetype)` (magus9, `spells.focus`).
- A choice in parentheses: familiar abilities `Damage Avoidance (Reflex)`, `Fast Movement (Land)`; heritage
  `Swimming Animal (Aquatic)`, `Swimming Animal (Water Dwelling)`.
- `Void Siphon[Reaction]` (a bracketed action tag), `Axe Musket - Melee` (combination-weapon mode).

All bases are exact corpus names, so a "try the base name" fallback for these forms would clear the bucket.

### 6.3 Alias-table gaps (6 names, 34 warnings)

Pathbuilder's name differs from Foundry's with no AoN legacy/remaster pair to bridge it:

| Pathbuilder | Foundry | Warnings |
| --- | --- | --- |
| `Weapon of Judgement` | `Weapon of Judgment` (spell) | 13 |
| `Major Lesson I` | `Major Lesson` (witch feat 10) | 9 |
| `Harbinger's Claw` | `Harbinger's Caw` (tengu feat 13; the export's row is `Tengu Feat 13`) | 7 |
| `Ancient-Blooded` | `Ancient-Blooded Dwarf` (heritage) | 2 |
| `Battle Ready` | `Battle-Ready Orc` (heritage) | 2 |
| `Impeccable Crafter` | `Impeccable Crafting` (skill feat) | 1 |

Rows for `scripts/critcrafter-pathbuilder-aliases.json` (`label -> {type, name}`), or, for the two
heritages, a general "heritage + ancestry name" rule.

### 6.4 Remaster renames, merges and removals (6 names, 13 warnings)

From Foundry's `remaster-changes.json`:

| Pathbuilder | Remaster | Warnings | Action |
| --- | --- | --- | --- |
| `Aasimar` | merged into `Nephilim` ("Aasimar, Aphorite, Ganzi, and Tiefling are merged into Nephilim") | 7 | alias |
| `Tiefling` | merged into `Nephilim` | 2 | alias |
| `Dragon Claws` | renamed `Flurry of Claws` | 1 | alias (AoN pairs missed it) |
| `Improved Communal Healing` | merged into `Communal Healing` | 1 | alias, or leave |
| `Divine Vessel` | removed | 1 | fine (no remaster entry) |
| `Eschew Materials` | removed | 1 | fine |

Per the soft-remaster note in project memory (legacy rules that are common stay in), Aasimar and Tiefling
are the ones worth aliasing: they are common legacy heritages and 9 of the 13 warnings.

### 6.5 Out of scope or not in Foundry (6 names, 14 warnings)

- `Custom Mixed Heritage` 4: a Pathbuilder-only custom option. Fine.
- Not in Foundry at `a70593f` under any name I could find (file names, name fields, full-text search
  outside bestiaries): `Deny Calamity` 4 (Yaksha heritage on `edge/kineticist-02`; Foundry's six Yaksha
  heritages are `Deny the ...` and `Respite of ...`), `Wild Steed` 3, `Steadfast Steed` 1 (champion feats on
  edge builds), `War March` 1 (a spell on `edge/sorcerer-07`), `Dwarven Hold Education` 1 (dwarf feat on
  `142926-wizard20`). Their source is unverified: newer books, Pathbuilder-only or homebrew data. Fine
  until a real user hits them; the runbook's warning-count query would show them.

### Synthetic vs real

The synthetic run's 40 misses say nothing about real coverage (its corpus is built from the exports'
own names). Against the real corpus with a cold cache it is 133, and 35 more with a warm cache.

## Proposed tickets

**A. CritCrafter sheet function: the warm-instance name cache drops names the same request needs** (bug)

> On a warm instance the resolver's LRU (`resolve.js`, `cacheMax` 3000) can evict, during a request's
> prefetch, keys the request found already cached and so did not fetch; `resolve()` then misses names that
> are in the corpus and the sheet shows them as unmatched. Expected: a sheet's names resolve the same on a
> cold or warm instance. Evidence: the 261 Pathmuncher exports give 133 `name_unmatched` with a fresh
> handler per export and 168 through one handler (+35, all exact corpus names such as `Alarm`);
> repro `docs/research/pathmuncher-warnings/cache-eviction.cjs` on `research/pathmuncher-warnings`.

**B. CritCrafter sheet function: resolve Pathbuilder names that differ from Foundry's only by a suffix** (bug)

> 72 of the 133 real-corpus misses in the Pathmuncher exports are names whose base is in the corpus.
> Pathbuilder adds `(Amped)`, `(Archetype)`, a choice such as `(Land)` or `(Aquatic)`, `[Reaction]` or
> ` - Melee` (`Axe Musket - Melee` also loses its Bulk and hands); Foundry adds a disambiguator such as
> `Tusks (Orc)`, `Counterspell (Spontaneous)`, `Tumble Behind (Rogue)`, which needs the character's
> class, ancestry or caster type to pick. Expected: these resolve to the right entry. Evidence:
> `docs/research/pathmuncher-warnings.md` §6.1-6.2 and `buckets-fresh.txt`.

**C. CritCrafter rules corpus: alias Pathbuilder names that the AoN pairs miss** (bug, small)

> Rows for `critcrafter-pathbuilder-aliases.json`: `Weapon of Judgement`, `Major Lesson I`,
> `Harbinger's Claw`, `Impeccable Crafter`, `Dragon Claws` -> `Flurry of Claws`, and `Aasimar` / `Tiefling`
> -> `Nephilim` (Foundry's remaster merge); the heritages `Ancient-Blooded` and `Battle Ready` need the
> ancestry appended (`Ancient-Blooded Dwarf`, `Battle-Ready Orc`). 44 misses in the corpus. Needs a
> re-ingest. Evidence: `docs/research/pathmuncher-warnings.md` §6.3-6.4.

**D. CritCrafter sheet function: focus spells from a second tradition show the wrong attack and DC** (bug, low)

> The focus block gets one attack and DC from the best tradition entry. A Magus 9 with Psychic Dedication
> (`315329-magus9.json` in the Pathmuncher fixtures) shows Imaginary Weapon at +17 (arcane, expert), but
> it is an occult psychic spell at trained: +15, DC 25. The `Archetype Psychic` caster that held those
> numbers is dropped as empty. Expected: each focus spell shows the attack and DC of the tradition entry it
> is listed under. Evidence: `docs/research/pathmuncher-warnings.md` §4.1.

**Amend #679** (no new ticket): add `jack-necromancer9.json` as a fixture, and the line "a
`mods["Lore: <Name>"]` key applies to that Lore" (§2.2); note that skill potency is `mods.<Skill>`.

## Reproducing

```sh
firebase emulators:start --only firestore --project demo-critcrafter   # port of your choice in firebase.json
FIRESTORE_EMULATOR_HOST=127.0.0.1:<port> VITE_FIREBASE_PROJECT_ID=demo-critcrafter GOOGLE_APPLICATION_CREDENTIALS= \
  node scripts/critcrafter-ingest.mjs --packs ~/code/foundry-pf2e --sha a70593f7d52ba6357c3bdc05c09dcb9d4f2765dc --apply
FIRESTORE_EMULATOR_HOST=127.0.0.1:<port> VITE_FIREBASE_PROJECT_ID=demo-critcrafter \
  node docs/research/pathmuncher-warnings/run-corpus.mjs [--fresh]       # about 5 min (shared), longer fresh
python3 -I docs/research/pathmuncher-warnings/bucket-misses.py ~/code/foundry-pf2e warnings-fresh.json
node docs/research/pathmuncher-warnings/spot-checks.cjs      # synthetic corpus; numbers only
node docs/research/pathmuncher-warnings/cache-eviction.cjs
```

The ingest fetches AoN legacy/remaster pairs over the network, as in production.
`classify-candidates.py` is an earlier, looser nearest-name helper kept for reference.
