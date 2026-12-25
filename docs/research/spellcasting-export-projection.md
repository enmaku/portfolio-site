# Spellcasting: projection into Pathbuilder's export, and import back

Research ticket [#711](https://github.com/enmaku/portfolio-site/issues/711), child of wayfinder map
[#639](https://github.com/enmaku/portfolio-site/issues/639) (CritCrafter Desktop). Researched 2026-12-25. Branch
`research/spellcasting-export-projection`; not for merge.

**Question.** How does a CritCrafter character's spellcasting (decided in
[#662](https://github.com/enmaku/portfolio-site/issues/662)) go into Pathbuilder's `spellCasters` and `focus`, and how does
an import turn those back into spellcasting sources? Item spells are already settled
([#676](https://github.com/enmaku/portfolio-site/issues/676)). The export is plain: Pathbuilder's own shapes, bugs fixed, no
CritCrafter keys.

## 1. Short answer

1. **Rank groups say everything about heightening.** A heightened preparation is the spell's name in the higher rank's
   group, and a repeat is the name twice. A spell learned at a higher rank is its name in that rank's `spells` group.
   CritCrafter writes the same, with no loss.
2. **`prepared` is used only by casters with a spellbook** (wizard, witch, magus, necromancer). For clerics, druids and
   animists the prepared spells are in `spells`, and `prepared` is `[]`.
3. **Signature spells are not exported.** Pathbuilder stores them but its exporter never reads them.
4. **Slot changes land in `perDay`**, with nothing to say they were a user's change. That is also what Pathbuilder's own
   Bonus Spells setting does.
5. **Pathbuilder loses or misstates five things** the plain export should get right: some granted repertoire spells,
   animist vessel spells, all but one tradition-less focus spell, innate proficiency, and the names of some innate entries.
6. **An import can rebuild nearly everything.** What it must guess: which level each spell was learned at, and that spells
   prepared from an empty spellbook belong in the book. What it can't know: signature spells.

## 2. Method and sources

Read-only. No browser, no live capture, no pathbuilder2e.com request.

- **[fx]** 261 real exports in [Pathmuncher](https://github.com/MrPrimate/pathmuncher) `tests/fixtures/pathbuilder/` at
  `0a049ef` (MIT): 206 have casters, 387 entries. 251 of the 261 are level 20 and most were built by script, so they are
  strong on shape and weak on low levels and on hand-made oddities.
- **[own]** the 26 exports in `docs/critcrafter/fixtures/pathbuilder-exports/` (15 with casters, 22 entries) and the captures
  on `research/pathbuilder-probe-captures` and `research/export-conventions`.
- **[bundle]** Pathbuilder's public client bundle v112.0 (sha256 `5fddc443…`), the same file #631 and #676 read, from a copy
  already on this machine. `@n` is a character offset. The exporter is at @2046500-2054000. This is minified code read by
  hand: where a fixture confirms it, both tags are given; a lone [bundle] tag means **no export was seen**.
- **[src]** consumers: this repo's `functions/critcrafter/`; Pathmuncher `src/app/SpellBuilder.js`, `ActorWriter.js`;
  Wanderer's Guide `import-from-pathbuilder.ts` and `import-from-ftc.ts` at `e9659d3`.
- **[rules]** Player Core pp. 297-298 and 403, through Archives of Nethys. Base ranks and granted spells come from the
  Foundry pf2e packs at `a70593f`.

Counts come from [`survey.py`](spellcasting-export-projection/survey.py), except the granted-spell counts in 3.4 and the
innate-name counts in 3.5, which were one-off scripts.

## 3. What Pathbuilder writes

### 3.1 The entry

`{name, magicTradition, spellcastingType, ability, proficiency, focusPoints, innate, perDay[11], spells[], prepared[],
blendedSpells[]}`, in that order. `spells` and `prepared` are lists of `{spellLevel, list: [name]}`, rank 0 for cantrips.

| Field | What it holds | Evidence |
| --- | --- | --- |
| `name` | class name; `Archetype <Class>`; a pseudo-caster; or the granting feat for innate spells | [fx] |
| `spellcastingType` | `prepared` or `spontaneous`; innate, font, eidolon and Other Spells entries all say `prepared` | [fx] |
| `proficiency` | 0/2/4/6/8, looked up **by tradition** (`castingArcane`...), not by source | [bundle @2047300] |
| `focusPoints` | always 0; the pool is `build.focusPoints` (one 2020 export has 2) | [fx] [bundle] |
| `perDay` | always 11 numbers: cantrips, then slots for ranks 1-10 | [fx] 387/387 |
| `blendedSpells` | `[]` in every export seen; absent in the 2020 one | [fx] |

### 3.2 Which list holds what

| Caster | `spells` | `prepared` | Evidence |
| --- | --- | --- | --- |
| Spellbook casters, and their archetypes | the book, each spell at its **base** rank | spells in slots, at the **slot's** rank | [fx] 51 entries, [own] 6 |
| Prepared without a book: Cleric, Druid, Animist Prepared | spells in slots, at the slot's rank | `[]` | [fx] |
| Spontaneous | repertoire, at the rank learned | `[]` | [fx] 82 filled |
| Innate, Cleric Font, Eidolon, Other Spells | the spells, at the rank cast | `[]` | [fx] [own] |

- The book is often empty: 42 of the 51 Pathmuncher spellbook entries have `spells: []` and a filled `prepared`. One has a
  book and nothing prepared (`wizard-08`, eleven empty groups).
- `prepared` can hold spells missing from a filled book: `cy-an-copperbottom` (Eat Fire), `solanum-calabash` (Tangle Vine,
  Time Sense).
- A book spell more than one rank above the highest slot is dropped by the exporter [bundle, `Rft`].
- Empty slots are skipped, not marked, so a short list means unfilled slots.
- Within a rank, ordinary slots come first and bonus slots after. A wizard's last entry is the curriculum slot, but only if
  every ordinary slot is filled [bundle, `zft`; fits `wizard-04`].

### 3.3 Heightening, repeats, signature spells

- **Heightened preparation:** 5 cases in 3 exports. `jack-necromancer9` has Fear in its book at rank 1 and in `prepared` at
  rank 3; also Invisibility 2→4 and Summon Undead 1→5. `wizard-04` has Web of Eyes 3→5, `necromancer-02` Gravity Well 3→5.
- **Repeat:** the name twice in the group, 13 times in 11 exports. `witch-05` prepares Corpse Bloom twice at rank 3.
- **Higher-rank repertoire entry:** only `many-pets-oracle` [own] has any: Heal at ranks 1, 2 and 4, Flense (base 1) at 3,
  Sacred Beasts (base 1) at 4. All sit in the group of the rank learned. It also has Flense twice in one rank.
- **Signature spells:** kept in `hashMapSignatureSpellsMultiple`, which the exporter never reads [bundle]. The only trace is
  the feature name `Signature Spells` in `specials`. Pathmuncher's own comment says the same, and it tells the user to mark
  them by hand (`ActorWriter.js` 225-262).

### 3.4 Slots and granted spells

- **Bonus Spells.** Every caster has a dialog adding 0-30 per rank for ranks 0-10 [bundle @579960]. The result is added into
  `perDay`. A real capture confirms this for Other Spells only (`[0,1,0,2,0,…]`, #678).
- **Spell blending** [bundle @2546506, no export seen]. Each traded slot is one `{spellSlotReference, levelFrom, LevelTo}` (capital L). Every two
  add one slot at `LevelTo`, which `perDay` includes, but `perDay` is **not** reduced at `levelFrom`. Pathmuncher subtracts
  it itself, which agrees.
- **Granted repertoire spells are often missing.** A bloodline, mystery or conscious mind grants a spell per rank. Fey,
  Harrow and Imperial sorcerers, the Bones oracle and three psychics export all of theirs (`sorcerer-16`, `-23`, `-24`,
  `oracle-05`, `psychic-03`, `-05`, `-06`), as do both of our own oracles. Most others export few or none: `sorcerer-02`
  (Aesir) lists 3 spells per rank against 4 slots. The exporter only writes slots with a stored pick, so an unfilled granted
  slot is the likely cause; what the app shows there is **unverified**.
- A list's length against `perDay` therefore doesn't tell you whether a repertoire is complete.

### 3.5 Pseudo-casters and innate spells

- **Cleric Font:** its own entry at the highest rank, Heal or Harm repeated once per slot (6 at level 20, 4 at level 2).
- **Animist Prepared** and **Animist Apparition:** two entries. Apparition spells are the apparitions' lists, with a name
  repeated when two apparitions share it.
- **Eidolon** (6): spells from evolution feats such as Magical Understudy. `innate` is **false**.
- **Mythic Magic** (1, `mythic-sorcerer12`): `arcane`, proficiency 0, five slots at rank 4, no spells.
- **Archetype casters** (3 [fx], 2 [own]): Bard, Cleric, Psychic, Wizard, Oracle. None goes past basic spellcasting.
  `Archetype Psychic` has no slots or spells; its psi cantrips are in `focus`.
- **Innate** (211 [fx], 1 [own]): one entry per granting feat or heritage, always `cha`. Uses per day are `perDay` at that
  rank plus a repeated name (Water to Water: Translocate twice, `perDay` 2). 49 spells sit above their base rank, which is the
  rank the feat gives. The name is the feat in 164 of 212, a **slot label** in 10 (`Bugbear Feat 5` is Prey Disguise), and
  otherwise a heritage or variation (`Caster Arcane Sense`).
- **Innate proficiency is wrong at level 12 and up.** The rules make it at least expert [rules p. 298]; 167 entries say 2
  and 5 say 0.
- Others named in the bundle but never seen: Cleric Battle Harbinger and its Font, Creed Magic, Deific Power, Eldritch
  Archer, Cathartic Mage, Dragon Mage, Thaumaturge Scrolls, Starfinder casters.

### 3.6 Focus

`focus[tradition][ability] = {abilityBonus, proficiency, itemBonus, focusCantrips[], focusSpells[]}`, with
`build.focusPoints` as the pool. 162 entries in 160 exports; `abilityBonus` is the modifier and `itemBonus` is always 0.

- Two traditions give two entries (`315329-magus9`: arcane magus, occult psychic).
- Standard psi cantrips carry a suffix: `Shield (Amped)`, `Shield (Archetype)`.
- **Tradition-less spells** go in `focus.Unassigned.General` with zero stats. The exporter overwrites it for each spell, so
  **only the last survives** [bundle @2049000]. Six of the seven seen are kineticists, where it is empty or holds only
  Message; the seventh is Spellsurge in `mythic-sorcerer12`.
- **Animist vessel spells are missing:** all four animists have a pool of 2 or 3 and `focus: {}`.
- The 2020 export instead has a caster called `Focus Spells` with `magicTradition: "focus"` and no `focus` block.

## 4. Projection: CritCrafter to Pathbuilder JSON

"Fix" marks a deliberate difference from what Pathbuilder writes.

| CritCrafter | Written as | Loss |
| --- | --- | --- |
| Class caster | entry named for the class, table slots in `perDay`; proficiency is the engine's rank for that source | none |
| Archetype caster | `Archetype <Class>`, even with no slots | none |
| Spellbook | `spells`, base ranks. **Fix:** the whole book, high ranks included | none |
| Prepared, heightened, prepared again | `prepared` at the slot's rank, name repeated. Without a book: the same in `spells`, `prepared: []` | none |
| Curriculum slot | last in its rank | which slot it was, if others are empty |
| Repertoire, any learned rank | `spells` at the learned rank; the same spell may be in several ranks | none |
| Granted repertoire spells | **Fix:** always written, last in their rank | none |
| Signature spells | nothing | **Left out** |
| Slot modifier, slots at another rank | added into `perDay`; write a group for any rank with slots | the number is kept, not that it was a change |
| Cleric font; animist's two sources; eidolon spells | Pathbuilder's pseudo-casters, `innate: false` | none |
| Innate spells | one entry per granting feat, `prepared`, `cha` unless the feat says otherwise, name repeated per daily use. **Fix:** the feat's own name, never a slot label, and proficiency at least expert from level 12 | a frequency other than per day (**Simplified**) |
| Focus spells and cantrips | `focus` under the source's tradition and ability, psi suffixes as Pathbuilder spells them. **Fix:** every spell gets its real tradition, so no `Unassigned`; vessel spells under `divine.wis` | none |
| Focus pool | `build.focusPoints`, from the rules (focus spells known, at most 3, plus class exceptions) | none |
| Staff, wand, scroll, attached spells, custom charge or use sources | merged into `Other Spells (Staves etc)` (#676) | **Simplified** |
| Custom prepared or spontaneous caster | an ordinary entry under its own name (owner call 1) | that it was a custom source |
| Unsupported imported caster | an ordinary entry from its stored name, type, tradition, ability, proficiency, slots and lists | none |
| Cast marks, spent focus, charges | nothing: table state is never exported | not listed |

Always write all 11 keys, 11 `perDay` numbers, real arrays, and groups in rank order. `blendedSpells` is always `[]`, with
`perDay` already final. Spell names are the current Foundry names; no fixture shows a consumer needing legacy ones.

A custom source must not take a name consumers treat specially: the character's class, `Archetype …`, `Other Spells…`,
`Cleric Font`, `Focus Spells`. Add the word "custom" on a clash.

## 5. Import: Pathbuilder JSON to CritCrafter

Match by `name`, in this order. Rules decide slots, DCs and granted spells; the file supplies picks.

| Entry | Becomes | Guessed or flagged |
| --- | --- | --- |
| `Other Spells (Staves etc)` | one custom source, minus spells an imported staff or wand grants (#676). Ignore if empty | Guessed: its tradition and kind |
| `Focus Spells` / tradition `focus` (2020) | read as focus spells | none |
| Class or dual class | the class source | see below |
| `Cleric Font` | the cleric's font choice, from Heal or Harm | a font the deity doesn't allow: Enter again |
| `Animist Prepared` / `Animist Apparition` | the animist's two sources; the second's spells come from the apparitions, so they are only checked | Guessed: apparitions, if only the spells identify them |
| `Eidolon` | the eidolon's evolution-feat spells | none |
| `Archetype <X>` | the source of the X dedication; keep it with no spells | no such dedication: Unsupported |
| `innate: true` | the granting pick, by feat name, then heritage, then **slot label through `feats[][4]`**, then a variation table; its spell is the feat's choice | no grantor found: Unsupported |
| `Mythic Magic`, Battle Harbinger, Creed Magic and other known names | their feat, if the bundle covers it | otherwise Unsupported |
| Anything else | an **Unsupported** source with type, tradition, ability, proficiency, slots and lists as sent | Unsupported |

**Reading the lists**

- **Prepared with a book:** `spells` is the book. In `prepared`, a rank above base is heightened and a second copy is
  "prepared again". Never read `spells` as prepared.
- **Prepared spell not in the book:** add it to the book. **Guessed**, one row per source. This is the usual case for real
  exports with an empty book.
- **Prepared without a book:** `spells` is what's prepared.
- **Spontaneous:** the group's rank is the rank learned. Remove one copy of each granted spell, then the rest are picks. If a
  granted spell is missing, add it silently: the rules give it.
- **Exact duplicates** in one repertoire rank: keep one, Guessed.
- **Below its base rank**, or a cantrip in a ranked group: not seen, and illegal, so Enter again.
- **Names:** resolve through the alias table, trying the full name before dropping a bracketed suffix. 15 names in the
  survey miss Foundry's current names, mostly legacy (True Strike, Gaseous Form, Dancing Lights). An unresolved spell is
  Unsupported inside its source.

**Not in the file**

- **Level learned.** The plan has a spells step per level (#669) and the export has no levels. Fill the earliest step each
  spell fits; extra book spells become ones learned outside level-up. **Guessed**, one row per source.
- **Signature spells.** One **Not chosen** row per source with the feature (owner call 2).
- **Unfilled slots** need no row: empty preparations are normal.

**Numbers**

- `perDay` against the table: one **Numbers that differ** row per source, whose switch sets the slot modifiers (owner
  call 4). Compare after counting feats, curriculum, font and blending.
- `blendedSpells`: take one off `perDay` at each `levelFrom`; the gained slots are already counted.
- `focusPoints` against the rules' pool: a Numbers that differ row.
- Don't report known Pathbuilder faults: innate proficiency from level 12, Other Spells proficiency, zeros under
  `Unassigned`.
- **Focus spells** come from the character's choices. Use `focus` as a check and as evidence for a missing choice, such as a
  domain. A focus spell nothing grants is Unsupported; an empty `Unassigned` is ignored.

## 6. What the export dialog lists

| Heading | Row | When |
| --- | --- | --- |
| **Left out** | Signature spells (count, by source) | any are set |
| **Left out** | Custom caster | only if owner call 1 goes the other way |
| **Simplified** | Item spells, under Other Spells instead of the item | any live item source (already in #699) |
| **Simplified** | Custom staff, wand or scroll source: under Other Spells, without its charges | any exist |
| **Simplified** | Innate spell not cast per day | any exist |

Not listed, because nothing a reader would miss is lost: heightening, repeats, learned ranks, slot modifiers, granted spells.

## 7. Consumer hazards

| Consumer | Hazard |
| --- | --- |
| **Sheet function** | Keys slots by caster name (`caster:<name>#n`), so renaming a source loses table state. Takes DCs from `ability` and `proficiency` as sent, so a wrong rank shows. Merges `spells` and `prepared` per rank by the larger count, so a book caster's prepared and unprepared spells look alike. Uses one focus attack and DC for all traditions (#688). `Other Spells` gets no DC. Misses names that differ by a suffix (#686). |
| **Pathmuncher** | Finds the class caster by exact name, for its tradition. Keeps a heightened spell's book rank and puts it in the higher slot, as intended. For a prepared caster with `prepared: []`, it prepares a rank's `spells` only if they fit `perDay`: one spell too many and **none** in that rank are prepared. Never sets signature spells on a new import. Drops `Unassigned` focus spells apart from two special cases. |
| **Wanderer's Guide** | Throws unless every caster has `spells` and `prepared` arrays. Adds both lists, so a book spell that is prepared appears twice. Ignores `perDay` and `focus`. |

All of this was read, not run.

## 8. What only a live capture could settle

1. Granted repertoire spells: does the app show them when the export omits them?
2. Bonus Spells on a real class caster, prepared and spontaneous, and at a rank above the highest slot. The code suggests
   spells above the top rank are not exported.
3. Spell blending: a real `blendedSpells` value, and one slot traded for cantrips.
4. Flexible Spellcaster: the code suggests `perDay` holds the collection size, not the slots.
5. Archetype casters with expert or master spellcasting, and archetype spellbooks above rank 1.
6. Two tradition-less focus spells (a ranger with two warden spells), to confirm that only the last is kept.
7. A magus's studious slots: `315329-magus9` has `perDay` `[5,4,2,2,2,1,…]`, which this research did not explain.
8. Mythic Magic with a spell chosen, and the unseen pseudo-casters in 3.5.

None blocks the export, which writes final numbers in known shapes. Items 2 to 5 affect how well an import explains itself.

## 9. Calls only the owner can make

1. **Do custom (house-rule) prepared and spontaneous casters go in the Pathbuilder file?** Pathbuilder can't make one, but
   the entry has its normal shape and every consumer reads it. *Recommendation: yes, under the name the user gave it.*
2. **Must signature spells be filled in before an import can finish?** They are never in the file, and a level-20 sorcerer
   has nine or so, but #698 says Not chosen rows must be filled. *Recommendation: one row per source that opens its
   repertoire, and let it be accepted empty.*
3. **Do these count as bug fixes in the plain export?** Always writing granted spells, animist vessel spells and every
   tradition-less focus spell under its real tradition; innate proficiency by the rules; the feat's name instead of
   "Bugbear Feat 5"; the whole spellbook. *Recommendation: yes to all. No new fields are involved.*
4. **When an import's slots differ from the rules, which number wins at first?** The difference is probably the user's own
   Bonus Spells, but the file can't say so. *Recommendation: the rules, with a Numbers that differ row per source whose
   switch adds the slot modifiers, as for every other number.*
5. **Does the editor need a Spell Blending control for wizards?** *Recommendation: not for the MVP. Slot modifiers cover it,
   an import converts blended slots into them, and the export writes the final counts.*
6. **Is another capture session worth it?** Several items in section 8 need the paid account. *Recommendation: yes, one
   short session for items 1 to 5 before the import is built, but it need not hold up the spec.*
