# Does a Pathbuilder Share Copy record the level plan the export leaves out?

Capture task for [#691](https://github.com/enmaku/portfolio-site/issues/691) (map
[#639](https://github.com/enmaku/portfolio-site/issues/639)), following
[the level-plan backfill research (#689)](https://github.com/enmaku/portfolio-site/issues/689) section 8.
Probe only: no app code changed. Files are in [`pathbuilder-share-copy-level-plan/`](pathbuilder-share-copy-level-plan/).

## Answer

**Yes. The Share Copy records every choice #689 has to guess, slot by slot and level by level,
and each one matched what was clicked.** The export doesn't carry them. On this character,
front-load with lookahead guessed the skill-increase order wrong (as the ticket expected, since the
order was picked against it), and it also guessed wrong about which free trained skill came from the
level-5 Intelligence boost.

Two smaller results:

- **The export does record which background boost is the restricted one**, by order:
  `abilities.breakdown.backgroundBoosts` is written `[restricted, free]`. Seen on both captures
  (`["Cha","Con"]`, then `["Con","Cha"]` after swapping the roles). This is one background, so it isn't
  proven for every background. If it holds, #689's 21 "ambiguous" background boosts are not ambiguous.
- **Re-sharing updates the same share id in place.** The second share sent `{"id": 1659951, ...}` (the
  save's `emailedBuildID`) and got the same `buildID` back, with the new content. So a share link stays
  current each time the user shares again from the same saved character. #621 had left this open.

## The character

Throwaway, built in an isolated browser context (free tier, no sign-in, none of the owner's saves),
then deleted locally. Share build `1659951` stays on Pathbuilder's server: there is no delete
endpoint, and it holds only this throwaway character.

Human (Versatile Human), Barkeep, Thaumaturge 7, Pathbuilder "Feylines (112.0)", data `version` 121.

| Level | Choice made | Picked so that |
| --- | --- | --- |
| 1 | Ancestry free boosts Str, Int. Background: restricted **Cha**, free **Con** (Barkeep's pair is Con/Cha, so either could be the restricted one). Free boosts Cha, Con, Dex, Wis. | the background boosts are ambiguous in #689's sense |
| 1 | Trained: Athletics, Society, Medicine, Stealth (3 + Int +1) | |
| 1 | Versatile Human → Fleet; Cooperative Nature; Root to Life; first implement **Amulet** | |
| 2 | **Additional Lore (Sailing)**; Esoteric Warden | named Lore |
| 3 | **Skill increase: Diplomacy** (trained → expert); **Skill Training (Thievery)** | front-load would pick Athletics here |
| 4 | Group Impression; Breached Defenses | |
| 5 | Boosts Int, Cha, Con, Str (Int 12 → 14) → **extra trained skill: Crafting**; **skill increase: Athletics** (→ expert); Clever Improviser; second implement **Lantern** | Int boost at 5 |
| 6 | Battle Medicine; One More Activation | |
| 7 | **Skill increase: Athletics** (→ master); Toughness; Implement Adept: **Lantern** (the second implement, not the first) | repeated class choice |

Final ranks (export): Athletics master, Diplomacy expert, Sailing Lore master, Esoteric Lore master.

## Files

| File | What |
| --- | --- |
| `share-copy-a.json` | `fetch_emailed.php` for build 1659951 as first shared (restricted Cha, free Con). `build` is parsed out of its JSON string. |
| `export-a.json` | `json.php?id=494060`, the same character, same state |
| `share-copy-b.json`, `export-b.json` | After swapping the background roles (restricted Con, free Cha) and sharing again. Nothing else changed. |
| `compare.py` | Prints the share copy's choices next to the export's, level by level |
| `frontload_plan.py` | Prints the plan #689's solver picks with front-load + lookahead |
| `solver-689-result.json`, `solver-690-result.json` | Output of #689's and #690's `solve.py` on `export-a.json` |

Personal details removed: `webID` (a local IndexedDB key) is zeroed. Neither payload holds anything
else personal: no `googleFileID` or Drive data, since the context was never signed in.

## What the share copy holds

Only **20 keys**, about 1.9 KB. The client uploads its saved character exactly as saved
(`post_emailed.php` body `{"id": -1, "build": "<characterData JSON>", "version": 121}`), and the
IndexedDB save is identical apart from `emailedBuildID`.

**Pathbuilder omits any field that holds its default value.** `ancestry` and `background` were absent
while they were Human and Barkeep (the new-character defaults). After switching to Acolyte (local
save only), `background: "BACKGROUND_Acolyte"` appeared. In capture B, restricted Con (index 2) made
`backgroundBoostLimitedSelection` disappear, while Acolyte's default Int (index 3) was stored. So
the default is a fixed value, not "the first option". Anything reading a share copy needs
Pathbuilder's defaults table: at least `ancestry` Human, `background` Barkeep, class Fighter,
`backgroundBoostLimitedSelection` 2. Every key may be missing (the repo's model doc
`pathbuilder-clone/docs/03-character-model.md` already says readers must tolerate missing keys).

Ability indexes are `0 Str, 1 Dex, 2 Con, 3 Int, 4 Wis, 5 Cha`.

| Map | Captured value | Matches the choice? | In the export? |
| --- | --- | --- | --- |
| `hashMapAncestryFreeBoostSelections` | `{"0":0,"1":3}` (Str, Int) | yes | yes (`ancestryFree`) |
| `backgroundBoostLimitedSelection` / `getBackgroundBoostFreeSelection` | `5` / `2` (Cha restricted, Con free); B: absent (default 2, Con) / `5` | yes | yes, by order (above) |
| `classKeyAbility` | `5` (Cha) | yes | yes |
| `hashMapAbilityBoosts` | `{"1":[5,2,1,4],"5":[3,5,2,0], ...}`, in click order | yes | yes (`mapLevelledBoosts`, same order) |
| **`hashMapTrainedOnlySkillChoices`** | `{"standardSelection":["Athletics","Society","Medicine","Stealth"],"sourceIntelligenceBoost5":["Crafting"]}` | yes; the Int-boost skill has its own slot, keyed by level | **no** |
| **`hashMapSkillIncreases`** | `{"3":["Diplomacy"],"5":["Athletics"],"7":["Athletics"]}`, with empty lists for the other levels up to 14 | yes | **no** |
| `hashMapFeatSelections` | slot → `PREFIX_Name` (`"Skill Feat 2":"GENERAL_Additional Lore"`) | yes | yes (tuple slot key) |
| **`hashMapFeatExtraSelections`** | `{"Skill Feat 2":"Sailing"}` | yes | **only indirectly**: the Additional Lore tuple's choice is `null`. `lores` lists Sailing at master but doesn't say which feat gave it. |
| **`hashMapSpecialSelections`** | `{"First Implement And Esoterica":{"Select Implement":"Amulet"},"Second Implement":{...:"Lantern"},"Implement Adept":{...:"Lantern"},"General Feat 3":{"Select Skill":"Thievery"}}` | yes, keyed by **feature name**, so a repeated choice isn't ambiguous | the export has the picks in `specials` but not which feature made each one (`... 'Lantern', ..., 'Lantern', ...`) |
| `classOptionalTrainedSkill` | absent (Thaumaturge has no such choice) | n/a | |
| `listCustomLores` | absent (no custom Lore made) | n/a | |

Not tested: `classOptionalTrainedSkill` (Fighter) and `listCustomLores`. Both are listed in the model
doc. The four maps the solver guesses at are confirmed.

## #689's solver on the export

`export-a.json` through #689's `solve.py` (and #690's, which gives the same result), Foundry pf2e pinned
at `909e0d08` as in #689:

- **ambiguous: 45 plans, 2 increase sequences.** Level 7 is forced (Athletics). Levels 3 and 5 can take
  Athletics or Diplomacy in either order.
- **Front-load with lookahead** (and naive front-load) picks **Athletics at 3, Diplomacy at 5, Athletics
  at 7**. The truth is **Diplomacy at 3, Athletics at 5, Athletics at 7**: two of three slots differ, the
  final ranks are the same.
- **Free trained skills also differ.** Front-load puts Athletics, Crafting, *Sailing Lore* and Medicine at
  level 1, then Stealth for the level-5 Int boost. It also lets Additional Lore at 2 hit the overlap rule
  (Sailing already trained), which turns it into a free pick: Society. The truth is Athletics, Society,
  Medicine and Stealth at 1, Additional Lore → Sailing at 2, and Crafting at 5. The plan is legal under
  the model but no player builds it that way. **Suggestion for the solver port:** in the free-pick
  tie-break, don't spend a free pick on a skill or Lore that a later grant in the plan trains (avoid
  manufactured overlaps).
- **Pin gotcha:** with the local Foundry checkout at `a70593f7`, Additional Lore has no rule elements
  (`system.rules: []`), and the export comes out *impossible* (Sailing Lore 2 steps and Stealth 1 step
  unexplained). The bundle must pin one SHA, as #689 already says.
- The export's `specials` order (Amulet, Lantern, Lantern) matches the real implement order, so #689's
  "`specials` order" guess was right here. The share copy doesn't need the guess.

## Could "import by share link" skip the guesses?

**For the level plan, yes.** A share-copy import would read these instead of guessing:

| Guess in #689 | Share copy field |
| --- | --- |
| Skill-increase order | `hashMapSkillIncreases` |
| Which free trained skills came at level 1 and which from Int boosts | `hashMapTrainedOnlySkillChoices` (`standardSelection`, `sourceIntelligenceBoost<L>`, and per-feature keys such as `Dwarf Feat 1a` per the model doc) |
| Restricted vs free background boost | `backgroundBoostLimitedSelection` / `getBackgroundBoostFreeSelection` (the export's order probably already answers this) |
| Repeated class choices by level | `hashMapSpecialSelections`, keyed by the granting feature's name |
| Lore a feat named | `hashMapFeatExtraSelections` |
| Ability boosts by level, feat slots | `hashMapAbilityBoosts`, `hashMapFeatSelections` (the export has these too) |

**Limits, which matter to the map:**

1. **No computed numbers.** The share copy has selections only. Importing from it alone needs the rules
   engine to work out every rank and score, and Pathbuilder's defaults table to fill missing keys. #621
   found the same cost.
2. **Pathbuilder's own names and ids.** Slot keys (`Skill Feat 2`, `Heritage Featversatile heritage`),
   prefixed feat ids (`GENERAL_Additional Lore`) and special names (`First Implement And Esoterica`) have
   to be mapped onto the bundle's slots. That's the same alias work as #686 and #687, on more surfaces.
3. **Two ids from the user** if the import also wants the export's numbers to cross-check: the share id
   (stable, updated by re-sharing) and the export id (a per-browser slot). Fetching works from any origin
   (CORS `*`, no cookie, per #621); `curl` gets a Cloudflare 403.
4. **Not tested**, and shouldn't be on a build we don't own: re-sharing sends only `id` and the build, with
   no edit token. Whether the server checks ownership before overwriting is unknown.

A workable shape is a **hybrid**: import from the export as #689/#690 decided, and if the user also
gives a share link, read its four maps to replace the guessed picks (and drop the "guessed" marks). The
export's numbers then cross-check the share copy's choices. Whether to build that is a decision for the
map, not this capture.

## Reproduce

```sh
D=docs/research/pathbuilder-share-copy-level-plan
python3 -I $D/compare.py $D/share-copy-a.json $D/export-a.json
# solver (needs #689's solve.py and a pf2e checkout at 909e0d08):
git show origin/research/level-plan-backfill:docs/research/level-plan-backfill/solve.py > /tmp/lpb/solve.py
python3 -I $D/frontload_plan.py /tmp/lpb $D/export-a.json <pf2e@909e0d08>/packs/pf2e
```

Capture steps: open `pathbuilder2e.com/app.html` in an isolated context, build the character, Save
(untick "Make a new copy"), Menu > Share Copy of Character, then from the page
`fetch('https://pathbuilder2e.com/app/builds/fetch_emailed.php', {method: 'POST', body: JSON.stringify({id})})`;
Menu > Export JSON, then `fetch('https://pathbuilder2e.com/json.php?id=' + localStorage.prefJsonID)`.
