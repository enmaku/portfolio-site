# CritCrafter editor browser tests

Playwright (headless Chromium) against the running app and the Firebase emulators. Not part of `npm test`, and never against
production Firebase. Start the two servers from the repo root, each in its own terminal, then run the tests in a third.

```bash
# 1. Auth emulator, port 9099. A demo- project id can't reach a real project.
firebase emulators:start --only auth --project demo-critcrafter

# 2. The app, pointed at the emulator. These variables win over .env, so your real project isn't used.
VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
VITE_FIREBASE_API_KEY=demo-key \
VITE_FIREBASE_AUTH_DOMAIN=demo-critcrafter.firebaseapp.com \
VITE_FIREBASE_DATABASE_URL=https://demo-critcrafter-default-rtdb.firebaseio.com \
VITE_FIREBASE_PROJECT_ID=demo-critcrafter \
VITE_FIREBASE_APP_ID=1:1:web:demo \
npx quasar dev --port 9051

# 3. The tests
npm run test:critcrafter-editor
```

- `E2E_APP_URL` (default `http://localhost:9051`) and `E2E_AUTH_EMULATOR_HOST` (default `127.0.0.1:9099`) point the tests elsewhere.
- The tests delete every account in the emulator before each test.
- Emails aren't sent. Their links are listed at `http://127.0.0.1:9099/emulator/v1/projects/demo-critcrafter/oobCodes`.
- The emulator hides whether an account exists only if told to, as production does; the tests turn that on.
- Google's window is the emulator's own page: "Add new account", then any address.
