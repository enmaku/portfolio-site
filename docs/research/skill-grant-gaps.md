# Which skill grants must the rules bundle hand-author? (#690)

Research for [#690](https://github.com/enmaku/portfolio-site/issues/690), map [#639](https://github.com/enmaku/portfolio-site/issues/639). It follows the level-plan backfill research ([#689](https://github.com/enmaku/portfolio-site/issues/689), `docs/research/level-plan-backfill.md`), whose solver it extends.

## Answer

**About 50 grants must be hand-authored.** Foundry pf2e gives them as text only, or its rule element is wrong. They fall into five groups:

- 19 backgrounds whose Lore is named in text only (a terrain Lore, a deity Lore, or one of two named Lores);
- 8 deity grants: the Cleric's and Champion's deity skill, and backgrounds and feats that train a deity skill or Lore;
- 14 feats that train "one skill of your choice", a named Lore, or Additional Lore without a `GrantItem`;
- 13 class features (Animist, Thaumaturgic Expertise and Mastery, Stylish Tricks, Gate Junction, the War of Immortals subclasses, the oracle Lore mystery);
- 2 corrections where Foundry's rule element is wrong (Lizardfolk Lore, and the Tome implement's skills).

The full list is in `skill-grant-gaps/hand-grants.json` and in the table under **Inventory**.

**With them added, every complete export in the corpus has a legal level plan.** Of the 287 exports:

- 222 have a legal plan (#689: 205);
- 62 are unfinished builds with empty picks (#689: 60);
- 1 is impossible: `142926-wizard20`, an old export whose ability scores don't rebuild (#689: 16);
- 2 are unmodelled: the two Dual-Class probe characters, out of the MVP (#689: 6).

All 16 of #689's impossible exports were checked. 13 now have a legal plan, 2 are unfinished, and 1 is unusable. The 4 Animists now solve.

**The house tie-break still holds.** "Front-load with lookahead" gives a legal plan for all 222 (without lookahead, 194).

**Six fixes to the solver's model were needed, not just more data.** The import engine needs them too (section 4):

- rule elements gated on a choice;
- Order Explorer;
- temporary daily skills;
- an Intelligence cap when the boost breakdown is incomplete;
- counting unused skill increases as unfinished;
- confirming that Pathbuilder records the skill gained when Intelligence rises.

**Deity skills don't affect legality.** Treated as free picks, every count stays the same; only ambiguity grows. The editor's own engine still needs them, and #660 keeps Foundry's deities pack out of the bundle, so a hand-authored deity-to-skill table is needed (follow-up 1).

**Foundry has five data errors here**, which the bundle should correct (section 5).

## 1. Method

- Started from #689's solver (`../level-plan-backfill/solve.py`) and its results.
- Scanned the boundary's Foundry items (classes, class features, backgrounds, heritages, ancestry features and feats) for text that trains a skill or Lore without a matching rule element (`skill-grant-gaps/scan.py`, raw output `wip/out/gaps.txt`). There were 63 hits. Each got a hand entry, or was judged covered by the general overlap rule ("or another skill if you were already trained"), or turned out to be only a mention ("you don't need to be trained in Crafting").
- Wrote each real gap into `hand-grants.json`, in a small grant vocabulary (`train`, `choose`, `from: deity.skill`, `additionalLore`, `increase`, `apparitionLores`, `suppress`), keyed by the `<category>:<slug>` content ids of #681.
- Re-ran the solver over all 287 exports after every change and compared statuses, export by export (`compare.py`). Every export whose status changed was traced by hand (`wip/scripts/dbg.py`).
- Two control runs:
  - with deity skills as free picks (`--deity-as-choice`, `results-deity-choice.json`);
  - with no skill pick when Intelligence rises (a throwaway copy of the solver).

**Sources.** Foundry pf2e at commit `909e0d084efa09a58c66da24c75f85d2fcc7ced1` (2026-12-23), pack data under `packs/pf2e/` (ORC/OGL content; the code is Apache-2.0). The book is the primary citation for every entry, per #658. Each entry's `source` field names it. Pathmuncher at the commit #689 read. Archives of Nethys was not used.

**Re-running.**

```
python3 -I docs/research/skill-grant-gaps/solve.py --pf2e <pf2e checkout>/packs/pf2e \
    --fixtures docs/critcrafter/fixtures --out results.json [--deity-as-choice] [--only name,name]
python3 -I docs/research/skill-grant-gaps/summarise.py results.json
python3 -I docs/research/skill-grant-gaps/compare.py <old results.json> <new results.json>
```

## 2. Results per export

| Set | Exports | unique | ambiguous | unfinished | impossible | unmodelled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pathmuncher/root | 9 | 2 | 4 | 2 | 1 | 0 |
| pathmuncher/edge | 23 | 0 | 0 | 23 | 0 | 0 |
| pathmuncher/generated | 229 | 0 | 210 | 19 | 0 | 0 |
| pathbuilder-exports | 26 | 2 | 4 | 18 | 0 | 2 |
| **all** | **287** | **4** | **218** | **62** | **1** | **2** |
| #689, for comparison | 287 | 4 | 201 | 60 | 16 | 6 |

- The increase order is forced only where there are no increases (7 level-1 builds).
- Level-20 builds have 48 to 23,514,624,000 legal increase orders (median 432). 25 of 1,972 increase slots allow just one skill.
- Tie-break legality over the 222:

  | Rule | Without lookahead | With lookahead |
  | --- | ---: | ---: |
  | Front-load | 194 | 222 |
  | Alphabetical | 121 | 222 |
  | Breadth-first | 12 | 222 |

- `results.json` holds every export's status, plan counts and notes.

### What happened to #689's failures

| Export(s) | #689 | Now | What explained it |
| --- | --- | --- | --- |
| `generated/barbarian-05` | impossible (Religion) | ambiguous | aliases: `Battle Ready` heritage and `Tusks` feat now resolve, so their grants count |
| `generated/swashbuckler-05` | impossible (Survival) | ambiguous | the same aliases, plus Stylish Tricks |
| `generated/bard-05` | impossible (Religion) | ambiguous | Noble background: Genealogy or Heraldry Lore |
| `generated/champion-05` | impossible (Religion) | ambiguous | Lizardfolk Lore is Nature **or** Occultism (Foundry always grants Nature), plus the deity skill |
| `generated/investigator-04` | impossible (Survival) | ambiguous | Underworld Investigator: Underworld Lore |
| `generated/oracle-09` | impossible (Thievery) | ambiguous | Hermit background Lore and the oracle Lore mystery |
| `generated/oracle-10` | impossible (Stealth, Thievery) | ambiguous | Free Heart: a second common background's skills |
| `generated/sorcerer-26`, `summoner-06` | impossible (Thievery) | ambiguous | Haunted background: the second skill |
| `generated/summoner-11` | impossible (Society) | ambiguous | Nomad background Lore |
| `generated/thaumaturge-06` | impossible (Thievery) | ambiguous | Thaumaturgic Expertise and Mastery |
| `generated/wizard-18`, `jack-necromancer9` | impossible (1 or 2 skills) | ambiguous | no hand entry: the solver now resolves class features by uuid and reads actor-flag skills (Surki Lore). The exact grant wasn't traced. |
| `generated/witch-06`, `pathbuilder-exports/many-pets-oracle` | impossible (plus unused picks) | unfinished | the unexplained skill now has a source; the empty picks remain |
| `142926-wizard20` | impossible | impossible | old export: no levelled boosts, no background boosts, scores don't rebuild; 13 rank steps unexplained. Not a usable plan source. |
| 4 Animists | unmodelled | ambiguous | the Nature-or-Occultism class choice; apparition Lores are daily, so not plan picks |
| `lithrei-woeborn`, `taraan-skyseeker` | unmodelled | unmodelled | Dual-Class, out of the MVP (#674) |

### Unfinished, and why the count moved from 60 to 62

- **Moved out (now legal): 6 exports.**
  - `generated/druid-02`, `druid-05`: Order Explorer, section 4.
  - `generated/oracle-01`: Automaton Lore's optional enhancement had been counted as a grant.
  - `generated/thaumaturge-08`, `thaumaturge-09`: the Tome's daily skills.
  - `345816-guardian3`: the Intelligence cap.
- **Moved in, correctly: 8 exports.**
  - `generated/investigator-02`, `ranger-02`, `sorcerer-17`, `witch-07`: Half Moon Sarangay trains two Lores of the player's choice, and none of these exports names them.
  - `generated/sorcerer-28` (Occult Evolution) and `witch-10` (Avowed Insight): the skill or Lore pick is empty.
  - `generated/witch-06` and `many-pets-oracle`: from impossible, as above.

  #689 called the first six legal only because it didn't know these grants existed. Pathbuilder may not offer these picks, or the builder left them empty. The export can't tell which.
- **The rest:**
  - all 23 Pathmuncher `edge/` builds;
  - 18 of our 26 probe characters, which were built quickly with skills unfilled;
  - 16 generated builds with Additional Lore and no Lore, or skill increases left unspent;
  - the real players' exports `422753-fighter5` and `477013-fighter4-archer`.

**"Unfinished" includes unspent skill increases.** A level 3 character with no expert skill has spent its level 3 increase on training a new skill, or not at all.

## 3. Inventory of hand-authored skill grants

Content ids are `<category>:<slug>` (#681), with the category taken from Foundry's pack folder. "Foundry today" says what the pack data does. The machine-readable copy is `skill-grant-gaps/hand-grants.json`. Gate junction skills are a separate small table there (`gateJunctions`).

| Content id | Source | Level | What the rules grant | Foundry today |
| --- | --- | ---: | --- | --- |
| `classes:animist` | War of Immortals | 1 | one of nature / occultism | trainedSkills lists Religion only; the Nature-or-Occultism choice is only in the class journal page. |
| `class-features:apparition-attunement` | War of Immortals | 1 | apparition Lores (daily, not plan picks) | none: apparitions name their Lores in text ("Apparition Skills"); the rank rule is not in Foundry at all. Ranks from War of Immortals, "Reading an apparition entry" (trained, expert at 8th, master at 16th); counts from Third and Fourth Apparition. Attunement is daily, so the Lores are not plan picks. |
| `class-features:deity-cleric` | Player Core | 1 | the deity's skill | deity ChoiceSet + GrantItem; the deity item has system.skill, but nothing sets the rank. |
| `class-features:deity-champion` | Player Core 2 | 1 | the deity's skill | as Deity (Cleric). |
| `class-features:thaumaturgic-expertise` | Dark Archive (Remastered) | 9 | extra increase: arcana / nature / occultism / religion | none. |
| `class-features:thaumaturgic-mastery` | Dark Archive (Remastered) | 17 | extra increase: arcana / nature / occultism / religion | none. |
| `class-features:stylish-tricks` | Player Core 2 | 3 | extra increase: acrobatics / style skill at 3, 7, 15 | none. |
| `class-features:gate-junction` | Rage of Elements | 5 | the gate's junction skill, at the junction's level | junction-type ChoiceSet only; the skill is in each gate's text. Taken at Gate's Threshold (5, 9, 13, 17). Pathbuilder lists the junction's skill feat as an Awarded Feat at the threshold level, which dates the junction. |
| `class-features:lore` | Player Core 2 | 1 | one Lore of your choice | Occultism has a rule element; the "one Lore skill of your choice" has none. |
| `class-features:avenger` | War of Immortals | 1 | trained: stealth; the deity's skill; 3 free skills | Intimidation and Religion have rule elements. Replaces the rogue's starting skills (3 + Int instead of 7 + Int). |
| `class-features:bloodrager` | War of Immortals | 1 | trained: athletics; trained: medicine; 2 free skills | none for the skills. Replaces the sorcerer's starting skills. |
| `class-features:vindicator` | War of Immortals | 1 | removes nature | Religion has a rule element; dropping the ranger's Nature is text only. "Trained in Religion instead of Nature". |
| `class-features:warrior-of-legend` | War of Immortals | 1 | trained: acrobatics; trained: athletics | none. "Both Acrobatics and Athletics, rather than one or the other" (fighter class choice). |
| `backgrounds:animal-whisperer` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:bandit` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:courier` | Player Core 2 | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:emissary` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:hermit` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:nomad` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:refugee` | Player Core 2 | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:scavenger` | Player Core 2 | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:scout` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:street-urchin` | Player Core | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:tax-collector` | Player Core 2 | 1 | one Lore of your choice | the core skill is in trainedSkills; the Lore is named by the player in text only. |
| `backgrounds:guard` | Player Core | 1 | one of Legal Lore / Warfare Lore | trainedSkills.lore is empty; the two Lores are named in text. |
| `backgrounds:noble` | Player Core | 1 | one of Genealogy Lore / Heraldry Lore | trainedSkills.lore is empty; the two Lores are named in text. |
| `backgrounds:squire` | Player Core 2 | 1 | one of Heraldry Lore / Warfare Lore | trainedSkills.lore is empty; the two Lores are named in text. |
| `backgrounds:blessed` | Player Core 2 | 1 | a Lore named for the deity | trainedSkills.lore is empty; a Lore named after the deity (or cult). |
| `backgrounds:cultist` | Player Core | 1 | a Lore named for the deity | trainedSkills.lore is empty; a Lore named after the deity (or cult). |
| `backgrounds:pilgrim` | Player Core 2 | 1 | a Lore named for the deity | trainedSkills.lore is empty; a Lore named after the deity (or cult). |
| `backgrounds:raised-by-belief` | Player Core | 1 | the deity's skill; a Lore named for the deity | Assurance is in system.items (its skill is the deity's); no skill or Lore data. |
| `backgrounds:haunted` | Player Core 2 | 1 | one skill of your choice | Occultism is in trainedSkills; the second skill is "determined by the GM". |
| `feats:arcane-evolution` | Player Core 2 | 4 | one skill of your choice | none. |
| `feats:occult-evolution` | Player Core 2 | 4 | one skill of your choice | none. |
| `feats:underworld-investigator` | Player Core 2 | 1 | trained: Underworld Lore | none. |
| `feats:investigator-dedication` | Player Core 2 | 2 | one skill of your choice | Society has a rule element; "another skill of your choice" has none. |
| `feats:rogue-dedication` | Player Core | 2 | one skill of your choice | Stealth-or-Thievery ChoiceSet; "plus one skill of your choice" has none. |
| `feats:champion-dedication` | Player Core 2 | 2 | the deity's skill | Religion has a rule element; the deity's skill has none. |
| `feats:gladiator-dedication` | Player Core 2 | 2 | Additional Lore: Gladiatorial | none (no GrantItem for Additional Lore). |
| `feats:viking-dedication` | Player Core 2 | 2 | Additional Lore: Sailing; Additional Lore: Warfare | none (no GrantItem for Additional Lore). |
| `feats:hellspawn` | Player Core | 1 | trained: Legal Lore | Deception has a rule element; Legal Lore has none. |
| `feats:progenitor-lore` | Dark Archive (Remastered) | 1 | one Lore of your choice | Deception and Occultism have rule elements; the ancestry Lore has none. |
| `feats:avowed-insight` | Lost Omens Tian Xia Character Guide | 1 | one Lore of your choice | none. |
| `feats:spiritual-echo` | Lost Omens Tian Xia Character Guide | 9 | one Lore of your choice | none. |
| `feats:free-heart` | Lost Omens Shining Kingdoms | 1 | a second common background's skills | none. The second background's skills; Pathbuilder exports only its skill feat (as a level-1 Skill Feat), not its name. |
| `heritages:half-moon-sarangay` | Lost Omens Tian Xia Character Guide | 1 | one Lore of your choice; one Lore of your choice | none. |
| `heritages:respite-of-a-thousand-roofs` | Lost Omens Tian Xia Character Guide | 1 | trained: Cooking Lore | Crafting has a rule element; Cooking Lore has none. |
| `heritages:born-of-item` | Lost Omens Tian Xia Character Guide | 1 | one Lore of your choice | none. |
| `feats:lizardfolk-lore` | Player Core 2 | 1 | one of nature / occultism | rule element always upgrades Nature; the text says Nature or Occultism. Replaces: `system.skills.nature.rank` |
| `class-features:initiate-benefit-tome` | Dark Archive (remastered in Player Core 2) | 1 | (none) | rule elements raise two chosen skills (adept and paragon benefits too). Replaces: `system.skills.{item|flags.system.rulesSelections.firstTomeSkill}.rank`, `system.skills.{item|flags.system.rulesSelections.secondTomeSkill}.rank` The skills are picked during daily preparations and are temporary ('you can't use them as a prerequisite for a skill increase'), so they are not level-plan picks, like apparition Lores. |

**Overlap rule (not in the table).** Many grants say "trained in X; if you would already be trained, a skill of your choice instead". Examples: class dedications, Beast Trainer, Ant Kholo, Sweetbreath Kholo, Roaming Minotaur. The solver applies this rule to every fixed training, so these need no hand entry, just one rule in the engine.

## 4. Modelling rules the import engine needs

Each of these changed results. Each is in `solve.py`.

1. **Rule elements gated on a choice.** Some Foundry rule elements apply only when a choice was made: `predicate: ["marshal-skill:diplomacy-trained"]`, Automaton Lore's `enhancement:…`, Brevic Noble's lineage, Hold Mark, Fey Ascension. #689 applied them unconditionally, granting every branch. Now:
   - "pick X or Y" rules become one choice (Marshal, Captivator, Guerrilla Dedications);
   - `feat:` and `feature:` conditions are checked against the export's feats and specials;
   - other conditions the export can't settle are skipped, with a `conditional-skipped` note.

   In this corpus, only Automaton Lore and the Tome were affected.
2. **Pathbuilder writes feature names in a different word order.** It writes "Tome Adept Benefit" for Foundry's `adept-benefit-tome`, so names are compared as word sets.
3. **Order Explorer.** Only the druid's own order trains its skill: the feat says "You don't gain any other benefits of the order". Specials list every order and don't say which is the druid's own, so the order skills become one "one of these sets" grant.
4. **Temporary skills are not plan picks.** The Tome implement's skills are chosen during daily preparations ("you can't use them as a prerequisite for a skill increase"), like Animist apparition Lores. Pathbuilder leaves them out of `proficiencies`: both Tome builds solve only with them removed.
5. **Intelligence cap.** When the boost breakdown doesn't rebuild the final scores (7 exports, for example a custom heritage with no recorded ancestry or background boosts), Intelligence at each level is capped at its final value, since it never falls.
6. **Pathbuilder records the skill gained when Intelligence rises.** With those picks removed, 229 exports become impossible, so the import must keep them.

## 5. Foundry data errors found

These are Foundry pack errors, not Pathbuilder bugs. The bundle should correct them, since Foundry tags are otherwise taken as shipped (map Notes).

| Item | Error | Effect |
| --- | --- | --- |
| Lizardfolk Lore (Player Core 2) | the rule element always upgrades Nature; the text says Nature **or** Occultism | wrong skill for anyone choosing Occultism (`generated/champion-05`) |
| Cultivation Order, Spore Order | the Order Explorer predicate checks `order-explorer:leaf-order`, copied from Leaf Order | Foundry drops the skill for the wrong druids |
| Marshal Dedication | choice value `imtimidation-trained` (typo) doesn't match the predicate `marshal-skill:intimidation-trained` | Foundry never grants Intimidation from this choice |
| Operatic Adventurer | rank formula `match(when(gte(level,1),3), when(gte(level,15),4))` takes the first true branch | never reaches legendary at 15 |
| Gladiator background | Lore spelled `Gladatorial Lore` | Lore name mismatch (alias below) |

## 6. Aliases

`skill-grant-gaps/aliases.json` holds the proposals as a plain name-to-id list, because the alias-table format isn't settled (#681).

**Already applied in the run:**
- `Raised by Belief [PlaceHolder]` → `backgrounds:raised-by-belief`.
- `Academic (Nature)` → `backgrounds:magaambya-academic` with Nature chosen. It's legacy and out of the boundary, so it imports as an Unsupported entry.
- Heritage rule: try `<name> <Ancestry>` (`Battle Ready` → `battle-ready-orc`, `Ancient-Blooded` → `ancient-blooded-dwarf`).
- Feat rule: try `<name> (<Ancestry>)`, then `<name> (<Class>)`. This covers Tusks, Trample, Irrepressible, Tumble Behind, the companion feats and others (#686).
- Lore: `Gladatorial Lore` → Gladiatorial.

**Still unmatched.** None of these changes a skill result:

| Pathbuilder name | Exports | Proposed |
| --- | ---: | --- |
| `Major Lesson I` | 9 | `feats:major-lesson` (Pathbuilder numbers the slots) |
| `Harbinger's Claw` | 7 | `feats:harbingers-caw` (Pathbuilder's typo) |
| `Void Siphon[Reaction]` | 1 | `feats:void-siphon`: strip a bracketed suffix |
| `Impeccable Crafter` | 1 | `feats:impeccable-crafting` |
| `Counterspell`, `Eschew Materials`, `Scroll Savant`, `Improved Communal Healing` | 13 | legacy feats with no remaster entry: Unsupported entries |
| `Aasimar`, `Tiefling` | 9 | legacy versatile heritages (remastered as Nephilim lineages): Unsupported, or an owner call |
| `Custom Mixed Heritage` | 4 | Pathbuilder's custom heritage: Unsupported entry |
| `Deny Calamity`, `Wild Steed`, `Steadfast Steed`, `Dwarven Hold Education`, `Lightning Surgeon Dedication`, `Astrology`, `Reincarnation Feat` | 12 | not found in Foundry under any close name: check by hand |

## 7. What the user re-enters (owner ruling on #689)

The owner ruled on #689 that where no legal model reproduces the export, only the failing part is re-entered, and the rest of the import stands.

| Export | Re-entered |
| --- | --- |
| `142926-wizard20` | the ability boosts (the breakdown doesn't rebuild the scores) and the whole skill plan |
| 62 unfinished | nothing re-entered; the empty picks stay empty and are listed |
| 7 exports whose boosts don't rebuild (`142926-wizard20`, `345816-guardian3`, `edge/cleric-03`, `generated/barbarian-05`, `cleric-03`, `exemplar-05`, `ranger-02`) | the ability boosts. Their skill plans still solve, using the Intelligence cap. |
| 2 Dual-Class | the second class imports as Unsupported entries (#674) |

## 8. Open questions for the owner

1. Should the bundle correct Foundry's data errors (section 5) in its own data, with a note, or report them upstream and wait?
2. Should `Aasimar` and `Tiefling` (legacy versatile heritages) import as Unsupported entries, or map to a remaster Nephilim lineage?
3. Half Moon Sarangay, Occult Evolution and Avowed Insight picks never appear in these exports. They're listed as empty picks. Is that right, or should a capture first check whether Pathbuilder offers them?

## 9. Follow-up work

1. **Hand-author a deity-to-skill and deity-to-Lore table** for the bundle, from the books, since #660 keeps Foundry's deities pack out. Legality doesn't need it, but the editor does.
2. **Move `hand-grants.json` into the rules bundle's hand-authored layer**, together with the `suppress` corrections and the general overlap rule, once the bundle format exists.
3. **Port the solver's six modelling rules into the import** (section 4), with `results.json` as goldens. This goes with the map's existing "port the solver" item.
4. **Settle the still-unmatched names** in section 6 alongside #686 and #687.
5. **Report the Foundry errors upstream** (optional; section 5).

## 10. Limits of this run

- The inventory is driven by the boundary scan plus the corpus. A text grant phrased in a way the scan's patterns miss, and used by no export, could still be missing.
- "Choose X or Y: trained, or expert if already trained" (Marshal, Captivator, Guerrilla) is modelled as a trained pick only. No export uses these.
- Conditional rule elements the export can't settle (Brevic Noble lineage, Hold Mark, Fey Ascension, Shieldmarshal, Zephyr Guard) are skipped, not modelled. No export uses them.
- Skill Junction is dated by the junction feat's Awarded Feat level, or assumed at 5 when that is missing.
- Lore names are matched loosely (same first five letters).
- The unusable `142926-wizard20` wasn't traced further.
