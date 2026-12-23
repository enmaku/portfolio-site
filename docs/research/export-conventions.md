# Export conventions: filling Pathbuilder's own fields, and the CritCrafter keys

Research ticket [How does the export fill Pathbuilder's own fields and conventions instead of adding CritCrafter
keys?](https://github.com/enmaku/portfolio-site/issues/677), child of wayfinder map
[#639](https://github.com/enmaku/portfolio-site/issues/639) (CritCrafter Desktop). Researched 2026-12-23. Branch
`research/export-conventions`; not for merge. Crafted example exports: `docs/research/export-conventions/*.json`.

**Question.** The owner's rulings (ticket body, 2026-12-23, plus the coordinator's ruling change the same day) decide
*where* each piece of data goes. This note settles the exact shapes: nicknames on non-weapon rows, `eidolons[]` and
the other pets Pathbuilder drops, the ABP projection and where real rune state lives, the CritCrafter key names, the
import mapping, and whether consumers tolerate all of it.

**Rulings this note works from.**

- *Extending Pathbuilder* (its own fields and conventions): nicknames on every item in the weapon `display` format;
  ABP projected the way Pathbuilder does it, without its stale-bonus bug; a new `eidolons[]` modelled on `pets[]`.
  **Ruling change:** invested state and resistances also belong here. Pathbuilder has a field for each and fills it
  wrongly, so the export fills the same field correctly: `"Invested"` only on investable items that are invested, and
  `build.resistances` with the real values.
- *Diverging from Pathbuilder* (named CritCrafter keys): worn and held state for gear other than armor, container
  nesting, the staff or wand to spell link and attached spells, and table state.
- **Owner rulings on the Pathmuncher findings (2026-12-23, after this note's first version):** container nesting
  moves to *extending Pathbuilder* (a container's own equipment row carries its parent container's id, the way
  contained items already do; section 1.8); an invested item is never inside a container (editor rule, section 1.2);
  held state not reaching Foundry and the Not-carried bucket counting toward Bulk in Foundry are acceptable; how
  non-investable worn items should import is undecided (owner question 8).

This supersedes the namespaced keys proposed in [#646](https://github.com/enmaku/portfolio-site/issues/646)
(`critcrafterPets`), [#657](https://github.com/enmaku/portfolio-site/issues/657) and
[#676](https://github.com/enmaku/portfolio-site/issues/676) (`build.critcrafterGear`).

## Method and sources

Evidence tags:

- **[capture]** the 11 real exports from [the probe captures](https://github.com/enmaku/portfolio-site/issues/678),
  branch `research/pathbuilder-probe-captures`, `docs/research/pathbuilder-probe-captures/` (gear fighter 20, the
  seven variant files, druid companion and familiar, summoner eidolon), and its note.
- **[fixture]** the 27 committed exports in `docs/critcrafter/fixtures/pathbuilder-exports/` on `main`.
- **[bundle-doc]** Pathbuilder's client bundle as read by earlier tickets: `research/pet-export-shapes`
  (`docs/critcrafter/research/pet-export-shapes.md`: pet type table, serialisers, naming), `research/gear-export-projection`,
  `pathbuilder-records/docs/03-character-model.md` (saved-character pet fields). Not re-read here.
- **[tested]** a consumer's own code run in Node against the crafted exports (harnesses in the scratchpad, not
  committed; see "Consumer tolerance"). **[read]** concluded from reading the code, with file and line.
- Consumers: CritCrafter sheet function on `main` (`functions/critcrafter/`, run through its real `createSheetHandler`
  with the test synthetic corpus); Pathmuncher at `0a049efc` (MIT, 2026-12-09); Wanderer's Guide at `e9659d36`
  (2026-12-22; GPL: read and run in scratch only, nothing copied into the repo).

Rules facts come from the earlier rune research (GM Core ABP table, checked there against AoN and Foundry), never
from Pathbuilder. No new Pathbuilder probing was done.

## Summary

1. **Nicknames.** Weapons and armor rows already have `display`; it holds the nickname, else the generated label
   (shields: else `""`). Equipment tuples, which have no slot, get **one trailing object `{"display": "…"}`, always the
   last element**, after the container uuid and `"Invested"`. Pet equipment tuples work the same way. Pets keep
   Pathbuilder's packed `name` formats. All three consumers tolerate the trailing object (tested).
2. **Invested and resistances** follow the ruling change: `"Invested"` only on investable items that are invested
   (tested: Pathmuncher reads absent as not invested, the others ignore it); `resistances` lists the real resistances
   as Pathbuilder's `"<type> <value>"` strings (no consumer reads it, so no risk).
3. **ABP** is projected exactly as the captures show (`pot`/`str`/`res`/`display` overwritten with the level's values,
   `"Potency Bonus"` on saves, Perception and `Kineticist Impulse Attack`), never with a `"Potency Bonus"` when ABP is
   off. Real property runes stay in `runes`; the real fundamental runes ride in `critcrafter.gear.runes`.
   **The sheet function drops every `"Potency Bonus"` with a warning (tested)**, so an ABP character's saves and
   Perception show 1 to 3 too low in the viewer. This already happens for real Pathbuilder ABP exports.
4. **Pets Pathbuilder drops** get sibling arrays named after Pathbuilder's own internal pet types: `eidolons[]`
   (ruled), and, proposed, `constructs[]` and `followers[]`. Each mirrors `pets[]`: `type`, `name`, `equipment`, and
   `animal` for "which creature" (Pathbuilder and Pathmuncher both use `animal` that way internally). Eidolons add
   `preset`, `sizeName`, `mapLevelledBoosts`, `transcendence`, `attacks`. Familiar sub-choices go into `abilities` in
   Pathbuilder's own `"Ability (Option)"` form, which Pathmuncher already parses (tested) but the sheet function does
   not (tested: Skilled and Fast Movement lose their effect).
5. **Container nesting uses Pathbuilder's own format** (owner ruling): a container item's equipment row carries its
   parent container's id, exactly as contained items do, and Pathmuncher nests it (tested). Invested items are never
   in a container (editor rule).
6. **One CritCrafter key, `build.critcrafter`**, holds everything that diverges: `variants`, `gear` (worn and held
   for non-armor, location of weapons and armor, which equipment row is which container's item, real runes under ABP), `spellSources`, and
   optionally `table`. Row references are `["<array>", index]` pairs; `projectionHash` detects third-party edits.
7. **Consumers tolerate every shape here** (tested on the sheet function, Pathmuncher's parser and Wanderer's Guide's
   converter). The costs are in the sheet function (ABP potency, familiar options, nicknames never shown), which the
   map holds untouched for the MVP, and in Pathmuncher pairing a container with its item only when `containerName`
   equals Pathmuncher's *own renamed* item name (tested), so nesting in Foundry is best effort.

## 1. Extending Pathbuilder: exact shapes

### 1.1 Nicknames

| Row | Field | Value | Evidence |
| --- | --- | --- | --- |
| `weapons[]` | `display` | the nickname verbatim when set, else the label Pathbuilder generates (`+2 Striking (Greater) Shock Battle Axe`, `(xN)`, `(2h)` suffixes). Never null. | [capture] `Probe Blade`; Pathmuncher needs a string (`EquipmentBuilder.js` L429) |
| `armor[]`, body | `display` | the nickname when set, else the generated label (`+2 Armor Resilient (Greater) Energy Resistant - Electricity Breastplate`) | [capture]; Pathbuilder has no armor override, so this is the extension |
| `armor[]`, shield | `display` | the nickname when set, else `""` (Pathbuilder's value) | [capture] |
| `equipment[]` | trailing `{"display": "…"}` | see below | new |
| `pets[].equipment`, `familiars[].equipment`, `eidolons[].equipment`… | trailing `{"display": "…"}` | same as `equipment[]` | new |
| `pets[]`, `familiars[]` | `name` | Pathbuilder's own packed forms: `<nickname> - <tier> <animal>` and `<specific or "Familiar"> (<nickname>)` | [fixture], [bundle-doc] |
| `eidolons[]`, `constructs[]`, `followers[]` | `name` | Pathbuilder's internal naming for those types (section 1.4) | [bundle-doc] |
| `equipmentContainers{}` | `containerName` | the container item's nickname when set, else the item's `name` exactly as written in its row | section 1.1.2 |

`name` always stays the real item name: every consumer resolves items by it (#676).

#### 1.1.1 The equipment tuple

Pathbuilder's tuple is `[name, qty, containerUuid?, "Invested"?]`, lengths 2 to 4 [capture]. The nickname is appended
as an **object with one key, `display`**, always last:

```json
["Bracers of Missile Deflection", 1, "Invested", {"display": "Grandma's Bracers"}]
["Doubling Rings", 1, {"display": "The Twins"}]
["Rope", 1, "f5407af0-22f3-4647-b5dd-2e64971c24e9", {"display": "Climbing Line"}]
```

(`[name, qty, uuid, "Invested", …]` never occurs: an invested item is never in a container, section 1.2.)

Why this form:

- It reuses the weapon convention's key name, so the nickname is the same `display` everywhere and a reader (or
  Pathbuilder) can find it by name, not by position.
- Elements are told apart by type: a string equal to `"Invested"`, a string that is a key of `equipmentContainers`,
  and an object. Position does not carry meaning, which suits a tuple whose length already varies.
- Alternatives rejected: an extra *string* element is indistinguishable from a container uuid to consumers that read
  index 2 (Pathmuncher) and to our own importer; turning rows into objects breaks the sheet function, Wanderer's Guide
  and Pathmuncher (all index `e[0]`, `e[1]`); a parallel `{index: nickname}` map breaks whenever rows are reordered.
- The worst case for Pathmuncher is a 2-tuple plus nickname: the object lands at index 2, which Pathmuncher takes as
  a container id (`BuildParser.js` L127). No container has that id, so the item stays at top level, which is where it
  is (tested, section 4).

Omit the object when there is no nickname. Never write `{"display": ""}`.

#### 1.1.2 Containers

Pathbuilder's `containerName` is the name the user typed for a bucket ([capture]: `Probe Pack`, `Probe Pouch`), which
is the same role a nickname plays. So a container's nickname also goes in `containerName`, and the item row carries
it in `{"display"}` too; without a nickname, `containerName` is the item's `name`.

#676 recommended always writing the real name so Pathmuncher pairs the bucket with the item row. Running Pathmuncher
shows that pairing compares `containerName` with **Pathmuncher's renamed item name**, not the exported one
(`BuildParser.js` L110-L118; `Seasoning.getFoundryEquipment`): `Spacious Pouch (Type I)` becomes `Spacious Pouch`
with detail `Type I`, `Spacious Pouch I` becomes `Spacious Pouch (Type I)`. So pairing fails for any parenthesised or
renamed item even with the real name (tested); it works for plain names (`Backpack`). When it fails, Pathmuncher makes
a separate container item named `containerName` and puts the contents in it; nothing is lost but an empty duplicate.
Given that, the Pathbuilder convention wins, and the explicit bucket-to-row link lives in `critcrafter.gear.containers`
(the one thing about containers Pathbuilder's format cannot say; nesting itself is in Pathbuilder's format, section 1.8).

### 1.2 Invested (ruling change)

- Write `"Invested"` **only** on an item with the Invested trait that is currently invested. Omit it on every other
  row, including non-investable items, where Pathbuilder always writes it (its `invested` defaults to true, [capture]).
- An investable item that is not invested is `["Doubling Rings", 1]`, exactly Pathbuilder's own output when the box
  is unticked [capture].
- Applies to pet equipment too (`["Collar of Empathy", 1, "Invested"]`).
- **Editor rule (owner):** an invested item cannot be inside a container while it stays invested; to stow it, the user
  uninvests it first. So the export never writes an invested item with a container id: `[name, qty, "Invested"]` at
  top level, or `[name, qty, uuid]` uninvested in a container. (Pathmuncher reads only index 2, so a
  `[name, qty, uuid, "Invested"]` row would import as not invested; under this rule it never occurs.)

Consumers: Pathmuncher sets `invested: true` and worn, in slot, only when `e[2] === "Invested"` (`BuildParser.js`
L130, `EquipmentBuilder.js` L177-L182); absent means carried. With Pathbuilder's own exports Pathmuncher marks the
Backpack, a staff, a wand and potions invested and worn; with ours it doesn't, which is more correct. A top-level
`"Invested"` row (Bracers of Missile Deflection) makes Foundry equip and invest it, so its rule elements apply (pf2e
needs the item equipped and, for invested-trait items, invested; `usage.ts` L35-L47, per the coordinator's reading):
owner confirmed this is fine. The sheet function and Wanderer's Guide ignore the element (tested).

Side effect, undecided: a **non-investable worn item** (a backpack, a holy symbol) now has no `"Invested"` and imports
into Foundry with the compendium's defaults, often not in a slot and therefore not equipped (Pathbuilder's
always-`"Invested"` output used to make Pathmuncher wear it). Owner question 8.

### 1.3 Resistances (ruling change)

`build.resistances` holds every resistance the character has, in Pathbuilder's format: one lowercase string
`"<type> <value>"` per damage type ([capture]: `"fire 5"`, `"cold 10"`, `"electricity 5"`), from the worn armor's
runes and every other source the engine knows (ancestry, heritage, feats, class features). Same type from several
sources: only the highest applies (rune rules research: one Energy-Resistant per damage type; general PF2e rule for
resistances of one type). Example, the gear fighter with only the worn breastplate's rune: `["electricity 5"]`
instead of Pathbuilder's `["fire 5", "cold 10", "electricity 5"]`.

Resistances with exceptions or conditions have no Pathbuilder precedent. Proposal: keep the string form and append the
qualifier in parentheses, `"physical 5 (except silver)"`, Pathbuilder's usual sub-choice style. Weaknesses and
immunities have no Pathbuilder field and are not added.

No consumer reads `resistances` (read: the sheet function never touches it, Pathmuncher only defaults it to `[]` in
`normaliseSource`, Wanderer's Guide does not read it), so correcting it carries no compatibility risk.

### 1.4 `eidolons[]`, and the other pets Pathbuilder drops

Pathbuilder's pets have six internal types, `["Animal Companion", "Familiar", "Eidolon", "Construct", "Generic",
"Follower"][petType]`; the exporter writes only the first two and skips the rest [bundle-doc, `pet-export-shapes.md`].
Its display names for the dropped ones are `Eidolon [(nickname)]`, `[nickname - ]Prototype/Advanced/Incredible/Paragon
Construct`, `nickname, else Other Companion` and `nickname, else <animal> Follower`. That is the convention a Pathbuilder
export of those types would most likely follow, so the editor uses it.

**Proposal: one sibling array per dropped type, named after Pathbuilder's type, never new entries in `pets[]`.**

| Array | `type` | Who has one | Status |
| --- | --- | --- | --- |
| `eidolons[]` | `"Eidolon"` | Summoner, Summoner Dedication | ruled |
| `constructs[]` | `"Construct"` | Construct Innovation, Prototype Companion, Clockwork Reanimator, Rise My Creature | proposed |
| `followers[]` | `"Follower"` | Captain Dedication (+ Additional Follower) | proposed |
| none | | swarm (Swarmkeeper), horde (Necrologist) | not pets in Pathbuilder either; derived from `feats`, nothing stored |

`pets[]` stays animal companions only: the sheet function treats every `pets[]` entry as a companion
(`pets/animalCompanion.js` L6, L150), and Pathmuncher lists any other `pets[].type` as unimported
(`ImportReport.js` L173-L177). Generic "Other Companion" (petType 4) is outside the boundary and gets no array.

**Shared fields, copied from `pets[]`:** `type`, `name`, `equipment` (tuples, with the trailing `display` object when
nicknamed), and **`animal` for which creature it is**. `animal` is a stretch of the word for an eidolon, but it is the
field Pathbuilder uses for this (its follower name is `<animal> Follower`), and Pathmuncher's own internal pet records
use it the same way (`{ type: "Eidolon", animal: "<type>" }`, `{ type: "Construct Companion", animal: "Prototype
Construct" }`, `BFFBuilder.js` L129, L143). Plus **`grantedBy`** on constructs and followers: the feat or special that
grants it, because a character can have two construct routes (SPEC "Kinds, detection, order").

**`eidolons[]` entry:**

```json
{
  "type": "Eidolon",
  "name": "Eidolon (Ember)",
  "equipment": [],
  "animal": "Beast Eidolon",
  "preset": "Brazen",
  "sizeName": "Medium",
  "mapLevelledBoosts": { "5": ["Str", "Dex", "Con", "Wis"] },
  "transcendence": null,
  "attacks": [["Jaws", "primary"], ["Claw", "secondary"]]
}
```

| Field | Meaning | Convention borrowed |
| --- | --- | --- |
| `name` | `"Eidolon"`, or `"Eidolon (<nickname>)"` | Pathbuilder's eidolon display name [bundle-doc]; familiar-style parentheses |
| `animal` | the eidolon type exactly as `specials` spells it (`"Beast Eidolon"`, `"Elemental Eidolon (Air)"`, `"Dragon Eidolon"`) | `pets[].animal`; the join key with `specials` |
| `preset` | the chosen attribute array (`"Brazen"`, `"Slinking"`, from the eidolon table's `presets[].name`) | the Pets map's answer `eidolon.preset` |
| `sizeName` | the eidolon's size when its type offers a choice, else its only size | the character's `sizeName` |
| `mapLevelledBoosts` | `{ "<level>": [four capitalised attributes] }` at 5, 10, 15, 20, only levels reached | `abilities.breakdown.mapLevelledBoosts` (capitalised names like `"Int"`, [fixture]) |
| `transcendence` | the level 17 Eidolon Transcendence attribute (`"Str"`), or `null` | same capitalised names |
| `attacks` | the eidolon's named attacks, `[name, "primary" or "secondary"]`, `[]` when the editor doesn't model them | Pathbuilder stores eidolon attacks per slot (`hashMapEidolonAttacks`) but exports none [bundle-doc] |

Evolution feats are **not** repeated: they are already in `feats` with category `Summoner Evolution Feat` and their
sub-choice in element 1 [fixture]. The Pets map's stored answers map 1:1: `preset` → `preset`, `boosts.{5,10,15,20}`
(lowercase ids) → `mapLevelledBoosts` (capitalised), `transcend` → `transcendence`.

**`constructs[]` and `followers[]` entries:**

```json
{"type": "Construct", "name": "Clank - Prototype Construct", "equipment": [], "animal": "Prototype Construct", "grantedBy": "Construct Innovation"}
{"type": "Follower", "name": "Squire Follower", "equipment": [], "animal": "Squire", "grantedBy": "Captain Dedication"}
```

A construct's advancement and modifications stay where Pathbuilder already puts them (`feats`, `inventorMods`), and
its tier is in `animal` like a companion's age is in its `name`. A follower's type is exactly what the export lacks
today (SPEC: full follower stat blocks need it).

### 1.5 Familiar sub-choices

Pathbuilder names a familiar ability that took an option as `"<Ability> (<Option>)"` (Pathmuncher's own comment and
parser, `PetShop.js` L68-L77: "Damage Avoidance (Reflex)"), but leaves the option out for Skilled and Resistance
([fixture] `witch-familiar-skilled-resistance.json`: `"Skilled"`, `"Resistance"`). Completing it the same way:

```json
"abilities": ["Skilled (Stealth)", "Fast Movement (Climb)", "Resistance (Fire, Cold)", "Climber", "Darkvision"]
```

Pathmuncher then matches the base ability and sets its choice (`Skilled (Stealth)` → `skilled`, choice `stealth`;
tested). **The sheet function does not parse this:** its `nameKey("Skilled (Stealth)")` is `skilled stealth`, so the
card no longer knows it has Skilled or Fast Movement (`pets/kinds/familiar.js` L103-L104; tested: the Skilled question
disappears and the chosen skill is not applied). A two-option resistance has no Foundry ChoiceSet value, so Pathmuncher
leaves that choice for the system to ask (harmless). See owner question 2 for the fallback.

### 1.6 ABP projection

When the ABP variant is on, every field Pathbuilder overwrites gets the level's ABP value; real rune state goes to the
CritCrafter key (section 2.4). Schedules are GM Core's (rune rules research §4); the mapping to Pathbuilder's fields is
from the captures:

| Export field | ABP value by character level | Capture check |
| --- | --- | --- |
| `weapons[].pot` | attack potency: 0 (1), 1 (2-9), 2 (10-15), 3 (16-20) | L5 `1`, L10 `2` while the item is +1 |
| `weapons[].str` | devastating attacks: `""` (1-3), `"striking"` (4-11), `"greaterStriking"` (12-18), `"majorStriking"` (19-20) | L5, L10 `"striking"` |
| `weapons[].runes`, `extraDamage` | the item's **real** property runes (slots = ABP attack potency, owner ruling on #672) | not captured (probe longsword had none) |
| `weapons[].display` | generated label from the projected `pot`/`str` and the real property runes, unless nicknamed | L10 `"+2 Striking Longsword"` |
| `weapons[].attack`, `damageBonus`, `die` count | include attack potency and devastating dice | L10 attack 19 (18 off) |
| `armor[].pot` | defense potency: 0 (1-4), 1 (5-10), 2 (11-17), 3 (18-20) | L5 `1`, L10 `1` |
| `armor[].res` | save potency as a resilient name: `""` (1-7), `"resilient"` (8-13), `"greaterResilient"` (14-19), `"majorResilient"` (20) | L5 `""`, L10 `"resilient"` |
| `armor[].display` | generated label from projected values (`"+1 Breastplate"`, `"+1 Armor Resilient Breastplate"`) | both captured |
| `acTotal.acItemBonus` | armor's AC bonus + defense potency | L10 `5` (breastplate 4 + 1) |
| `mods.Fortitude/Reflex/Will` | `{"Potency Bonus": n}` from 8; the resilient `"Item Bonus"` removed | L5 absent, L10 `{"Potency Bonus": 1}` |
| `mods.Perception` | `{"Potency Bonus": n}` from 7 (7/13/19) | L10 `{"Potency Bonus": 1}` |
| `mods["Kineticist Impulse Attack"]` | `{"Potency Bonus": attack potency}` from 2, **for every class** (Pathbuilder writes it for a fighter) | L5, L10 `1` |

When ABP is **off**, no `"Potency Bonus"` is ever written (Pathbuilder leaves a stale `"Potency Bonus": 1` on saves
after ABP is turned off [capture], which the editor does not copy). Example files: `abp-on-level10.json` (with a real
Flaming rune), `abp-off-level10.json`.

Unverified, needs one more capture (follow-up, owner's paid account): whether Pathbuilder overwrites **unworn** armor
rows, **every** weapon row and shields the same way (the probe character had one weapon and one worn armor), and how it
labels **skill potency** in `mods` (expected `mods.<Skill>["Potency Bonus"]`, not seen at L5 or L10). Until then the
editor applies the overwrite to every weapon and body-armor row (ABP bonuses belong to the character, not the item),
leaves shields alone, and writes skill potency as `mods.<Skill>["Potency Bonus"]`.

### 1.7 Other corrected Pathbuilder fields

Same principle (Pathbuilder's field, correct value), already recommended by #676 and kept: `armor[].name` is the row's
own name, not the worn armor's (Pathbuilder bug [capture]); `armor[].qty` the real quantity.

### 1.8 Container nesting (owner ruling: extend Pathbuilder)

A container is two things in Pathbuilder's format: a bucket (`equipmentContainers[uuid]`) and, optionally, an equipment
row for the item. Contained items name their bucket's uuid in the tuple. Nesting uses the same convention: **the
container item's own row carries its parent bucket's uuid**, like any contained item.

```json
"equipment": [
  ["Backpack", 1],
  ["Spacious Pouch (Type I)", 1, "f5407af0-22f3-4647-b5dd-2e64971c24e9"],
  ["Healing Potion (Lesser)", 2, "d983db53-7add-44a5-b001-c4fbf196556e"]
],
"equipmentContainers": {
  "f5407af0-22f3-4647-b5dd-2e64971c24e9": {"containerName": "Backpack", "bagOfHolding": false, "backpack": true, "augmentations": false},
  "d983db53-7add-44a5-b001-c4fbf196556e": {"containerName": "Spacious Pouch (Type I)", "bagOfHolding": true, "backpack": false, "augmentations": false}
}
```

Pathbuilder itself produces the row form (its capture has `Spacious Pouch I` as an item inside `Probe Pack`), so
nothing new is invented; what is new is that the row *is* the item of another bucket. Pathmuncher places the pouch
item in the Backpack and the potions in the bucket paired with the pouch, so Foundry gets real nesting (tested;
Foundry pf2e supports nested containers).

**Limitation (tested):** which row is a bucket's item is said only by name. Pathmuncher pairs a bucket with the row
whose *Pathmuncher-renamed* name equals `containerName` (section 1.1.2), so `Backpack` pairs but `Spacious Pouch
(Type I)` does not: Pathmuncher then makes a separate top-level container named `Spacious Pouch (Type I)` for the potions and leaves
the pouch item empty inside the Backpack. Nesting in Foundry is exact for plain item names and best effort otherwise.
The explicit bucket-to-row link, which Pathbuilder's format cannot express, is the only container data left in
`critcrafter.gear.containers`. Weapons, armor and shields have no container field in Pathbuilder's format, so their
location stays in `critcrafter.gear.items[].in`.

The **Not carried** bucket (item-less, section 2.2) becomes a plain container in Foundry, and its contents count toward
Bulk there (`EquipmentBuilder.js` L91-L99). Owner: acceptable.

## 2. Diverging from Pathbuilder: `build.critcrafter`

### 2.1 Naming scheme

- **One key, `critcrafter`, inside `build`.** Inside `build` so it survives consumers that keep only `build`
  (Pathmuncher stores the whole build in an actor flag; Strength of Thousands stores `build`). One key rather than
  `critcrafterGear`, `critcrafterPets`… so there is one place to version and one name that cannot collide with a future
  Pathbuilder field.
- Below it: **lowerCamelCase**, nouns taken from Pathbuilder's own vocabulary where one exists (`variants`, `gear`,
  `containers`, `runes`, `spellSources`), values in Pathbuilder's styles (rune tier names like `"greaterStriking"`,
  display names for spells and items, capitalised attribute names).
- **Rows are referenced, never copied:** `["equipment", 3]`, `["weapons", 0]`, `["armor", 2]`, indexes into the same
  `build`. Container buckets by their `equipmentContainers` uuid.
- **Nothing here repeats a Pathbuilder field that already says it correctly**; everything here is optional, and a
  consumer that ignores it sees a valid, correct Pathbuilder export.

### 2.2 Shape

```json
"critcrafter": {
  "v": 1,
  "schema": 1,
  "bundle": "2026-12-23",
  "projectionHash": "sha256:…",
  "variants": { "abp": false, "freeArchetype": true, "ancestryParagon": false, "proficiencyWithoutLevel": false },
  "gear": {
    "items": [
      { "row": ["equipment", 1], "worn": true },
      { "row": ["equipment", 3], "held": 1 },
      { "row": ["weapons", 2], "in": "f5407af0-22f3-4647-b5dd-2e64971c24e9" },
      { "row": ["armor", 2], "in": "critcrafter-not-carried" }
    ],
    "containers": {
      "f5407af0-22f3-4647-b5dd-2e64971c24e9": { "row": ["equipment", 6] },
      "d983db53-7add-44a5-b001-c4fbf196556e": { "row": ["equipment", 5] },
      "critcrafter-not-carried": { "row": null }
    },
    "runes": [
      { "row": ["weapons", 0], "pot": 1, "str": "striking", "dormant": [] }
    ]
  },
  "spellSources": [
    { "row": ["equipment", 3], "kind": "staff", "tradition": "primal", "automatic": true },
    { "row": ["equipment", 1], "kind": "attached", "tradition": "arcane", "spells": [["Shield", 0]] }
  ],
  "table": { }
}
```

| Key | Holds | Notes |
| --- | --- | --- |
| `v` | format version of this key | bump on breaking change |
| `schema`, `bundle` | the selections-record schema and rules-bundle versions the export was made with (#657) | |
| `projectionHash` | sha-256 of the canonical JSON of the projected Pathbuilder fields (`equipment`, `equipmentContainers`, `weapons`, `armor`, `money`, `resistances`, `pets`, `familiars`, `eidolons`, `constructs`, `followers`) | lets an import tell whether a third party edited the file (#676 §4.1) |
| `variants` | the Settings panel's variant toggles | Pathbuilder exports none (#674, [capture]); answers the map's "how variant choices are recorded" fog. The Pathbuilder-visible traces (`Free Archetype <n>` slot keys, `"Potency Bonus"`, PwL numbers) are still written correctly, so consumers that infer variants (Pathmuncher's `detectVariants`) still infer right |
| `gear.items[]` | per-row state Pathbuilder has no field for: `worn` (non-armor), `held` (hands, 0-2), `in` (bucket uuid for weapons, armor and shields, which have no container field) | only rows with something to say; armor `worn` stays in `armor[].worn`. Held never reaches Foundry (Pathmuncher never marks equipment held); owner: acceptable |
| `gear.containers` | bucket uuid → the equipment row that is the container item (`null` for an item-less bucket such as Not carried) | only the link Pathbuilder's format leaves to name matching. Nesting itself is **not** here: it is the parent uuid in the container item's own row (section 1.8) |
| `gear.runes[]` | under ABP only: the item's real fundamental runes (`pot`, `str` or `res`) that the projection overwrote, and property runes over the slot count (`dormant`) | where the real rune state lives (ruling) |
| `spellSources[]` | the item to spell link: `kind` (`staff`, `wand`, `attached`), `tradition`, `automatic` (spells come from the item's rules data), `spells` as `[name, rank]` for attached spells and custom sources | the merged spell lists still go into `Other Spells (Staves etc)` as #676 decided |
| `table` | table state (#661): HP, temp HP, conditions, slots and focus spent, shield raised, pets' HP | optional; see owner question 4 |

Not-carried items keep #676's projection: an item-less bucket `critcrafter-not-carried` named `Not carried`, so
consumers show the grouping.

## 3. Import mapping

### 3.1 CritCrafter's own export (has `build.critcrafter` with a known `v`)

1. If `projectionHash` matches, rebuild from Pathbuilder's fields plus `critcrafter` exactly: nicknames from `display`
   (weapons, armor) and the trailing objects, invested from `"Invested"`, pets from the arrays, variants from
   `variants`, real runes from `gear.runes` (ABP values in `pot`/`str`/`res` ignored), locations and links from `gear`
   and `spellSources`.
2. If it does not match, someone edited the file: treat it as a Pathbuilder export (3.2), still take `variants`, list
   "edited outside CritCrafter" in the import-differences list.

### 3.2 A Pathbuilder export (or a stale key)

| Field | Import rule |
| --- | --- |
| `equipment[i]` | parse by element type, not position: a string that is a key of `equipmentContainers` → container; `"Invested"` → invested **only if the item has the Invested trait** (ignored otherwise, ruling change); an object with `display` → nickname. Lengths 2 to 5 are legal. |
| `resistances` | **ignored**; the engine recomputes (ruling change). If the file's list differs from the engine's, one import-differences line. |
| ABP detection | ABP is on when `mods.Perception` or `mods["Kineticist Impulse Attack"]` has a `"Potency Bonus"`, or a save has `"Potency Bonus"` **without** `"Item Bonus"`. A save with both and no other signal is Pathbuilder's stale bug: ABP off, the potency ignored, one import-differences line. ABP at level 1 leaves no trace and imports as off. |
| `weapons[]`, `armor[]` under ABP | `pot`, `str`, `res` are ABP values: import **no** fundamental runes (GM Core removes them under ABP); property runes from `runes` as usual. |
| `weapons[].display` | nickname when it differs from the label Pathbuilder would generate (#676 §4.2). |
| `armor[]` | name from the row, cross-checked against `prof` for the worn-name bug (#676); `display` never a nickname (Pathbuilder has none) unless it is neither the generated label nor an item name. |
| `pets[]`, `familiars[]` | as today (nickname parsing per `pet-export-shapes.md`); familiar abilities with `(Option)` split into ability and option. |
| `eidolons[]`, `constructs[]`, `followers[]` | absent in Pathbuilder exports: pets are derived from `specials`/`feats` as the sheet function does, choices left open (or copied from the viewer's stored pet answers once, #650). When present (a CritCrafter file edited by hand, or a future Pathbuilder), read them, and check `eidolons[].animal` against `specials`; a mismatch is an import-differences line. |
| `containerName` | pair a bucket with an item row via `critcrafter.gear.containers` when present, else as #676 §4.2; when `containerName` differs from the paired item's name, it becomes that item's nickname. |
| nesting | a paired container item whose row names another bucket's uuid is nested in that container (section 1.8). |
| `"Invested"` on a contained row | cannot be produced by CritCrafter; from other sources, import the item as not invested and say so in the import-differences list (editor rule: invested items are not in containers). |
| Free Archetype, Ancestry Paragon | from slot keys, as #674 says. |

## 4. Consumer tolerance

Crafted files (all in `docs/research/export-conventions/`, each made from a real capture or fixture by changing only the
shapes under test):

| File | Made from | Exercises |
| --- | --- | --- |
| `gear-fighter-20.json` | `probe-gear-fighter-20.json` | trailing `display` at index 2, 3 and 4; `"Invested"` only on investable items (and absent on the un-invested Doubling Rings); armor and shield nicknames in `display`; fixed armor names; corrected `resistances`; nested container item; Not-carried bucket; `critcrafter` key |
| `abp-on-level10.json` | `variants-2-abp-level10.json` | ABP projection with a real Flaming rune; `critcrafter.gear.runes` |
| `abp-off-level10.json` | `variants-3-abp-off-level10.json` | no stale `"Potency Bonus"` |
| `pets-druid.json` | `pets-druid-companion-familiar.json` | companion nickname; pet equipment with `"Invested"` and `display`; familiar `"Skilled (Stealth)"`, `"Fast Movement (Climb)"`; `constructs[]`, `followers[]` |
| `eidolon-summoner.json`, `eidolon-summoner-level5.json` | `pets-summoner-eidolon.json`, fixture `summoner-eidolon-level5.json` | `eidolons[]` with and without boosts |

| Consumer | How tested | Result |
| --- | --- | --- |
| **CritCrafter sheet function** | **[tested]** every crafted file and its source posted through `createSheetHandler` (real handler, synthetic corpus, `functions/critcrafter/test/*` helpers), schema-validated | All 200 and schema-valid. Gear: every equipment row resolves with the right name and quantity whatever its tail; armor rows now show `Full Plate`, `Chain Mail` instead of three `Breastplate`s; saves, strikes and Bulk otherwise unchanged; no new warnings. Pets: companion named `Bristle`, pet equipment read; `eidolons[]`, `constructs[]`, `followers[]`, `critcrafter` ignored (no warnings). **ABP: every `"Potency Bonus"` is dropped with `mods_unknown_type`** (`derived/stat.js` L73-L106) and `Kineticist Impulse Attack` gives `mods_unknown_label`: the L10 ABP fighter's Fortitude shows 17 where the rules give 18, Perception likewise. Same for Pathbuilder's own ABP capture. The clean ABP-off file gives the same numbers as Pathbuilder's stale one with no warnings (the stale bonus was masked only because it was dropped). **Familiar `"Skilled (Stealth)"`**: no crash, but the Skilled and Fast Movement effects and questions vanish. |
| **Viewer** | [read] | Reads only the sheet the function returns, so it inherits the rows above; nicknames never reach it (the function ignores `display` and trailing objects). |
| **Pathmuncher** (`0a049efc`) | **[tested]** its own `BuildParser` (`getBuildFromJson`, `normaliseSource`, `detectVariants`, `nameMap`, `fixUps`), `BFFBuilder` (`companions`, `hasEidolon`, `companionName`), `ImportReport.unimportedPets` and `PetShop.abilityMatch` run in Node with Foundry globals stubbed; four private `EquipmentBuilder` methods transcribed line for line (container placement L120-L126, invested L177-L182, weapon name L429-L433, armor name L504) | All accepted. Trailing `display` object: at index 2 it becomes a container id that matches nothing, item stays top level; at index 3/4 ignored. Invested only where written. Contained items placed; the Backpack bucket pairs with its row; `Spacious Pouch (Type I)` does not pair (Pathmuncher renames it before comparing) and gets a separate empty container: best effort, as with Pathbuilder's own named buckets. Armor and shield nicknames become the Foundry item names (`Old Faithful`, `Dented Lid`). Companion `Bristle - Young Badger` → actor name `Bristle`. Familiar options parsed into base ability plus choice. New arrays and `critcrafter` are ignored but kept in the actor's source flag. Eidolon still built from `specials` with guessed choices (it does not read `eidolons[]`). Under ABP Pathmuncher etches the projected values as runes, exactly as with Pathbuilder's own ABP exports. |
| **Wanderer's Guide** (`e9659d36`) | **[tested]** `convertPathbuilderToFTC` (lines 65-194) extracted verbatim into a scratch file and run; `importFromFTC` (needs its content database) **[read]** lines 274-330 | Converter succeeds on every file; it reads only `equipment[i][0..1]`, `weapons[].name`, `armor[].name`, `money`, casters (lines 140-165), so tails, `display`, new arrays and `critcrafter` are invisible. Fixed armor names improve its name matching. |
| Strength of Thousands, other Pathbuilder consumers | [read] via #646 only | SoT reads equipment names and pet names; nothing here changes those. The others listed in #646 (Charkeeper, Pioneer VTT, rpg-sage, Fantasy Grounds, Roll20) were not read. |

## 5. Risks

1. **Unread consumers and tuple tails.** A consumer that joins or string-formats every tuple element would print
   `[object Object]` for the nickname object. None of the three read does; the others in #646's list are unread.
2. **Sheet function versus "untouched in the MVP" (#656).** Three gaps, all additive fixes in the function:
   `"Potency Bonus"` as a bonus type plus the stale-bug rule and the `Kineticist Impulse Attack` label (this also fixes
   today's viewer for Pathbuilder ABP characters); `"(Option)"` parsing for familiar abilities; showing nicknames.
3. **Pathmuncher container pairing** depends on its rename tables; nested containers in Foundry are exact for plain
   item names and best effort for parenthesised or renamed ones (section 1.8).
4. **New `build` keys** (`eidolons`, `constructs`, `followers`, `critcrafter`) could meet a future Pathbuilder field
   of the same name with another shape. For the three arrays that is the intended outcome (a guide Pathbuilder could
   follow); the importer validates them rather than trusting them.
5. **ABP details not captured** (unworn armor, multiple weapons, shields, skill potency label): the projection may
   differ from Pathbuilder's in those spots until a capture confirms it.
6. **Table state in a shared export** reaches Pathmuncher's actor flags and anyone the file is sent to.

## 6. Open questions for the owner

1. **`constructs[]` and `followers[]`**: sibling arrays named after Pathbuilder's own pet types (recommended), or only
   `eidolons[]` with constructs and followers under `critcrafter`? And are swarm and horde nicknames wanted at all?
2. **Familiar options**: Pathbuilder's `"Skilled (Stealth)"` form in `abilities` (recommended; needs the small
   sheet-function parse), or bare names plus a side field such as `abilityChoices: {"Skilled": "Stealth"}` on the
   familiar so the function stays untouched?
3. **Sheet-function fixes in the MVP**: accept the `"Potency Bonus"` fix (it is a live viewer bug for ABP characters)
   and, if 2 goes that way, the option parse? Show nicknames in the viewer?
4. **Table state in the export** contradicts [#661](https://github.com/enmaku/portfolio-site/issues/661) ("separate from
   the character and export"). Proposal: `critcrafter.table` only in a file export the user asks for (backup or move
   to another device), never in the published share-key export.
5. **Round-trip completeness** (a done criterion in #665): the per-stat custom modifiers (#659), Unsupported entries'
   raw tuples and import baselines (#657) are not in this key. Add them as `critcrafter.modifiers` and so on, or carry
   the whole selections record, or keep round-trip to sync only?
6. **Eidolon attacks**: does the editor model the eidolon's attack choices? If not, `attacks` stays `[]`.
7. **One more ABP capture** in the paid account (unworn armor, two weapons, a shield, a skill potency pick at level 3+)?
8. **Non-investable worn items** (backpack, holy symbol): without `"Invested"` they import into Foundry with the
   compendium's defaults, often not in a slot, so not equipped. Accept that, or find another way to mark them worn
   (pending owner decision; section 1.2).

## 7. What this answers on the map

- *Variant recording* ("how variant choices are recorded in the export"): answered, `critcrafter.variants` plus correct
  Pathbuilder traces.
- *Gear export leftovers*: Not-carried and item-less buckets are settled (`gear.containers` with `row: null`; a plain
  container counting Bulk in Foundry, accepted); container nesting is in Pathbuilder's own format; whether
  the viewer shows nicknames is now owner question 3; remaster extradimensional Bulk is still a data-model question.
- *Spellcasting projection*: only the item part (`spellSources`) is settled; heightened and repeat preparations,
  higher-rank repertoire entries, signature spells and house-rule casters remain fog.

## Sources

- Captures: `research/pathbuilder-probe-captures` `docs/research/pathbuilder-probe-captures.md` and its 11 JSON files.
- Fixtures on `main`: `docs/critcrafter/fixtures/pathbuilder-exports/` (`witch-familiar-skilled-resistance.json`,
  `animal-companions-*.json`, `many-pets-oracle.json`, `taraan-skyseeker.json`, `summoner-eidolon-level5.json` and its
  answers file).
- Earlier research: `research/gear-export-projection` (#676), `research/rune-rules` (#672, §4 ABP and §6),
  `research/variant-rules` (#674), `research/pathbuilder-compatible-json-contract` (#646),
  `research/pet-export-shapes` (`docs/critcrafter/research/pet-export-shapes.md`),
  `research/pathbuilder-export-inventory` (`pathbuilder-records/docs/03-character-model.md` §5.5).
- CritCrafter on `main`: `functions/critcrafter/derived/stat.js` (MOD_TYPES, mods index), `derived/saves.js`,
  `derived/gear.js`, `assemble.js`, `pets/detect.js`, `pets/animalCompanion.js` L150 and L192-L196, `pets/index.js`
  L85-L90, `pets/kinds/familiar.js` L96-L106, `pets/answers.js`, `docs/critcrafter/SPEC.md` (Pets tab, Pet answers).
- Pathmuncher `0a049efcd20c4eb875d3ef57e27d24cc21a795bb`: `src/app/BuildParser.js` L33-L71, L109-L138;
  `src/app/EquipmentBuilder.js` L90-L126, L177-L182, L429-L433, L504; `src/app/BFFBuilder.js` L60-L63, L104-L155;
  `src/app/ImportReport.js` L173-L184; `src/app/PetShop.js` L66-L90, L138-L140; `src/app/CompanionChoices.js`;
  `src/app/Seasoning.js` L73-L79; `src/data/equipment.js` REWRITES (L228-L246) and `EQUIPMENT_RENAME_MAP` L347.
- Wanderer's Guide `e9659d36aebc576d302ddd71637ce7780ab50c87`:
  `frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts` lines 6-63 (`json?.success`), 65-194;
  `frontend/src/process/import/ftc/import-from-ftc.ts` lines 274-330.
- Editor prototype README on `prototype/critcrafter-editor-layout` (Pets, Gear and inventory, Settings).
