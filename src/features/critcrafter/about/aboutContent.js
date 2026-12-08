/**
 * Static text for the CritCrafter "About and rules text licence" dialog (#505).
 * Counsel review of the ORC share-alike boundary and AoN's compilation layer is an open caveat;
 * see docs/critcrafter/LICENCE.md. Do not remove the caveat from this notice without that review.
 */

/** Default rules the viewer assumes and does not apply (SPEC, Derived numbers). */
export const ASSUMPTIONS = [
  'Default Pathfinder 2e rules are assumed. Proficiency Without Level and other variant rules are not applied.',
  'Level is added only for trained or better proficiency; untrained is the ability modifier alone.',
  'Armor check penalty, armor speed penalty and Strength requirements are not applied.',
  'Size adjustment to bulk limits is not applied.',
  'Any circumstance or status bonus not present in the Pathbuilder export is not applied.',
  'Conditions (dying, wounded, drained and so on) and daily-use ability tracking are not part of this viewer.',
  'Names that cannot be matched to rules text show the name only, with a search link.',
]

/**
 * Pet assumptions (SPEC, Pets tab: derived numbers, verification status). Pet numbers are computed by
 * the function, never taken from Pathbuilder, and these are the places that can differ from its screens.
 */
export const PET_ASSUMPTIONS = [
  'Pet numbers follow the rules over Pathbuilder: Pathbuilder exports no pet numbers, so every pet number is computed here, and where it differs from the Pathbuilder screen the rules text decides.',
  'Barding penalties (check penalty, Speed penalty, Strength requirement) are not applied to animal companions.',
  'Eidolon numbers are the base, before attribute boosts: the export does not record the boosts you chose.',
  'Advanced, specialized and incredible companions and the rules-only pet numbers (for example Bully, Daredevil, Tracker, Wrecker, legacy eidolons, dedication eidolons, construct modifications) are unverified against Pathbuilder; they are checked against rules text only.',
  'Known differences from Pathbuilder: specialization bonuses on a companion with no specialization, mature Bear Survival, Racer swim and fly Speed, heavy-barding Speed, familiar Perception and attribute pool, and the Pet feat pet merge.',
  'Pet conditions, dying and wounded tracking, per-pet actions and per-day pet abilities are not part of this viewer.',
]

/**
 * Books whose OGL-tagged text feeds the pet base tables, one spelling per book. Kept in step with the
 * generated list in docs/critcrafter/LICENCE.md by aboutContent.test.js.
 */
export const PET_OGL_BOOKS = [
  'Pathfinder #149: Against the Scarlet Triad',
  'Pathfinder #151: The Show Must go on',
  'Pathfinder #154: Siege of the Dinosaurs',
  'Pathfinder #164: Hands of the Devil',
  'Pathfinder #177: Burning Tundra',
  'Pathfinder #181: Zombie Feast',
  'Pathfinder Book of the Dead',
  'Pathfinder Lost Omens: Grand Bazaar',
  'Pathfinder Lost Omens: Highhelm',
  'Pathfinder Lost Omens: Impossible Lands',
  'Pathfinder Lost Omens: Monsters of Myth',
  'Pathfinder Rage of Elements',
  'Pathfinder Secrets of Magic',
  'Pathfinder The Fall of Plaguestone',
]

export const LICENCE_SECTIONS = [
  {
    title: 'ORC License',
    body:
      'Rules text for Pathfinder Second Edition (Remaster) content is used under the ORC License '
      + '(Library of Congress TX 9-307-067, available at paizo.com/orclicense). All warranties are disclaimed as set forth therein.',
  },
  {
    title: 'Open Game License v1.0a',
    body:
      'Rules text for legacy content is used under the Open Game License, Version 1.0a, '
      + 'Copyright 2000 Wizards of the Coast, LLC. Open Game Content is used as permitted by that licence.',
  },
  {
    title: 'Section 15, Copyright Notice',
    body:
      'Pathfinder Core Rulebook (Second Edition) (c) 2019, Paizo Inc. Authors: Logan Bonner, Jason Bulmahn, '
      + 'Stephen Radney-MacFarland, and Mark Seifter. Each entry detail shows the source book and licence of the text displayed. '
      + `Pet base tables also draw on these OGL books: ${PET_OGL_BOOKS.join('; ')}.`,
  },
  {
    title: 'Source and attribution',
    body:
      'Rules text is derived from the Foundry VTT Pathfinder 2e system data (foundryvtt/pf2e), published with permission of '
      + 'Paizo Inc. and the Foundry VTT project, and reflects their work. Reserved Material (setting proper nouns, art and logos) is not used.',
  },
  {
    title: 'Pet base tables',
    body:
      'Animal companion, eidolon and construct base numbers come from the Foundry module TikaelSol/PF2e-Animal-Companions '
      + '(each row carries its source book and ORC or OGL tag) and, for the legacy Secrets of Magic eidolons, from Pf2eTools '
      + '(Pathfinder Secrets of Magic and Pathfinder Book of the Dead, OGL). A table-derived pet card shows its source book and licence. '
      + 'No Pathbuilder or Archives of Nethys data is used for pet numbers.',
  },
  {
    title: 'No endorsement',
    body:
      'CritCrafter is an independent fan project. It is not published, endorsed or approved by Paizo Inc. or Foundry Gaming LLC, '
      + 'and it makes no compatibility claim. Pathfinder is a registered trademark of Paizo Inc.',
  },
  {
    title: 'Legal review pending',
    body:
      'Counsel has not yet reviewed the ORC share-alike boundary for rewritten text or the Archives of Nethys compilation layer. '
      + 'Treat this notice as provisional until that review is recorded.',
  },
]

/** Whole dialog as plain text (for tests and any plain rendering). */
export function aboutText() {
  return [
    ...ASSUMPTIONS,
    ...PET_ASSUMPTIONS,
    ...LICENCE_SECTIONS.flatMap((s) => [s.title, s.body]),
  ].join('\n')
}
