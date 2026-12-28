# CritCrafter licence notes and open ship-blockers

Source of truth for the in-app notice is `src/features/critcrafter/about/aboutContent.js` (rendered by `CritcrafterAbout.vue` on the landing screen and at the end of every viewer screen). Basis and facts: SPEC.md, Corpus section.

## Rules text licence notice

The consolidated "Rules text licence" notice carries: the ORC notice, the OGL 1.0a text and a Section 15 line, Paizo and Foundry VTT attribution, no implied endorsement, no compatibility claim, and no Reserved Material. Each entry's detail sheet additionally shows that entry's own licence tag and source book.

The Section 15 list in the notice is a baseline (Pathfinder Core Rulebook, Second Edition). The owner or counsel should confirm it is the complete list required for the OGL-tagged legacy entries shipped.

## Desktop editor: rules bundle notices

The editor's page `/projects/critcrafter/licences` shows the notices published beside the rules files, `public/critcrafter/rules/orc/NOTICE.txt` and `ogl/LICENSE.txt`. The ingest writes both from the books in the bundle and `scripts/critcrafter-hand-authored/attributions.json`. The hand-authored tables and corrections are offered under `scripts/critcrafter-hand-authored/LICENSE.md`.

For the owner to check before release:

- [licence-tag-review.md](licence-tag-review.md): tags that disagree with Foundry's lists, and credit lines that need a second look.
- [setting-names-review.md](setting-names-review.md): entries that name Paizo's setting, with a recommendation for each.

## Pet base tables: Section 15 list (generated)

The OGL-tagged pet base-table rows (`functions/critcrafter/data/pets/`) come from these books. `scripts/critcrafter-pets-extract.mjs` rewrites the list between the markers from the distinct OGL `title`s whenever it runs, collapsing spelling variants of one book (for example "Pathfinder: Secrets of Magic" and "Pathfinder Secrets of Magic") to the most frequent spelling. `aboutContent.test.js` fails when this list and `PET_OGL_BOOKS` in `aboutContent.js` (which feeds the notice's Section 15 line) disagree, so after a re-run merge any new title into `PET_OGL_BOOKS`. The per-row tag review is `pets-licence-review.md`.

<!-- pets-section-15:start -->
- Pathfinder #149: Against the Scarlet Triad
- Pathfinder #151: The Show Must go on
- Pathfinder #154: Siege of the Dinosaurs
- Pathfinder #164: Hands of the Devil
- Pathfinder #177: Burning Tundra
- Pathfinder #181: Zombie Feast
- Pathfinder Book of the Dead
- Pathfinder Lost Omens: Grand Bazaar
- Pathfinder Lost Omens: Highhelm
- Pathfinder Lost Omens: Impossible Lands
- Pathfinder Lost Omens: Monsters of Myth
- Pathfinder Rage of Elements
- Pathfinder Secrets of Magic
- Pathfinder The Fall of Plaguestone
<!-- pets-section-15:end -->

## Counsel caveat (open)

Counsel has not reviewed: (1) the ORC share-alike boundary for rewritten or derived text, and (2) Archives of Nethys' compilation layer (alias pairs fetched server-side at ingest). The notice says so explicitly. The caveat ships with the notice and is removed only when a review is recorded here.

## Ship-blocker: action glyph licence (UNRESOLVED, owner decision)

The action-cost glyphs (`src/assets/critcrafter-prototype/action-*.png`, copied from the SoT card templates) have unconfirmed provenance and licence. They are used:

- in the production viewer UI (`CritcrafterCostGlyph.vue`: one, two, three actions, reaction, free), and
- planned as the basis for the share card, favicon and Open Graph icon (SPEC, Share, favicon and nav).

Do not ship the viewer or branding built on them until the owner confirms the licence, or replaces them with licensed or self-drawn art (for example a Paizo Community Use compatible approach, or plain-text cost labels). This is an owner-only decision and is not decided in code or docs here. #505 cannot close while it is open.

## Other launch items (owner or lead)

- First production ingest, verified (runbook).
- App Check registered with a reCAPTCHA key and the site key set in the production build (runbook, "function deploy and App Check").
- Function deploy.
