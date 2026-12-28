import { SITE_NAME } from '../share-metadata.js'
import { PRIVACY_PATH } from '../features/account-owner/privacyPath.js'

/**
 * Default `document.title` when no share catalog row matches the route path.
 * @type {string}
 */
export const portfolioDocumentTitle = SITE_NAME

/** @type {import('vue-router').RouteRecordRaw[]} */
const routes = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/IndexPage.vue'),
      },
      {
        path: 'about',
        component: () => import('pages/AboutPage.vue'),
      },
      {
        path: 'projects/dungeon-runner/stats',
        component: () => import('pages/projects/DungeonRunnerStatsPage.vue'),
      },
      {
        path: 'projects/world-builder',
        component: () => import('pages/projects/WorldBuilderPage.vue'),
      },
    ],
  },
  // Reference prototype for the CritCrafter viewer layout (docs/prototypes/critcrafter-viewer-layout.md).
  // Dev-only: never shipped in the production bundle.
  ...(import.meta.env?.DEV
    ? [
        {
          path: '/projects/critcrafter-prototype',
          component: () => import('layouts/projects/ProjectShellLayout.vue'),
          children: [
            { path: '', component: () => import('pages/projects/CritcrafterPrototypePage.vue') },
          ],
        },
        {
          path: '/projects/critcrafter-pets-prototype',
          component: () => import('layouts/projects/ProjectShellLayout.vue'),
          children: [
            { path: '', component: () => import('pages/projects/CritcrafterPetsPrototypePage.vue') },
          ],
        },
      ]
    : []),
  {
    path: '/projects/critcrafter',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/CritcrafterPage.vue'),
      },
    ],
  },
  // The CritCrafter editor fills the window, so it has no project shell. One component serves both addresses, which keeps
  // open tabs and undo when moving between them. Linked from Projects -> Desktop in MainLayout.vue, and no share card:
  // a link says nothing about a character.
  {
    path: '/projects/critcrafter/edit/:id?',
    component: () => import('pages/projects/CritcrafterEditorPage.vue'),
  },
  {
    path: '/projects/critcrafter/view/:shareKey',
    component: () => import('pages/projects/CritcrafterEditorPage.vue'),
  },
  {
    path: '/projects/critcrafter/licences',
    component: () => import('pages/projects/CritcrafterLicencesPage.vue'),
  },
  {
    path: PRIVACY_PATH,
    component: () => import('pages/PrivacyPage.vue'),
  },
  {
    path: '/projects/game-timer',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/GameTimerPage.vue'),
      },
    ],
  },
  {
    path: '/projects/game-manager',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/GameManagerPage.vue'),
      },
      {
        path: 'timer',
        component: () => import('pages/projects/GameTimerPage.vue'),
      },
    ],
  },
  {
    path: '/projects/time-tracker',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/TimeTrackerPage.vue'),
      },
      {
        path: 'c/:secret',
        component: () => import('pages/projects/TimeTrackerClientInvoicePage.vue'),
      },
    ],
  },
  {
    path: '/projects/movie-vote',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/MovieVotePage.vue'),
      },
    ],
  },
  {
    path: '/projects/dungeon-runner',
    component: () => import('layouts/projects/ProjectShellLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('pages/projects/DungeonRunnerPage.vue'),
      },
    ],
  },

  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
]

export default routes
