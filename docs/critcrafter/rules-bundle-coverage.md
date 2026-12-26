# What the rules bundle holds, against the coverage research

Entry counts of the Desktop editor's rules bundle at Foundry pf2e `909e0d08` (#717), explained against the research that sized the boundary: #655 for the core books and #671 (`research/widened-boundary-coverage`) for the rest. `npm run critcrafter:ingest -- --packs <clone>` prints the current table by category and book.

The research scripts, re-run at this commit, give the same totals as at `a70593f7`: 2,368 added entries and 236 closure entries.

## Totals

7,895 entries: 5,054 from the four core books (every entry in their packs, as in #716) and 2,841 from 38 other titles.

| Category | Core books | Other books | Total |
| --- | --- | --- | --- |
| action | 166 | 189 | 355 |
| ancestry | 16 | 22 | 38 |
| ancestryFeature | 10 | 23 | 33 |
| background | 63 | 0 | 63 |
| class | 16 | 13 | 29 |
| classFeature | 341 | 440 | 781 |
| condition | 43 | 0 | 43 |
| creature | 492 | 0 | 492 |
| equipment | 1,266 | 25 | 1,291 |
| familiarAbility | 55 | 0 | 55 |
| feat | 1,817 | 1,650 | 3,467 |
| heritage | 106 | 142 | 248 |
| spell | 663 | 337 | 1,000 |

By licence, the other books' entries are 2,543 ORC and 298 OGL. Of the OGL ones, 228 are tagged remastered (227 *Rage of Elements*, and *Mental Static*) and 70 legacy.

## From 2,368 to 2,841

- **28 out: class archetypes** (#706). The research counted by class trait, which takes in class archetypes: 10 options tagged `class-archetype`, 16 features that only Runelord, Battle Harbinger and War Mage use, and one focus spell each of War Mage and Seneschal.
- **92 in: multiclass archetypes**, 13 families (#706), with Magus Dedication and Signature Synergy by name. The research predates that decision.
- **11 in: Fadrim feats** (*Feybound*). Fadrim is a versatile heritage, but Foundry files its feats outside the versatile heritages' folder, so the research missed them.
- **2 in by name**, because a boundary entry supplies them and only its text says so: Gamtu Hat (Glorious Gamtu) and Bladed Scarf (Unfurling Brocade).
- **396 in: reached** from another entry:
  - **238 by a grant or a choice list.** The research's closure is 236, but not the same entries. 16 of those are out here: 11 class-archetype dedications and 5 of their actions. In their place come entries the research didn't follow: legacy options the core books' lists still offer (7 bloodlines, 3 druidic orders, 2 witch lessons, the Eldritch Trickster racket), the legacy features five remastered classes grant, and spells named in a choice list.
  - **158 by text**: 118 spells and 40 activities that a feature gives in its description and in no rule element, such as an arcane school's curriculum, an apparition's spells or a heritage's innate cantrip. The research listed only grants and choices. General spells nothing gives stay out.

2,368 - 28 + 92 + 11 + 2 + 396 = 2,841.

## Left out on purpose

- **The effect compendiums** (feat, spell, equipment and other effects). They hold temporary modifiers for Foundry's play automation. The editor tracks conditions and custom modifiers, not effects, and activated effects stay as text (#764). 228 references to them are removed.
- **Equipment that is only mentioned**, such as the weapons an ancestry's weapon familiarity lists.
- **643 legacy entries** attached to remastered classes and ancestries (#671), except the ones a boundary entry reaches.

## Prerequisites (#723)

The editor reads the published prerequisite texts by pattern (`engine/prerequisites/`). Of 1,854 prerequisites in the bundle:

| Category | Count |
| --- | --- |
| Feat, class feature or heritage by name | 1,169 |
| Proficiency rank | 391 |
| List of the above | 61 |
| Attribute | 47 |
| Trait, size, sense or Speed | 40 |
| Other | 19 |
| Hand-authored (`critcrafter-hand-authored/tables/`) | 13 |
| How many of something | 12 |
| Companion or familiar | 6 |
| **Read in full** | **1,758 (94.8%)** |
| Partly read: the unread part is never passed | 14 |
| Not read: shown as published, marked not checked | 82 |
