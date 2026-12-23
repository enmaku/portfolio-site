# Gear and inventory: projection into Pathbuilder's export, and import back

Research ticket [#676](https://github.com/enmaku/portfolio-site/issues/676), child of wayfinder map
[#639](https://github.com/enmaku/portfolio-site/issues/639) (CritCrafter Desktop). Researched 2026-12-23. Branch
`research/gear-export-projection`; not for merge.

**Question.** How each part of the gear model decided in
[What does gear and inventory look like in the desktop editor?](https://github.com/enmaku/portfolio-site/issues/668)
(sections Worn and held / Carried / Not carried, nested containers, worn / held / invested, nicknames, staves and wands
as automatic spellcasting sources, spells attached to any item, coins, Unsupported entries) projects into the
Pathbuilder export (`equipment`, `equipmentContainers`, `weapons`, `armor`, `money`, `spellCasters`), how an import maps
back, and what consumers require. Runes are out of scope (rune rules research,
[#672](https://github.com/enmaku/portfolio-site/issues/672)).

## Method and sources

Read-only. Evidence tags used below:

- **[fixture]** the 26 committed Pathbuilder exports in `docs/critcrafter/fixtures/pathbuilder-exports/` (plus two
  answer files). Only six carry gear (`anya`, `cy-an-copperbottom`, `lithrei-woeborn`, `solanum-calabash`,
  `taraan-skyseeker`, `many-pets-oracle`); `many-pets-oracle.json` is the only one with magic items, runes, three
  bag-of-holding containers and rune-labelled weapon `display` values (none is user-renamed).
- **[bundle]** Pathbuilder's own public client bundle, `Pathbuilder2eWebRemastered112.0.js` from the public CDN
  (`pathbuilder2e-data.b-cdn.net`), one plain GET, 4,201,003 bytes, sha256 `5fddc443…bbba7ac`: the **same file** that
  [#631](https://github.com/enmaku/portfolio-site/issues/631) read, so offsets are comparable. Kept in a scratch
  directory, not committed. Cited as `@offset` (the file is one minified line). No pathbuilder2e.com endpoint was called
  and no browser was used. Version 112.0 may be older than the live app; the fixtures are consistent with it.
- **[src]** consumer source: CritCrafter sheet function (`functions/critcrafter/assemble.js`, `derived/gear.js`,
  `derived/spells.js`) and viewer (`src/features/critcrafter/`) on `origin/main`; Wanderer's Guide
  `frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts` and `frontend/src/process/import/ftc/import-from-ftc.ts`
  at `e9659d3` (2026-12-22; GPL, read to learn only, nothing copied); Pathmuncher `src/app/BuildParser.js`,
  `src/app/EquipmentBuilder.js`, `src/app/SpellBuilder.js` at `0a049ef` (same commit as #646).
- **[doc]** `docs/critcrafter/SPEC.md`, `src/features/critcrafter/CONTEXT.md`, `pathbuilder-records/docs/03` and `04`
  (branch `research/pathbuilder-export-inventory`), the #646 contract doc (branch
  `research/pathbuilder-compatible-json-contract`), and the gear prototype README and `gear-prototype/gear.js` (branch
  `prototype/critcrafter-editor-layout`).

Pathbuilder is never a rules source here; only its export format is studied.

## Summary

1. **The export's gear is much thinner than CritCrafter's model, but the losses are well-defined.** Containers are
   flat in the export (an equipment row names one container UUID; containers have no parent), only equipment rows can be
   in a container (weapons, armor and shields have no container field although Pathbuilder tracks it internally), there
   is no Not carried, no held state, worn exists only on `armor[]` rows, and **only weapons have a nickname slot**
   (`display`). Everything else rides in one namespaced key, proposed `build.critcrafterGear`.
2. **`"Invested"` is a real flag, not noise.** The bundle shows Pathbuilder's `PlayerEquipment.invested` defaults to
   `true` and is emitted as the literal `"Invested"` only while true; the UI lets the user toggle it only on items with
   the Invested trait. So: on an investable item, present means invested and absent means not; on any other item it is
   always present and meaningless. This corrects `13-export-field-inventory.md` and `SPEC.md` ("not a flag"), and means
   2-element tuples `[name, qty]` and 3-element `[name, qty, uuid]` are legal Pathbuilder output.
3. **Nicknames.** Weapon `display` is Pathbuilder's own `nameOverride` when set, else a generated label
   (`+1 Striking Flaming Longsword (x2)`); a CritCrafter weapon nickname goes there exactly. Armor `display` is always
   generated in Pathbuilder (no override exists) and shield `display` is always `""`, but Pathmuncher names the Foundry
   item from any non-empty `display`, so armor and shield nicknames can also go in `display`. Equipment rows have no
   name slot. **`name` must always stay the real item name**: every consumer resolves items by it.
4. **Item spells go into the single `Other Spells (Staves etc)` pseudo-caster**, which is how Pathbuilder represents
   staves, wands and scrolls (one optional caster, fixed tradition `arcane`, ability `cha`, free-form ranks). Live rules
   staves, wands and items with attached spells all merge into it; the item link, kind, charges and per-source tradition
   ride in the namespaced key. On a Pathbuilder import, spells an imported staff or wand already grants are dropped as
   duplicates of the automatic source; the rest become one custom spellcasting source flagged in the import-differences
   list. Spells are never guessed onto an arbitrary item.
5. **Coins and quantity are lossless.** `money` is `{cp, sp, gp, pp}` integers. Quantity is `equipment[i][1]` and
   `weapons[].qty`; Pathbuilder hardcodes `armor[].qty` to 1.
6. **Consumer requirements are small but have sharp edges:** Wanderer's Guide throws unless `equipment`, `weapons`,
   `armor` are arrays, `money` an object, and **every caster has `spells` and `prepared` arrays**; Pathmuncher crashes
   unless **every weapon has a string `display`**, and links a container to its item only when `containerName` equals the
   item's name. The CritCrafter sheet function ignores containers, invested, worn (except for AC) and `display`.
7. **Bug found in Pathbuilder's exporter:** every armor row's `name` is the *worn* armor's name, not the row's own
   (`many-pets-oracle.json`: an unworn light `Wasp Guard` exported as `name: "Explorer's Clothing"`, `prof: "light"`).
   Imports must cross-check `name` against `prof` and fall back to `display` for unworn armor.

## 1. What Pathbuilder actually stores and exports

### 1.1 Equipment rows

Internal `PlayerEquipment` serialised fields [bundle @1567500–1568200]: `stowed, inContainerID, amount, mapInvModSel,
bulkOverride, firebaseID, name, quantity, invested`, with constructor defaults `quantity = 1`, **`invested = true`**.

Export loop [bundle @2046216]:

```
for each equipment item K:
  J = lookup(K.name)                       // rules data or custom item
  if J != null:
    row = [J.name, K.quantity]
    if K.inContainerID != null: row.push(K.inContainerID)
    if K.invested:               row.push("Invested")
    equipment.push(row)
```

Consequences:

- The exported name is the **data entry's name**, not anything the user typed. Pathbuilder has **no nickname for
  equipment**; the displayed name (`cab`) is the data name [bundle @2681998].
- An item whose lookup fails is **silently left out of the export**.
- Tuple lengths 2, 3 and 4 are all possible: `[name, qty]` (top level, uninvested), `[name, qty, "Invested"]`,
  `[name, qty, uuid]` (contained, uninvested), `[name, qty, uuid, "Invested"]`. The fixtures only show the "Invested"
  forms (73 of 73 rows), because nothing in them is an un-invested investable item.
- The invest toggle and the "(Invested)" label appear only when the item's traits include `invested`
  [bundle @795204, `ID()`: `Oi(traits,"invested") && (_._v = new GD(t,i))`, label `" (<i>Invested</i>)"`]. `GD.ulm`
  flips `invested` and adds or removes the item's effects [bundle @1247538].
- `stowed`, `bulkOverride` and `mapInvModSel` are not exported.

### 1.2 Containers

`EquipmentContainer` = `{containerName (default "Unnamed Container"), bagOfHolding, backpack, augmentations}`
[bundle @1538328], stored in `hashMapEquipmentContainers` keyed by UUID and exported verbatim as `equipmentContainers`.

- **A Pathbuilder container is not an item.** It is a named bucket made with "Add Container" (the "Container Options"
  dialog). Its own Bulk comes from whatever item row the user also added, if any. `many-pets-oracle.json` has three
  bag-of-holding containers (`Spacious Satchel`, `Poisons Pocket`, `Weapons Pocket`) and one `Spacious Pouch I` item
  [fixture]; `taraan-skyseeker.json` has an empty `Smuggler's Sack` container while `Sack` and `Smuggler's Sack II` are
  loose rows [fixture]. `containerName` is free text.
- **No nesting**: a container has no parent field, and an equipment row names one UUID.
- Bulk: Pathbuilder zeroes a container's contents when `bagOfHolding`, and subtracts 2 when `backpack` [bundle
  @1537700–1538300]. `augmentations` is a Starfinder flag.
- Internally weapons, armor and shields also carry `inContainerID` and Pathbuilder counts their Bulk in the container
  [bundle, same function, `mq(i, a.r3a_1, o)`], but the export objects for them have **no container field**.

### 1.3 Weapons

`WeaponObject` [bundle @2051848, `xft`]: `name` = data name, `qty` = amount, `display` = `cab()`. The display function
[bundle @3593299, `qcj`]:

```
if nameOverride != null: return nameOverride
label = specific item whose runes match ? its name :
        (potency>0 ? "+N " : "") + strikingName + propertyRunes... + material + " " + baseName
label += hasSomething ? " (+)" : ""      // x3b_1, likely the "+" special-weapon marker
label += qty > 1 ? " (xN)" : ""
label += use2H ? " (2h)" : ""
```

So `display` is the user's nickname verbatim when set (no suffix added), otherwise a generated label
(`+1 Merciful Exquisite Sword Cane` [fixture]). There is no held or worn state on weapons.

### 1.4 Armor and shields

`ArmorObject` [bundle @2051193, `Sft`; shields `Cft`]:

- Body armor: rows for the worn armor (`worn: true`, skipped when it is `Unarmored`) and every other armor
  (`worn: false`). `qty` is **hardcoded 1**. `display` = generated label (`yaa`, @2572441): specific item name when its
  runes match, else `+N Resilient PropertyRunes Material Base`; **there is no name override for armor**.
- **Bug:** `name` is taken from the character's worn armor (`y1p_1.f90(character)`), not from the row, so every unworn
  armor row carries the worn armor's name while `prof`, `pot`, `res`, `runes` and `display` are the row's own.
  `many-pets-oracle.json` row 2: `name: "Explorer's Clothing"`, `prof: "light"`, `display: "Wasp Guard"` [fixture].
  (`Leather` and `Studded Leather` are renamed to `… Armor` at this step.)
- Shields: `name` = data name, `prof: "shield"`, `display: ""`, `worn` = this is the equipped shield (one at most).

### 1.5 Money

`{cp, sp, gp, pp}` integers, always present [fixture, all 26].

### 1.6 `Other Spells (Staves etc)`

One optional caster, switched on by the option "Add generic caster for staves etc?" [bundle @510721], constructed as
prepared, tradition index 0 (`arcane`), ability 5 (`cha`), free-form rank entry, zero slot table [bundle @1941299].
Wands, staves and scrolls in the inventory **do not add spells**; the user types them in [doc 04 §6]. Every fixture that
has it shows `magicTradition: "arcane"`, `ability: "cha"`, `perDay: [1,1,0,…]`, `prepared: []` and `proficiency` equal
to the character's arcane rank (0 or 2) [fixture]. There is never more than one.

## 2. What consumers require of these fields

| Consumer | Reads | Requires (else fails) | Notes |
| --- | --- | --- | --- |
| **CritCrafter sheet function** [src] | `equipment[i][0..1]`, `weapons[].name, qty, prof, pot, str, die, damageType, attack, damageBonus, display` (display only to match `specificProficiencies`), `armor[].name, qty, prof, pot, res, worn`, `money` (Bulk only), `spellCasters` | `build` is an object; everything else is `arr()` / `num()` guarded | Resolves items **by `name`** against the corpus (aliases include Pathbuilder labels); misses go to Gear name-only. Ignores containers, `"Invested"`, Not carried and `display` for showing names (`SPEC.md`: "container structure … the `"Invested"` flag" deliberately left out). Bulk counts every row regardless of container or equip state. `Other Spells` caster gets null attack and DC plus a warning and no slot boxes. `Wand of <Spell>` and `Scroll of <Spell>` equipment rows resolve to the item plus the linked spell. Table-state keys are `<section>:<normalised name>#n`, so a stable `name` keeps viewer tracking stable. |
| **Viewer** [src] | the sheet, never the export | n/a | Shows what the function returns: no nicknames, no containers, no invested marks; weapons start put away. Per [#650](https://github.com/enmaku/portfolio-site/issues/650) it relays the produced export unchanged. |
| **Wanderer's Guide** [src] | `equipment.map(d => {name: d[0], level: d[1]})`, `weapons.map(name)`, `armor.map(name)`, `money.cp/sp/gp/pp`, every caster's `spells[].list` and `prepared[].list` with `source = caster.name` | `equipment`, `weapons`, `armor` arrays; `money` object; **each caster's `spells` and `prepared` arrays** (iterated unguarded); else a generic "Import failed" | Matches items by name; **passes equipment qty as the item level**, so an equipment row imports only when qty equals the item's level (most qty-1 level-0 gear is silently dropped). A Wanderer's Guide bug, not ours to work around. Containers, invested, worn, display ignored; WG sets equipped/invested from its own item data. Spells from `Other Spells (Staves etc)` import with that source label. |
| **Pathmuncher** [src] | equipment tuples, `equipmentContainers`, weapons incl. `display`, armor incl. `worn`, `display`, `qty`, `money`, casters | `normaliseSource` defaults missing arrays/objects; **`weapons[].display` must be a string** (`data.display.startsWith("Large ")` unguarded) | 3-tuple with `"Invested"` → `invested: true`, carried `worn`, in slot; 4-tuple → placed in the container, `stowed`, never invested; links a container to the equipment row whose (renamed) name **equals `containerName`**, otherwise creates a separate container item from `containerName`. A weapon's non-empty `display` becomes the Foundry item name (unless it starts with `Large ` or is on an ignore list); armor and shield `display`, if non-empty, also becomes the name. Nested containers work if a container's own row carries a parent UUID (Foundry supports nesting). Makes one spellcasting entry per caster, using the caster's own `magicTradition` for non-class casters. |
| **Strength of Thousands** [doc #646] | equipment names for cards | nothing gear-specific | Ignores qty, containers, invested. |

Also from #646: no consumer rejects unknown keys inside `build`, so a namespaced key is safe.

## 3. Projection: CritCrafter → export, field by field

Item model assumed (gear prototype, `gear-prototype/gear.js`): `uid`, content `id`, `name`, `nickname?`, `qty`, `in`
(container uid, `'stash'` for Not carried, or none), `worn`, `on` (held / equipped), `invested`, `magic?`
(`{kind: staff|wand, tradition, charges, spells[{id, rank}]}`), `unsupported?` (raw tuple or object), `imported`.

General rule: **every row's `name` is the item's real name** (the bundle entry's name in the form consumers resolve:
remaster Foundry names, which the sheet function, Pathmuncher and Wanderer's Guide all match; the alias table covers
Pathbuilder labels on the way in). Nicknames never go in `name`.

### 3.1 Which array an item goes to

| CritCrafter item | Export array |
| --- | --- |
| weapon (including staves and wands that are weapons, and unarmed items Pathbuilder lists as weapons, such as handwraps) | `weapons[]` |
| body armor, including clothing worn as armor | `armor[]` |
| shield | `armor[]` with `prof: "shield"` |
| everything else (containers, worn items, consumables, wands, scrolls, staves that are not weapons) | `equipment[]` |
| Unsupported entry | the array and shape it was imported from, raw tuple or object as kept (#657) |

Whether a staff item exports as a weapon row, an equipment row, or both is an open question (section 7).

### 3.2 `equipment[]`

`[name, qty, containerUuid?, "Invested"?]`:

- `qty`: the item's quantity.
- `containerUuid`: present when the item is inside a container (see 3.3); the uuid of its **immediate** container.
- `"Invested"`: emit it **exactly as Pathbuilder would**: always for items without the Invested trait (Pathbuilder's
  default `true` is never toggled on them), and for investable items only while invested. This keeps the produced file
  diff-clean against Pathbuilder fixtures and keeps Pathmuncher's reading unchanged.
- Worn-ness of a non-armor item (a hat, a backpack) has no field. Investment implies worn for consumers that care
  (Pathmuncher marks invested 3-tuples as worn). Held items (a wand in hand) have no field; held is table state (#661).

### 3.3 Containers, nesting and Not carried

For each CritCrafter container item:

1. its own **equipment row** (with its parent container's uuid if it is itself inside a container: Pathbuilder never
   emits this, but every consumer tolerates it, and Pathmuncher then nests the containers in Foundry);
2. one **`equipmentContainers` entry** keyed by the item's `uid` (a stable UUID string), with
   - `containerName`: the item's **real name**, not its nickname, so Pathmuncher pairs the row with the container
     (a nicknamed `containerName` makes Pathmuncher create a second container item and leave the first empty);
   - `backpack: true` for items under the backpack Bulk rule, `bagOfHolding: true` for extradimensional containers whose
     contents do not count, from catalogue data; `augmentations: false`.

Known losses: two containers with the same real name are ambiguous to Pathmuncher (it pairs both rows with the first
match); weapons, armor and shields inside a container export as loose (no container field), so their location rides
in the namespaced key.

**Not carried**: Pathbuilder has no such state. Recommendation: emit an **item-less container** (Pathbuilder makes
those itself) keyed `critcrafter-not-carried`, `containerName: "Not carried"`, both flags false, and give every
Not-carried equipment row that uuid (items nested deeper keep their own container's uuid). Consumers show the
grouping (Pathmuncher makes a plain container named "Not carried"); nothing is dropped. Bulk in consumers still counts
those items (the sheet function counts all rows anyway), which is the accepted loss. Not-carried weapons and armor go
loose. The namespaced key is authoritative on re-import.

### 3.4 `weapons[]`

All 16 keys, `name` real, `qty` real. `display`: **the nickname exactly** when set (Pathbuilder's `nameOverride`
semantics match the decided "a nickname replaces the shown name, no suffix"), otherwise the label Pathbuilder would
generate (potency, striking, property runes, material, base name, `(xN)` when qty > 1, `(2h)` when gripped two-handed).
The label format belongs to the rune work (#672, #673); a plain base name is an acceptable fallback. **Never null or
missing** (Pathmuncher crashes). Numbers (`attack`, `damageBonus`, `die`, `pot`, `str`, `runes`) come from the engine.

### 3.5 `armor[]`

- One row per body armor and shield item, the worn one first, as Pathbuilder orders them. `worn`: `true` for the worn
  body armor and the equipped shield, else `false`. `acTotal` must match the worn armor.
- `name`: the row's own real name (do **not** reproduce Pathbuilder's worn-name bug). `qty`: real quantity (Pathbuilder
  hardcodes 1; Pathmuncher reads `qty`, so the real value is better for consumers).
- `display`: body armor: the nickname when set, else the generated label; shield: the nickname when set, else `""`
  (Pathbuilder's value). Pathmuncher uses non-empty `display` as the Foundry name; nobody else reads it.

### 3.6 `money`

`{cp, sp, gp, pp}` from the four coin inputs, integers. Lossless. Coin Bulk (1,000 coins = 1) is computed by consumers.

### 3.7 Item spells, staves and wands → `spellCasters`

Emit **one** `Other Spells (Staves etc)` caster when at least one item spellcasting source is live (a rules staff or
wand whose tradition the character casts, or an item with attached spells, whatever the Attach-spells editor option),
and omit it otherwise:

- `spells`: 11 rank groups `{spellLevel: 0..10, list: [...]}`, each item spell at the rank it is cast from the item
  (a wand's rank, a staff's listed rank). Spells from several items merge; a spell repeated at the same rank is listed
  once.
- `prepared: []`, `blendedSpells: []` (Wanderer's Guide needs the arrays).
- `spellcastingType: "prepared"`, `innate: false`, `focusPoints: 0`.
- `magicTradition`: the item sources' tradition when they all share one, else the tradition of the first source in
  Spells-tab order. Pathbuilder always writes `arcane`, but Pathmuncher uses this value for the entry's tradition, so
  the real one serves consumers better. All per-source traditions ride in the namespaced key.
- `ability` and `proficiency`: the character's casting ability and rank for that tradition (the sheet function ignores
  both for this caster).
- `perDay`: copy Pathbuilder's observed `[1,1,0,0,0,0,0,0,0,0,0]` until checked (section 7); the sheet function and
  viewer show no slots for this caster.

Dim sources (a tradition the character does not cast) are not projected: the item stays in `equipment`, its spells do
not appear. The wand or staff equipment row is still emitted, and `Wand of <Spell>` rows already resolve to the spell in
the sheet function, so the viewer shows the spell twice (gear and Spells), as it does for Pathbuilder users today.

User-added custom spellcasting sources that stand for an item (a staff, wand or scroll entered by hand on the Spells
tab, per #662) go into the same caster. House-rule prepared or spontaneous casters do **not**: they are part of the
spellcasting projection fog on the map.

### 3.8 Unsupported entries

Re-emitted verbatim from the raw tuple or object kept at import (#657), in their original array. If the raw tuple named
a container uuid that no longer exists, drop the uuid (the item becomes top-level); if the user moved the item, write
the new container's uuid. Nothing is synthesised for them.

### 3.9 The namespaced key

Everything above that is lossy rides in **`build.critcrafterGear`**, following the `critcrafterPets` precedent (#646,
#657). Proposed shape:

```json
"critcrafterGear": {
  "v": 1,
  "hash": "<hash of the projected equipment, equipmentContainers, weapons, armor, money and the Other Spells caster>",
  "items": [
    {
      "uid": "…", "id": "<bundle content id or null>", "row": ["weapons", 2],
      "nickname": "Grandma's Dagger",
      "where": "worn" | "carried" | "notCarried", "in": "<container uid or null>",
      "worn": true, "invested": false,
      "magic": { "kind": "wand", "tradition": "arcane", "charges": 1, "spells": [{ "id": "…", "rank": 1 }] },
      "unsupported": null
    }
  ]
}
```

- `row` pairs each item with its exported row (array name and index); container items also pair through their uid,
  which is the `equipmentContainers` key.
- Held and charges spent are table state (#661) and are not exported. Whether worn is build data or table state is an
  open question (section 7); the export needs a worn armor either way, for `acTotal`.
- `hash` lets an import tell whether a third party edited the Pathbuilder fields after export (see 4.1).
- Whether this, `critcrafterPets` and a future spellcasting key should be one `critcrafter` key holding the whole
  selections record is an open question (section 7).

## 4. Import: export → CritCrafter

### 4.1 Own export (has `critcrafterGear`)

If `critcrafterGear.v` is known and `hash` matches the file's projected fields, rebuild the inventory from it (paired to
rows by `row` and container uids) and ignore the `Other Spells` caster (it is regenerated). If the hash does not match,
someone changed the file: fall back to 4.2 and say so in the import-differences list.

### 4.2 Pathbuilder export (or a stale key)

| Field | Maps to |
| --- | --- |
| `equipment[i]` | an item: `name` through the alias table to a bundle id (miss → Unsupported entry with the raw tuple); `qty`; container from a uuid element (any element that is a key of `equipmentContainers`); **invested** = item is investable and `"Invested"` present. Parse by element value, not position: lengths 2, 3 and 4 are all legal. |
| `equipmentContainers` | pair each container with an unpaired equipment row whose resolved name equals `containerName` (resolved through aliases too); else with the only unpaired container-capable item whose kind matches the flags (bag of holding ↔ extradimensional, backpack ↔ backpack), setting its **nickname** to `containerName` when it differs; else, if the container holds items, a generic container entry named `containerName` (zero Bulk, Pathbuilder's flags), marked imported and listed in import differences; else (empty and unpaired, like Taraan's `Smuggler's Sack`) drop it with a line in import differences. |
| contents with an unknown uuid | Carried, with an import-differences line |
| a container named `Not carried` with no item row | Not carried (CritCrafter's own projection, if the key was lost) |
| `weapons[i]` | an item by `name` (Unsupported on a miss); `qty`; **nickname** = `display` when it differs from the label Pathbuilder would generate for that weapon (section 1.3). If the label cannot be regenerated with confidence, treat `display` as a nickname only when, after stripping ` (xN)`, ` (2h)`, ` (+)`, it does not end with the base name. Location: Carried; held: none (#661, SPEC "every weapon starts put away"). |
| `armor[i]`, body | an item: if `worn` is false and `name`'s armor category disagrees with `prof` (the worn-name bug), resolve from `display` instead (specific-item names such as `Wasp Guard` resolve directly); otherwise from `name`. `worn` → worn. No nickname (Pathbuilder has none for armor); if `display` is neither the generated label nor a resolvable item name, keep it as the nickname. |
| `armor[i]`, shield | an item by `name`; `worn` → equipped shield; `display` non-empty → nickname. |
| `money` | the four coin values, verbatim |
| `Other Spells (Staves etc)` caster | for each spell: if an imported rules staff or wand grants that spell at that rank, drop it (the automatic source covers it); collect the rest into **one custom spellcasting source** ("Other spells (from Pathbuilder)", tradition from the caster, which is unreliable because Pathbuilder fixes it to arcane), listed in import differences. Never attach spells to an item: the export has no link. |
| `stowed`, worn non-armor items, nesting | not in the export; everything lands in Carried (worn armor and the equipped shield in Worn and held) |

## 5. Lossy spots, and what must ride in `critcrafterGear`

| CritCrafter state | Export carries | Rides in the key |
| --- | --- | --- |
| Worn and held / Carried / Not carried section | worn armor and shield only; Not carried as a synthetic container for equipment rows | `where` for every item |
| Nested containers | via a container row's parent uuid (tolerated, not Pathbuilder output) | `in` |
| Weapons, armor, shields inside containers or Not carried | nothing | `in`, `where` |
| Worn non-armor items (hat, backpack) | nothing (invested implies worn for Pathmuncher) | `worn` |
| Invested | `"Invested"` on investable items | `invested` (redundant, kept for clarity) |
| Nickname: weapons | `display` | `nickname` |
| Nickname: armor, shields | `display` (not Pathbuilder semantics, read by Pathmuncher only) | `nickname` |
| Nickname: equipment and containers | nothing (`containerName` stays the real name) | `nickname` |
| Item spells: which item, kind, tradition, charges | merged spell list in `Other Spells` | `magic` |
| Armor quantity | `qty` (Pathbuilder writes 1) | — |
| Coins | lossless | — |
| Unsupported entries | raw tuple re-emitted | `unsupported` flag and raw copy |
| Held, charges spent, shield raised | not exported (table state, #661) | — |

## 6. Corrections to existing docs

- `pathbuilder-records/docs/13-export-field-inventory.md` and `docs/critcrafter/SPEC.md` say the `"Invested"` element is
  "not a reliable flag" and that tuples are length 3 or 4. The bundle shows it is the item's `invested` flag (default
  true) and lengths 2 to 4 occur. The viewer's choice to ignore it remains fine; the editor's import must read it.
- The worn-armor-name bug in `armor[].name` (section 1.4) is not in any repo doc.

## 7. Open questions

1. **Worn: build data or table state?** The gear prototype keeps worn, held and raised on the item but notes they are
   table state (#661). The export needs a worn armor for `acTotal` and `armor[].worn`. Recommendation: the worn body
   armor and the equipped shield are build data (as in Pathbuilder), held and raised are table state.
2. **Staves as weapons and items.** Is a rules staff exported as a `weapons[]` row, an `equipment[]` row, or both (a
   staff is a usable weapon)? No fixture has a staff. Needs a throwaway Pathbuilder character, or a decision.
3. **`perDay` for `Other Spells`.** Pathbuilder's constructor builds a zero slot table yet every fixture shows
   `[1,1,0,…]`; it is unclear where that comes from and whether Pathmuncher needs non-zero slots to place the spells.
4. **Item-less containers in CritCrafter's model.** Pathbuilder containers need not be items. Does the editor accept a
   generic container entry (section 4.2), or do the contents fall to Carried?
5. **Bag-of-holding Bulk.** Pathbuilder zeroes the contents of a `bagOfHolding` container; the remaster rule for each
   extradimensional container is the bundle's to state. Rules question for the Bulk engine, not for the export.
6. **One namespaced key or several?** `critcrafterPets` is decided; this adds `critcrafterGear`, and the spellcasting
   projection will want another. Carrying the whole versioned selections record (#657) in one `critcrafter` key would
   make every CritCrafter export round-trip exactly and retire per-concern keys.
7. **Weapon label generator.** Regenerating Pathbuilder's label is needed both to emit `display` without a nickname and
   to detect nicknames on import; its rune and material parts depend on the rune rules (#672) and Pathbuilder's rune
   names.
8. **Nicknames in the viewer.** The sheet function ignores `display` and the namespaced key, so nicknames never reach
   the viewer. Showing them is an additive sheet-function change, which conflicts with "sheet function untouched in the
   MVP" (#656).

## Sources

- Pathbuilder bundle `Pathbuilder2eWebRemastered112.0.js` (public CDN, sha256 `5fddc44381a2d51051a1d01d6051200c84fca627de4612085e2937d02bbba7ac`):
  equipment export @2046216; `PlayerEquipment` fields and defaults @1567500–1568200; invest toggle UI @795204 and
  @1247538; `EquipmentContainer` @1538328 and container Bulk @1537700–1538300; export field list @2036719;
  `WeaponObject` @2051848; weapon label `qcj` @3593299; `ArmorObject` `Sft` @2051193 and shield `Cft` @2051634; armor
  label `yaa` @2572441; equipment `cab` @2681998; "Add generic caster for staves etc?" @510721; `Other Spells` caster
  constructor @1941299.
- Fixtures: `docs/critcrafter/fixtures/pathbuilder-exports/*.json`, especially `many-pets-oracle.json`,
  `taraan-skyseeker.json`, `lithrei-woeborn.json`, `anya.json`.
- CritCrafter: `functions/critcrafter/assemble.js` (`equipmentItems`, `collectRequests`, gear assembly),
  `functions/critcrafter/derived/gear.js` (`weaponRank`, `deriveArmor`, `deriveBulk`),
  `functions/critcrafter/derived/spells.js` (`OTHER_SPELLS`), `src/features/critcrafter/table/tableState.js`,
  `docs/critcrafter/SPEC.md` (sheet format, function boundary, viewer).
- Wanderer's Guide at `e9659d36aebc576d302ddd71637ce7780ab50c87`:
  `frontend/src/process/import/pathbuilder/import-from-pathbuilder.ts` (`convertPathbuilderToFTC`),
  `frontend/src/process/import/ftc/import-from-ftc.ts` lines 274–330 (items, coins, spells).
- Pathmuncher at `0a049efcd20c4eb875d3ef57e27d24cc21a795bb`: `src/app/BuildParser.js` (`normaliseSource`,
  `getContainerData`, `#nameMapSourceEquipment`), `src/app/EquipmentBuilder.js` (`#generateContainers`,
  `#placeInContainer`, invested handling, `#createWeaponItem`, `#adjustArmorItem`, `#generateMoney`),
  `src/app/SpellBuilder.js` (`getClassMagicTradition`).
- Repo docs: `pathbuilder-records/docs/03-character-model.md` §5, `04-spell-system.md` §2.2 and §6,
  `13-export-field-inventory.md` (branch `research/pathbuilder-export-inventory`);
  `docs/research/pathbuilder-compatible-json-contract.md` (branch `research/pathbuilder-compatible-json-contract`);
  `src/features/critcrafter/editor-prototype/README.md` "Gear and inventory" and `gear-prototype/gear.js` (branch
  `prototype/critcrafter-editor-layout`).
