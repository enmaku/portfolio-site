# Can an import backfill a level-by-level plan from a Pathbuilder export?

Research for [#689](https://github.com/enmaku/portfolio-site/issues/689) (map
[#639](https://github.com/enmaku/portfolio-site/issues/639)). Investigation only: no app code changed.
The solver and its raw output are in [`level-plan-backfill/`](level-plan-backfill/).

## Answer

**Yes, a legal plan can be rebuilt for almost every complete export, but the levels of skill increases
are almost never forced. They are a guess, and the guess can't be checked against the export.**

- Of 287 exports (261 Pathmuncher, 26 of ours), the solver found a legal plan for **205**: 4 with exactly
  one plan and 201 with several. **60** are unfinished builds (picks left empty in Pathbuilder: all 23
  `edge/` builds, most of our throwaway probe characters, and generated builds that took Additional Lore
  without naming a Lore). **16** have no legal plan under the model, and **6** were not modelled (4
  Animist, 2 Dual-Class).
- **Skill increases are where the guessing is.** Among the 205 solved exports, the increase order is
  forced only when there are no increases at all (7 builds, all level 1). A level-5 Dwarf Fighter with
  expert Athletics and Intimidation already has 2 legal orders. Level-20 builds have between 48 and
  23,514,624,000 legal increase sequences (median 432). Only **22 of 1,828** level-20 increase slots have
  a single legal skill.
- The **final ranks and the slots themselves are forced**; only the order is open. In a typical generated
  level-20 build, every increase slot offers the same 3 skills (the ones raised to legendary), and the
  solver only has to decide which goes first.
- **Recommended guess: "front-load with lookahead".** At each increase, raise the skill with the most
  steps left to its final rank (then the highest final rank, then by name), choosing only among moves
  that can still reach the export's final ranks. With lookahead it gives a legal plan for all 205 solved
  exports by construction. Even without lookahead it is legal for 182 of 205, against 113 for alphabetical
  order and 10 for "everything to expert first".
- **The other inferred choices are mostly forced.** Background boosts: 200 of 287 forced, 21 ambiguous
  (both boosts are allowed as the restricted one), and **51 rules-illegal** (the same attribute boosted
  twice by the background). Class choices in `specials`: 4,605 of 4,874 class-feature lines get their
  level from the class table or the parent feature; 269 are picks from a repeated choice (Thaumaturge
  implement benefits, Magus studious spells, Kineticist junctions, Animist apparitions) whose level
  is ambiguous. Awarded feats: 561 of 619 come from a fixed grant and need no slot of their own; 22 are
  named only in a granter's text (a choice); 36 have no granter found.
- **Prior art does not help.** Pathmuncher writes each skill's final rank straight onto the Foundry actor
  and never places increases (section 7). Foundry pf2e has no per-level skill record either.
- **A Pathbuilder "Share Copy" would be ground truth.** Pathbuilder's own saved character has
  `hashMapSkillIncreases` (`{level: [skillName, ...]}`) and `hashMapTrainedOnlySkillChoices` (section 8).
  No captured payload exists in this repo, so this is unconfirmed.

## 1. Method

1. **Rank sources from the rules.** For each export the solver ([`solve.py`](level-plan-backfill/solve.py))
   builds a list of events in level order, each one rule-given:
   - the class's fixed trained skills and its count of free trained skills plus the Intelligence
     modifier at level 1 (Foundry `classes/*.json` `system.trainedSkills`);
   - the class's skill-increase levels (`system.skillIncreaseLevels`);
   - rule elements that set `system.skills.<skill>.rank` on the class, its features (from the class's
     `system.items` table at their level), subclass features named in `specials`, the background,
     the heritage and every feat at its exported level, following `GrantItem` (one level deep),
     `ChoiceSet` options and level-scaled ranks (`ternary(gte(@actor.level,5),2,1)`, Additional Lore's
     `match(when(...))`);
   - the background's skill and Lore (`system.trainedSkills`), with the export's parenthesised choice
     (`Scholar (Arcana)`);
   - one extra trained skill each time the Intelligence modifier rises, rebuilt from
     `abilities.breakdown` (`mapLevelledBoosts`, with the +1 partial boost from 18);
   - the overlap rule: a fixed training in a skill already trained becomes a free pick.
2. **Hand-authored gaps.** Foundry gives these as text only, so the solver adds them by hand:
   Thaumaturgic Expertise and Mastery (an extra increase at 9 and 17 for Arcana, Nature, Occultism or
   Religion), Stylish Tricks (an extra increase at 3, 7 and 15 for Acrobatics or the style's skill),
   Kineticist Skill Junction (trains the gate's skill; assumed at 5, the export doesn't say which junction
   level), the Lore a background gets from an Additional Lore in its `system.items` (Returned), and a
   feat named "X Lore" that trains the export's "X" Lore with no rule element (Bardic Lore). Cleric and
   Champion get one free pick for the deity's skill, because the deities pack was not read.
3. **Count plans.** A forward dynamic program runs over the events. The state is the rank of every skill
   and Lore the export has trained, capped at the final rank. Gates: an increase can reach expert from
   level 2, master from 7 and legendary from 15 (Player Core). The plan count is the number of ways to
   fill every choice; free picks at one level count as a set. A backward pass marks the states that can
   still finish, which gives the legal options of every slot. A second count projects plans onto the
   increase slots only (the "increase sequences" figure): every other pick is treated as "some legal pick
   exists".
4. **Classify.** `unique` (one plan), `ambiguous` (more), `unfinished` (legal only if some picks stay
   empty, with no rank unexplained), `impossible` (some rank has no source: the relaxed program reports
   the smallest number of unexplained rank steps), `unmodelled`.
5. **Tie-break rules.** Each rule is run greedily twice: naive (only the current level's legality) and with
   lookahead (only moves the backward pass marked finishable).

Secondary questions are in [`secondary.py`](level-plan-backfill/secondary.py). Re-run, from the repo root,
with a `foundryvtt/pf2e` checkout (sparse: `classes`, `backgrounds`, `feats`, `class-features`,
`heritages`, `ancestries`, `ancestry-features`):

```sh
python3 -I docs/research/level-plan-backfill/solve.py --pf2e <pf2e>/packs/pf2e \
  --fixtures docs/critcrafter/fixtures --out results.json      # about 25 minutes
python3 -I docs/research/level-plan-backfill/summarise.py results.json
python3 -I docs/research/level-plan-backfill/secondary.py --pf2e <pf2e>/packs/pf2e \
  --fixtures docs/critcrafter/fixtures
```

## 2. Sources

- **Foundry pf2e** pack data at `909e0d084efa09a58c66da24c75f85d2fcc7ced1` (2026-12-23): class trained
  skills and increase levels, background skills and boosts, feature and feat rule elements, and the
  feature texts the hand-authored rules come from (`thaumaturgic-expertise.json`,
  `thaumaturgic-mastery.json`, `stylish-tricks.json`, `gate-junction.json`, the six `*-gate.json`,
  `backgrounds/returned.json`). Paizo content, ORC/OGL tagged per entry. (Research #683 pinned
  `a70593f7`; the class tables below did not differ in spot checks, but a production bundle should pin one
  SHA.)
- **Player Core** for the rank gates (expert 2+, master 7+, legendary 15+ through skill increases), the
  overlap rule, and the extra trained skill when the Intelligence modifier rises.
- **Pathmuncher** `src/app/Pathmuncher.js` at `0a049efc` (the commit the fixtures came from).
- **Pathbuilder's saved-character model**: `pathbuilder-records/docs/03-character-model.md` on
  `research/pathbuilder-probe-captures` (from reading Pathbuilder's bundle, not a capture).
- Archives of Nethys was not used.

### Class skill tables (Foundry, remaster)

| Class | Fixed trained | Free trained (+ Int) | Skill increases |
| --- | --- | ---: | --- |
| Rogue | Stealth | 7 | every level 2 to 20 (19) |
| Investigator | Society | 4 | every level 2 to 20 (19) |
| Bard | Occultism, Performance | 4 | odd levels 3 to 19 (9) |
| Monk | none | 4 | 3 to 19 |
| Ranger | Survival | 4 | 3 to 19 |
| Swashbuckler | Acrobatics | 4 | 3 to 19, plus Stylish Tricks at 3, 7, 15 |
| Thaumaturge | Arcana, Nature, Occultism, Religion; Esoteric Lore (scales to legendary) | 3 | 3 to 19, plus 9 and 17 (restricted) |
| Alchemist, Inventor, Runesmith | Crafting | 3 (Runesmith 2) | 3 to 19 |
| Barbarian, Guardian | Athletics | 3 | 3 to 19 |
| Fighter | Acrobatics or Athletics (class `ChoiceSet`) | 3 | 3 to 19 |
| Gunslinger, Summoner, Witch | none (subclass features add them) | 3 | 3 to 19 |
| Kineticist | Nature | 3 | 3 to 19 |
| Oracle | Religion | 3 | 3 to 19 |
| Psychic | Occultism | 3 | 3 to 19 |
| Exemplar | Religion | 3 | 3 to 19 |
| Animist, Champion, Cleric | Religion | 2 | 3 to 19 |
| Commander | Society | 2 | 3 to 19 |
| Druid | Nature | 2 | 3 to 19 |
| Magus, Wizard | Arcana | 2 | 3 to 19 |
| Necromancer | Occultism | 2 | 3 to 19 |
| Sorcerer | none (bloodline features add two) | 2 | 3 to 19 |

Subclasses add skills through their features' rule elements (bloodlines two, orders, rackets, muses,
ways, eidolons one or two). Rank-changing feats seen in the corpus: Skill Training (its choice is in the
export tuple), Additional Lore and every ancestry "X Lore" feat that grants it (trained, then expert at 3,
master at 7, legendary at 15), Skilled Human (trained, expert at 5), Natural Skill, dedications (Bard,
Rogue, Cleric, ...), Expert/Master/Legendary Overdrive (Crafting), Ancestral Longevity. The solver found no rule element
that changes a gate; feat texts were not searched for one.

## 3. Results per export

| Set | Exports | unique | ambiguous | unfinished | impossible | unmodelled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pathmuncher root | 9 | 2 | 2 | 3 | 2 | 0 |
| Pathmuncher `edge/` | 23 | 0 | 0 | 23 | 0 | 0 |
| Pathmuncher `generated/` | 229 | 0 | 195 | 17 | 13 | 4 |
| `pathbuilder-exports/` | 26 | 2 | 4 | 17 | 1 | 2 |
| **All** | **287** | **4** | **201** | **60** | **16** | **6** |

Per-export rows, with plan counts, the legal options of every increase slot and each tie-break's
result: [`results.json`](level-plan-backfill/results.json).

**How much is forced (the 205 solved).**

| Measure | Value |
| --- | --- |
| Exports with one increase sequence | 7, all level 1 with no increases |
| Low-level examples | Dwarf Fighter 5: 2 sequences (Athletics and Intimidation at 3 and 5, either order); Magus 9: 4; Sorcerer 12: 24 |
| Level-20 builds (193): increase sequences | min 48, median 432, max 23,514,624,000 (Rogue, 19 increases) |
| Level-20 increase slots with one legal skill | 22 of 1,828 |
| Level-20 increase levels by number of legal skills | 3 skills: 1,589; 4: 55; 6: 36; 7: 78; 9: 6; 2: 11; 1: 22 (a level with two increases counts once) |
| Full plans (all picks, not just increases) | 1 to 1.4 × 10^14 (Rogue 01) |

The 3-skill pattern is the generated builds: Pathmuncher's generator raises three skills to legendary,
so each slot can take any of the three as long as the gates hold.

**Unfinished (60).** Legal once some picks are left empty. All 23 `edge/` builds (skills never assigned,
by design), 17 of our 26 probe exports (throwaway characters with unassigned increases), and 17
generated builds: 8 of them took Additional Lore but the export has no Lore for it (an empty choice
exports as nothing, or as a Lore called `None`), the rest leave 1 pick spare, which can also mean the
model over-supplies a pick (an overlap Pathbuilder doesn't replace).

**Impossible (16).**

| Export | Unexplained | Likely cause |
| --- | --- | --- |
| `142926-wizard20` | 14 rank steps | Old export: no levelled boosts, no background boosts, scores don't rebuild; firearm and "Dwarven sub culture" Lores at high ranks. Not a usable plan source. |
| `jack-necromancer9` | 2 (Society, Stealth trained) | Unmodelled source (ABP build; not traced) |
| `generated/oracle-10` | 2 trained | Unmodelled source |
| 13 others (`barbarian-05`, `bard-05`, `champion-05`, `investigator-04`, `oracle-09`, `sorcerer-26`, `summoner-06`, `summoner-11`, `swashbuckler-05`, `thaumaturge-06`, `witch-06`, `wizard-18`, `many-pets-oracle`) | 1 trained skill each | Unmodelled source: a text-only grant (background or feat), the deity's skill (Champion), or a background Pathbuilder names differently from Foundry (`Academic (Nature)`) |

None of the 16 was traced to a Pathbuilder bug. Each needs one look by hand; most will become solvable
once the rules bundle hand-authors its text-only skill grants (follow-up 1).

**Unmodelled (6).** 4 Animist (apparitions grant skills and Lores in text only; with them left out the
search also explodes), 2 Dual-Class (out of the MVP; the second class imports as Unsupported entries).

## 4. Tie-break rules

Nothing in the export records the levels the player really chose, so no rule can be checked against
the truth. The rules are judged by whether they give a legal plan and whether the plan looks like one a
player would make.

| Rule | Naive (no lookahead) legal | With lookahead | What it looks like |
| --- | ---: | ---: | --- |
| **Front-load**: most steps left first, then highest final rank, then name | **182 / 205** | 205 / 205 | Spreads increases across the top skills in turn (Deception, Religion, Stealth, Deception, ...), each reaching master at 7 and legendary at 15 as early as allowed. Reads like a deliberate build. |
| Breadth-first: lowest current rank first | 10 / 205 | 205 / 205 | Trains and raises side skills early, then runs out of increases for the top skills. Fails without lookahead. |
| Alphabetical: first legal skill by name | 113 / 205 | 205 / 205 | Arbitrary: Acrobatics hogs early slots. |

With lookahead, front-load and breadth-first give the same increases in 188 of 205 exports and differ
in 103 of 1,845 slots: the lookahead removes most of the difference. Free trained picks use the same
idea: level-1 picks take the skills with the highest final rank, later Intelligence picks take what is
left.

## 5. Recommended algorithm

1. **Build the events** from the rules bundle, as in section 1: class table, background, heritage, class
   features at their table level, subclass features from `specials`, feats at their exported level, the
   Intelligence timeline from `abilities.breakdown`, increases at the class's levels plus restricted
   extra increases. Awarded feats that a granter's `GrantItem` already gives are not counted twice.
2. **Forward pass** over the events. The state is the rank vector, capped at the export's final ranks.
   Keep only states that can still reach the final ranks (backward pass). For a level-20 Rogue this is
   about 7 seconds in Python; a budget on the state count with a fallback to naive front-load (legal 89%
   of the time) keeps the browser safe.
3. **No complete plan?** Run the relaxed pass (picks may stay empty, ranks may fall short) and take the
   smallest shortfall. Shortfall 0: import as **unfinished**, leave the empty slots empty and list them in
   Needs attention. Shortfall above 0: the export is **rules-illegal or uses something unmodelled**: place
   what can be placed and keep the unexplained ranks as reported differences (owner ruling: a
   rules-illegal export is reported, not trusted).
4. **Pick one plan** with front-load plus lookahead. Store every pick by slot (#657, #681) with its
   imported mark.

## 6. What the import screen should show for inferred slots

- Every pick the export did not record gets an **inferred** mark, separate from the **imported** mark for
  picks the export names (feats, Skill Training choices, ability boosts by level). Skill increases,
  free trained picks, the restricted background boost when ambiguous, and the levels of repeated class
  choices are inferred.
- The import-differences list gets **one line** for the whole group, not one per slot: "Pathbuilder
  doesn't record when each skill was raised. CritCrafter placed the increases; the final ranks match."
  Per-slot lines would be noise: a level-20 build has 9 to 19 of them, nearly all guessed.
- In the planner, inferred rows look like imported rows plus the inferred mark. Changing one clears its
  mark. A slot that had only one legal skill (22 of 1,828 at level 20) can keep the plain imported mark;
  that is a nicety, not needed for the MVP.
- Unfinished imports show their empty slots in Needs attention, like any unfilled level-up choice (#664).
- Final ranks the solver can't explain appear on the import-differences list as an unexplained rank per
  skill, never as an invented source.

## 7. Prior art: Pathmuncher

`Pathmuncher.#setSkills` sets `system.skills.<skill>.rank` to the export's final rank (`proficiencies[skill] / 2`)
for the 16 core skills; when called with `removeSpecials`, a skill named in `specials` (a class feature
grants it) is set to 0 first so the granting feature supplies it. Lores become one `lore` item each at the
final rank (`#generateLores`). For skill `ChoiceSet`s the build doesn't answer,
`#skillChoiceFromProficiencies` picks the one offered skill the build has trained, or any trained one if
the choice only trains. It never places skill increases by level: Foundry's actor has no per-level
skill record, so it doesn't need to. CritCrafter does need one (selections by slot), so it can't copy
this. The `specials` trick is reusable: Pathbuilder lists the skill a class choice picked as a bare
`specials` entry (`Acrobatics`, `Deity Skill`, `Empiricism Selected Skill: Arcana`), which answers some
choice slots.

## 8. The Share Copy payload

No captured `fetch_emailed.php` payload is on any branch of this repo (searched all `origin/*`
branches for `hashMapSkillIncreases`); #621's comments were not re-read for this ticket. Pathbuilder's
saved character, per `pathbuilder-records/docs/03-character-model.md`, holds:

- `hashMapSkillIncreases`: `{level: [skillName, ...]}`: the increases by level, exactly what is guessed here;
- `hashMapTrainedOnlySkillChoices`: `{slot: [skillName, ...]}`: free trained picks by slot;
- `hashMapAbilityBoosts`, `hashMapAncestryFreeBoostSelections`, and a background free-boost selection;
- `classOptionalTrainedSkill` (the Fighter's Acrobatics or Athletics), `listCustomLores`.

Since the share copy returns raw saved selections (`characterData`), it most likely carries these maps.
A capture would settle it. It should be one share copy of a character at level 7 or more with: two or
more increases put into a known non-front-load order; an Intelligence boost at 5; a background whose two
boosts could both be the restricted one; Additional Lore with a named Lore; and a Skill Training. Compare
its maps with the same character's `json.php` export. If they match, an "import by share link" route
could skip the guess entirely.

## 9. Other inferred choices

| Choice | Forced | Ambiguous | Illegal or broken | Not modelled |
| --- | ---: | ---: | ---: | ---: |
| Background restricted vs free boost | 200 | 21 (both boosts allowed as restricted) | 51 same attribute twice; 10 with 0, 1 or 3 boosts | 5 (background name not in Foundry) |
| Boost breakdown rebuilds final scores | 241, plus 39 that rebuild but have unfilled boost levels | | 7 don't rebuild | |
| Class choice levels (`specials` lines that are class features) | 4,120 class table + 464 subclass or option (parent feature's level) + 21 Arcane Thesis (level 1) | 269 options of repeated choices | | 1,893 lines that are not features (senses, skill names, labels, spells) |
| Awarded Feat | 561 fixed grants, no slot of their own | 22 named only in a granter's text (a choice slot of the granter) | | 36 no granter found |

- **Background boosts.** Foundry gives each background two boost groups: one restricted pair and one free.
  Ambiguous ones (both exported boosts are in the restricted pair) are harmless: the scores are the same
  either way. Rule: call the first exported boost that fits the restricted pair the restricted one.
  **Rules-illegal: 51 exports boost the same attribute twice from their background** (46 generated,
  5 edge; for example `generated/alchemist-04`, Guard, `["Str","Str"]`), and Pathbuilder applies both.
  Three of those (`barbarian-05`, `exemplar-05`, `ranger-02`) are the only other score mismatches: the
  double boost lifts Strength past 18 at level 1 and Pathbuilder then applies the +1 partial boost at
  level 1. Six generated exports list 3 background boosts or 1.
- **Score rebuild.** The breakdown rebuilds the final scores in 280 of 287. Only two exports have an empty
  `mapLevelledBoosts` with scores that still show boosts (`142926-wizard20`, `edge/cleric-03`); the other
  39 empty or short ones are unfinished builds whose scores match. Mismatches: the three above,
  `generated/cleric-03` (Con +2, source not found), `345816-guardian3` (no background boosts at all).
  When the breakdown doesn't rebuild, keep the export's scores as reported differences and don't infer
  boost levels.
- **Class choices.** The level comes from the Foundry class table or the parent feature. The ambiguous
  ones are repeated picks: Thaumaturge implement benefits (128 lines: which implement came first), Magus
  Studious Spells (73), Kineticist gate junctions (52: which junction at 5, 9, 13, 17), Animist
  apparitions (16). Rule: assign them to the choice's levels in `specials` order. Options taken through a
  feat (Order Explorer's second order) take the feat's level, not level 1; the solver doesn't do that yet.
- **Awarded feats.** Most are given by a background, a class feature or a feat with a fixed grant: no
  slot, the granter's level. The 22 text-only ones are choices inside a granter (a dedication's skill
  feat). Of the 36 without a granter, 9 are Kineticist Skill Junction feats (Intimidating Glare,
  Experienced Smuggler, Underwater Marauder: named in the gate's text), 8 Breath Control, 7 familiar feats
  (Familiar, Spirit Familiar, Mask Familiar, Adaptive Mask Familiar), 4 Student of the Canon, and 8 others.
  The solver did not check the awarded level against the granter's level.

## 10. Open questions for the owner

1. **Is a guessed increase order acceptable**, with one line on the differences list and inferred marks,
   or should the import ask the user to confirm the order? Recommendation: accept the guess; the final
   numbers are the same either way, and the planner lets them move any increase.
2. **Front-load as the house rule?** It is the only rule that is usually legal on its own and it reads
   like a deliberate build.
3. **Rules-illegal background boosts (51 of 287).** Keep Pathbuilder's scores with a reported difference,
   or import the legal reading (one boost) and show the score change? The ruling says derived numbers
   follow the rules; this would lower some attribute scores on import.
4. **Unfinished imports.** Leave the empty slots empty (recommended) or fill them with the same guess?
5. **Repeated class choices** (junctions, implements): is `specials` order a good enough guess?

## 11. Follow-up work

1. **Hand-author the text-only skill grants** in the rules bundle: Thaumaturgic Expertise and Mastery,
   Stylish Tricks, Skill Junction, Animist apparition skills and Lores, deity skills (deities pack),
   dedication "plus one skill of your choice", background `system.items` grants. These are needed for the
   editor's own engine, not just for import; they cover most of the 16 impossible exports.
2. **Capture a Share Copy** as in section 8, to confirm `hashMapSkillIncreases` and test the guess.
3. **Port the solver into the import** (forward/backward pass with a state budget), with goldens from this
   corpus: the plan counts and front-load plans in `results.json`.
4. **Look at the 16 impossible exports by hand** once follow-up 1 is in.
5. **Background-name aliases** (`Academic (Nature)` and four others not found in Foundry under
   Pathbuilder's name).

## 12. Limits of this run

- The Kineticist Skill Junction is assumed at level 5; Order Explorer's order is placed at level 1. Both
  make the search more permissive, not less.
- Cleric and Champion deity skills are free picks, so those plan counts are a little high.
- Lore names are matched loosely (same first five letters); three Lores didn't match, all because Foundry
  spells the Gladiator background's Lore `Gladatorial Lore` (`backgrounds/gladiator.json`); they fall back
  to a free Lore pick.
- Plan counts treat picks at the same level as a set, and a free pick made by the overlap rule as part of
  the pick that caused it. The increase-sequence counts are exact under the model.
