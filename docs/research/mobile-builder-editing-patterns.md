# Mobile character-builder editing patterns

Research for issue #651 (map #640). Date of research: 2026-12-10.

Question: how do existing mobile tabletop RPG character builders and sheets handle creating, levelling up and correcting characters on a phone, and where do they fail?

## Method and evidence quality

Sources are first-party pages (help/FAQ, changelogs, patch notes, store listings, official blog posts, first-party forums) and user threads on those first-party forums or on store listings. Each claim is tagged:

- **[official]** a statement or changelog entry from the vendor.
- **[user report]** an opinion or bug report from a user; not verified.
- **[inferred]** my reading of the official sources, not stated by them.
- **[unverified]** could not be confirmed from a primary source.

Search-engine summaries were used only to find URLs; every claim below was read on the cited page unless marked unverified.

## Coverage gaps (read first)

- **Pathbuilder 2e**: `pathbuilder2e.com` and its Patreon release notes returned HTTP 403 to automated fetch. Only the App Store listing could be read. Pathbuilder's own mobile layout, feat picker and level-up flow are **[unverified]** here; they need a hands-on look (the repo's memory notes mention a devtools capture approach) or a manual review of its help pages.
- **Wanderer's Guide**: the site and GitHub README say nothing about mobile or builder design (GitHub README only gives the tagline "A character builder and digital toolbox for Pathfinder and Starfinder Second Edition", GPL-3.0, docs at docs.wanderersguide.app). Its mobile behaviour is **[unverified]**.
- **Hero Lab**: only the App Store listing was found (it was not readable this run: HTTP 404 on fetch). Hero Lab Online mobile editing is **[unverified]**.
- **Foundry**: no vendor mobile story found. Two PF2e modules' package pages (Level-Up Wizard, Leveler) do not mention mobile or tablet. Treated as desktop-first; useful only for flow patterns.
- **D&D Beyond Help Center** articles were not located; changelog and forums were used instead.

## Per-product findings

### Demiplane (Pathfinder / Daggerheart Nexus)

- Official FAQ says the Character Builder and Sheet are "responsive and optimized for mobile, as well as for tablets and desktop screens" [official]. https://resources.demiplane.com/nexus/pathfinder/character-tools/faqs
- Same FAQ: manual modification of a value is supported with a note on where it came from; situational or temporary values are tracked but not yet automated [official]. This is the "quick correction at the table" path: edit the sheet value and annotate it.
- Changelog: responsive layout work began Feb 28, 2023; initial responsive layout live for alpha feedback Apr 14, 2023 [official]. https://demiplane.com/changelog
- Earlier, a user said the mobile builder was unusable (fixed-height disclaimer could not scroll), and staff said mobile functionality was "a happy accident" at that point (Jan 4, 2023) [user report + official reply]. https://forums.demiplane.com/t/builder-to-background-ratio/1097
- Level-up flow [official, changelog]: "Class choices for your character's next available level automatically expand" (May 23, 2023); a level dropdown in the builder's Class section for changing level quickly (Aug 30, 2024); skill increases moved before most feat selections (Aug 30, 2024); level changes via the sheet's "Manage XP" drawer; XP and level adjustable directly from the sheet (patch notes 15, https://www.demiplane.com/blog/you-meet-the-prerequisite-for-these-patch-notes-15).
- Destructive-action guard: removing a level shows a confirmation modal (Dec 15, 2022); character deletion confirmation checks the character's name (Dec 9, 2022) [official].
- Prerequisites: PF2e and SF2e feats "automatically filter out those you don't meet the prerequisites for"; filtering can be switched off in Preferences [official, patch notes 15]. Prerequisite bugs recur in the changelog (several 2023-2024 entries) [official].
- Undo gap: known issue "Cannot Reverse Class Feature selections after they are made" (Dec 9, 2022); no undo feature appears in the changelog [official].
- Mobile-specific fixes in changelog: HP section disappearing at 0 HP on mobile sheets (Aug 9, 2023); Actions not displaying on some tablets in portrait (Oct 17, 2023); journal section missing on mobile-size screens (Oct 4, 2024) [official]. Also deselecting options in the mobile builder was fixed (per a search summary; exact entry not located, so **[unverified]**).
- Level-up reliability complaints (Daggerheart): editing a character to level it forced a rebuild from scratch; reported many times, a fix for changes not saving was announced Feb 10, 2026 [user report + official reply]. https://forums.demiplane.com/t/bug-report-character-rebuild-when-leveling/5957
- Missing capability: no way to swap a domain card at level up (Jun 9, 2025); staff passed it to the team [user report + official reply]. https://forums.demiplane.com/t/bug-report-swapping-out-cards-at-level-up/4785
- "Level-up" in the builder re-enters a wizard-like stepper; the changelog also shows a counter of completed choices ("choices stuck at 10/11 complete", patch notes 15), implying a per-level completion count [inferred].

### D&D Beyond

- Native phone app historically could not level up characters. Staff (Jul 8, 2020): "There's no purely native way to do it"; workaround was "View Character on Website" [official staff post in user thread]. https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/mobile-player-app-feedback/73807-d-d-beyond-player-tools-app-live?comment=25 . Whether this still holds in 2026 is **[unverified]**; a March 2026 comment asked for a dedicated level-up screen, suggesting not [user report].
- Users in the same thread wanted in-app spell swapping, and reported a condition could not be removed once applied (2020) [user report]. Table-time corrections were the first things users asked for.
- Quickbuilder (level 1 only): design goals are smart defaults, art-led choices, helping avoid mistakes "such as forgetting ability score bonuses or duplicate skill proficiencies", and working "from phones to 4K monitors" [official]. https://www.dndbeyond.com/posts/2135-behind-the-screen-the-new-quickbuilder-and-future . The post does not describe a review step or undo [official silence].
- Android user (Mar 25, 2026): viewing background details then going back left the builder and required starting over [user report, same URL, page 3]. Fixed-in-changelog evidence of the mitigation: Quickbuilder now keeps class, species, background, portrait and name after a refresh or closing the tab (Jul 27, 2026) [official]. https://www.dndbeyond.com/changelog
- Changelog (2026): "Streamlined the character creation flow in the Standard Builder" (Nov 20, 2026); many bug fixes for missing prerequisites or required levels on subclass features [official].
- Old builder threads: "if you increase the level you can't decrease it" (beta era) [user report; likely stale].
- A 2017 mega-thread user said the phone app was "very easy to navigate on your phone" for the finished sheet [user report, dated]. https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/3649-mega-thread-focused-feedback-character-builder?page=57

### Roll20 (D&D 2024 sheet)

- Blog (Mar 6, 2026): "The complete D&D sheet and builder experience is now available on your phone!" while "we're redesigning the D&D character creation dashboard for tablets and phones" is still pending; weapon editing (all attacks in one place, edit each) listed as "Up Next" [official]. https://blog.roll20.net/posts/dd-sheet-now-on-phones . Shows a vendor shipping sheet-on-phone first and rebuilding the builder dashboard afterward.

### Pathbuilder 2e (store listing only)

- Free planner and sheet; PDF export or use the app as the sheet; iPhone and iPad version with in-app purchase (listing). https://apps.apple.com/us/app/pathbuilder-2e/id6740821064 [official listing]
- Version notes show level-up related bug fixes (v35-37: ability boost checkboxes always checked) and text-entry problems on iOS (v51) [official].
- Reviews [user report]: building "can feel overwhelming at first"; rules are explained in place; one VoiceOver user reports the character-creation screen cannot be read (Jul 28), which blocks the main feature.
- Forum users say custom feats and Free Archetype need the paid unlock and that a "custom slot" is the workaround when a rule is not modelled (recollection, "IIRC") [user report]. https://paizo.com/threads/rzs42ih0 . Custom buff entries are used to patch missing automation (https://paizo.com/threads/rzs43swv) [user report].
- Planning ahead: feats for higher levels can be chosen at low level (third-party library page, secondary; **[unverified]** against Pathbuilder itself).

### Foundry VTT modules (desktop; flow patterns only)

- PF2e Level-Up Wizard: wizard icon opens on level change; shows new features, then choices (feats, skill increases) with filter/sort, then "submit (and confirm!)"; chat summary afterwards; feat lists limited to eligible choices; optional prerequisite asterisk [official module page]. https://foundryvtt.com/packages/pf2e-level-up-wizard
- PF2e Leveler: plan levels 2-20 ahead, per-level completion status in a sidebar, "Enforce Prerequisites" setting (block vs advisory), confirmation dialog on apply, "Clear Level" button but no global undo, JSON export/import as backup [official module page]. https://foundryvtt.com/packages/pf2e-leveler

## Pattern catalogue

Each pattern: what it is, who does it, notes for a phone-framed app with a bottom bar. "Fit" is my judgement [inferred].

### 1. Choice pickers over long lists

- **Eligibility pre-filtering with an opt-out.** Demiplane filters feats by prerequisites automatically and has a preference to turn it off; Level-Up Wizard filters and can mark prereq-bearing feats. Fit: high. Keep the "show all" toggle so a GM-approved illegal pick is possible.
- **Filter and sort controls on the list.** Level-Up Wizard. Fit: high; put them in a sticky header or a bottom sheet chip row, not a side panel.
- **Source of truth stays inline.** Pathbuilder reviews praise rules explained in place; Demiplane's "Click-To-Know" popups. Fit: high; a tap on a row expands the description instead of navigating away. Navigating away is the documented failure: D&D Beyond Quickbuilder lost progress when the user went to background details and back (Mar 2026), and Demiplane made builder links open in a new tab ("no more losing your place").
- **Order choices so earlier ones feed later ones.** Demiplane moved skill increases ahead of feat selection (Aug 2024). Fit: high; this is a sequencing rule for the level-up stepper.
- Not found in any source: search-as-you-type UX details, virtualised lists, or phone-specific picker designs. Unverified whether these products use full-screen pickers on phones.

### 2. Progressive disclosure of a level-up

- **Auto-expand the next pending level's choices** (Demiplane, May 2023) and **per-level completion state** (Leveler sidebar; Demiplane "x/y complete" counts).
- **"What's new at this level" summary first, then choices, then confirm** (Level-Up Wizard). Fit: high; maps to a stepper with the bottom bar holding Back / Next.
- **Plan ahead** (Leveler planner; Pathbuilder per a secondary source). Fit: medium; it increases state and review surface.
- **Level-up triggered from the sheet** (Demiplane "Manage XP" drawer, Level-Up Wizard auto-open on level change). Fit: high; entry point at the table is the sheet, not the builder.
- Failure evidence: Demiplane level-up that forces a rebuild from scratch (Feb 2026), level-up granting two levels (Dec 2022). Level-up must be an incremental edit of an existing character, never a rebuild.
- D&D Beyond's native app having no level-up at all (2020) is the outer-limit failure: users bounced to a website.

### 3. Validation and explaining illegal choices

- Observed: **hide** ineligible options (Demiplane, Level-Up Wizard), **block vs advisory** setting (Leveler "Enforce Prerequisites"), and a **single-armor-equipped** hard constraint (Demiplane Dec 2022).
- Not found in any source: an in-product "why is this unavailable" explanation on a disabled row. Hiding by default means users cannot learn why, and the changelogs show prerequisite data bugs recurring in Demiplane and D&D Beyond; hidden options turn data bugs into silent missing choices (bug title example: "Multilingual Cipher now properly shows that you are indeed eligible"). Inference: greyed-out rows with the unmet requirement text beat hidden rows [inferred]. Fit: prototype candidate.
- Advisory mode (warn, allow) suits table corrections and GM rulings.

### 4. Undo and review before commit

- **Confirmation modal on destructive level removal** (Demiplane, Dec 2022). Cheap, widely applicable.
- **Confirm-on-submit with a summary of what will change** (Level-Up Wizard, Leveler confirm dialog), plus a chat summary after.
- **Per-level reset** (Leveler "Clear Level"). No global undo anywhere in the sources.
- **Export/import as backup** (Leveler JSON).
- Documented gaps: "Cannot Reverse Class Feature selections after they are made" (Demiplane, Dec 2022, known issue), changing an ancestry boost left the old boost applied (Jan 2023), D&D Beyond level can be raised but not lowered in beta (user report), Daggerheart no card swap at level up.
- Fit: a review screen as the final step of the level-up stepper plus a "revert this level-up" snapshot is the pattern the market lacks.

### 5. Quick corrections at the table vs full builds

- **Edit-in-place on the sheet**: Demiplane lets users edit custom Lore names (Sep 2023), Shield HP, currency pouch (Apr 2023), and "pencil to edit values" (Oct 2024); manual value override with a note about its source (FAQ).
- **Separate level control**: Demiplane's "Manage XP" and builder level dropdown.
- **Return to builder from sheet** via a Character Details drawer (Dec 2022).
- **Custom entries to patch gaps** (Pathbuilder custom slots/buffs per user reports; Demiplane custom Lore and custom feats).
- D&D Beyond users' earliest asks for the phone app were table-time edits: swap spells after a rest, clear a condition (2020).
- Fit: high. The sheet is where a phone lives; the builder is the exception. Prototype a bottom-bar "Edit" mode that makes numbers tappable with an annotation and undo toast.

### 6. Recurring complaints (all categories)

1. Lost progress when navigating away or refreshing (D&D Beyond Android 2026, Demiplane level-up rebuild).
2. Desktop layout shoved onto a phone (Demiplane 2023 fixed-height disclaimer; Roll20 and Demiplane both shipped phone support late and rebuilt the builder after the sheet).
3. No undo or reverse (Demiplane known issue; D&D Beyond level cannot be lowered).
4. Missing correction paths at level-up (swap a card, swap a spell).
5. Data errors in prerequisites that silently hide options.
6. Accessibility gaps in builders (VoiceOver cannot read Pathbuilder's creation screen, one user report, Jul 28).
7. Changes not saving reliably (Demiplane Feb 2026).

## Suitability for a phone-framed project with a bottom bar

[inferred]

- Bottom bar as stepper control (Back / Next / Review) and as the Edit-mode toggle on the sheet.
- Bottom sheets for pickers (search, filter chips, expand-in-place) instead of navigating away. Navigating away is the loss-of-progress failure.
- Persist draft state continuously (D&D Beyond's July 2026 fix does exactly this for Quickbuilder), and keep each choice reversible.
- Avoid side drawers and multi-column layouts used by desktop-first builders.

## Shortlist of patterns worth prototyping

1. **Level-up stepper**: "what's new" summary, then choices ordered so dependencies come first, with a completion count, ending in a review screen. (Level-Up Wizard, Demiplane.)
2. **Eligibility picker as a bottom sheet** with filter chips, expand-in-place descriptions, and unmet-prerequisite rows shown disabled with the reason, plus an "allow illegal" advisory override. (Demiplane filtering, Leveler enforce/advisory; the "reason shown" part is a gap in the market.)
3. **Draft persistence plus "revert this level-up"** snapshot, with confirmation on destructive steps. (Demiplane level-removal modal; no product offers revert.)
4. **Edit-in-place corrections on the sheet** with an annotation of why a value was changed and an undo toast. (Demiplane manual modification; D&D Beyond phone-app requests.)
5. **Sheet-first entry points**: level-up and edit launched from the sheet; the full builder is secondary. (Demiplane "Manage XP", Roll20 sheet-before-builder rollout.)

## Open questions for hands-on follow-up

- Pathbuilder 2e's actual phone layout, feat picker and level-up flow (blocked by 403 here).
- Wanderer's Guide and Hero Lab phone behaviour.
- Whether D&D Beyond's 2026 mobile apps now level up natively.
- Quantified user sentiment; everything here is anecdotal.
