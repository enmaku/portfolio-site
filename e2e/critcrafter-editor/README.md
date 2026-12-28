# CritCrafter editor browser tests

Playwright (headless Chromium, the full build) against the running app and the Firebase emulators.

```bash
npm run test:critcrafter-editor                                           # the whole suite
npm run test:critcrafter-editor -- e2e/critcrafter-editor/save.test.mjs   # one file
```

Needs the Firebase CLI (`npm install -g firebase-tools`), a Java runtime, and Playwright's Chromium
(`npx playwright install chromium`).

## When it is required

Before a CritCrafter editor release, and after a change to what it covers: the editor's screens, saving, sign-in, or
the site's Firebase sign-in (also used by Game Manager and Time Tracker). It is not part of `npm test`, `npm run lint`
or the deploy workflow.

## What the command does

- Starts the emulators (Auth, Functions, and Firestore with the repo's `firestore.rules`; `functions/node_modules` must be installed) and its own `quasar dev` on free ports, runs the tests one file at a time, and stops
  both. Servers you already have running are neither used nor stopped.
- Runs the app as the `demo-critcrafter` project with every `VITE_*` setting from `.env` blanked, and gives the
  browser no way to resolve production hosts.

## Adding a test

- Any `*.test.mjs` here is picked up. Get the addresses with `await servers()` and the browser with `launchBrowser()`,
  both from `harness.mjs`, so the test fails clearly without its servers and can't reach production.
- A new emulator goes in `run.mjs` (port and `--only`), with the app's variable for it in `appEnv`.
- A screen's accessibility is `await audit(page, 'the sheet')` from `axe.mjs`: axe-core's WCAG 2.2 A and AA rules on the
  screen at rest. It waits for Quasar transitions to end first, since a dialog still scaling up fails the target size.

## Auth emulator notes

- The sign-in tests delete every account in the emulator before each test.
- Emails aren't sent. Their links are listed at `/emulator/v1/projects/demo-critcrafter/oobCodes` on the emulator.
- The emulator hides whether an account exists only if told to, as production does; the tests turn that on.
- Google's window is the emulator's own page: "Add new account", then any address.

The security rules themselves, and the cloud store against them, are tested by `npm run test:firestore-rules`. What
`deleteAccount` deletes is tested by `npm run test:account-deletion`.
