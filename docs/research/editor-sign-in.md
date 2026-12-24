# Editor sign-in: what the site has, and what the desktop editor needs

Research for [#696](https://github.com/enmaku/portfolio-site/issues/696) on the
[desktop editor map](https://github.com/enmaku/portfolio-site/issues/639). The editor's persistence
policy is already set by [#650](https://github.com/enmaku/portfolio-site/issues/650): local-first
IndexedDB, usable signed out; signed-in characters sync to `users/{uid}/characters/{id}`; shared
sign-in with Google and email plus password on equal footing; email verification and password reset;
no anonymous accounts; every synced character is published under a random **share key**
(`src/features/critcrafter/CONTEXT.md`, "Share key"); table state syncs privately to the account.

Read-only survey, done 2026-12-24 against `origin/main` at `a7e0f96`. The Firebase project's Auth and
App Check configuration was read through the admin REST APIs (GET only). Nothing was changed, deployed
or written; no emulators or test suites were run.

## Gist

The site already has **one shared Firebase Auth module** (`src/features/account-owner/firebase/auth.js`)
that Time Tracker and Game Manager re-export; Google and email/password are enabled in the project and
sign-in uses a popup. The editor can reuse it as is, and "shared" then means **one Firebase Auth user
(one `uid`) across the whole site**, signed in or out everywhere at once. What is missing is everything
beyond "sign in / create / sign out": email verification, password reset, readable error messages,
the one-account-per-email collisions between Google and password, account deletion, the editor's
Firestore rules and their tests, and a privacy notice. App Check is not enforced on Firestore and
should stay that way for the editor.

## 1. What the site already has

### Code

| Piece | What it does | Source |
| --- | --- | --- |
| `account-owner/firebase/auth.js` | The only Auth module. `getPortfolioAuth()` takes `getAuth()` of the first initialised Firebase app (the one RTDB core creates). Exports `isAccountOwnerUser`, `subscribeAccountOwnerAuthState`, `signInWithGooglePopup` (`signInWithPopup` + `GoogleAuthProvider`), `createAccountWithEmailPassword`, `signInWithEmailPassword`, `signOutAccountOwner`. All return `null` when Firebase env is missing. | `src/features/account-owner/firebase/auth.js` |
| `isAccountOwnerUser(user)` | Client-side gate: rejects anonymous users and users with no `google.com` or `password` provider. Does **not** look at `emailVerified`. | same file, lines 47-56 |
| `time-tracker/firebase/auth.js`, `game-manager/firebase/auth.js` | Pure re-exports of the account-owner module under project-specific names. | both files |
| `useTimeTrackerAuth`, `useGameManagerAuth` | Identical composables (Game Manager's adds JSDoc): `user`, `loading`, `isAccountOwner`, `isConfigured`, the three sign-in actions, `signOut`. | `src/features/*/composables/use*Auth.js` |
| `TimeTrackerSignInPanel.vue`, `GameManagerSignInPanel.vue` | Copy-pasted Quasar cards: "Continue with Google", email + password, "Sign in with email", "Create account". Errors are shown as the raw `err.message` from Firebase. No reset-password link, no verification prompt. Game Manager's adds a signed-in state with a sign-out confirm. | `src/features/*/components/*SignInPanel.vue` |
| Tests | `time-tracker/firebase/auth.test.js` and the Game Manager twin: unconfigured env returns `null`, `isAccountOwnerUser` rejects anonymous and accepts `google.com` / `password`, the frozen export surface, `getPortfolioAuth` returns the mocked `getAuth`. No UI tests of the panels. | `src/features/time-tracker/firebase/auth.test.js` |
| Sign-out | Time Tracker pauses a running timer first (`signOutPause`), then signs out. Nothing in either project clears local data on sign-out (their data lives only in Firestore, which uses the default in-memory cache: plain `getFirestore(app)`, no `persistentLocalCache`). | `src/features/time-tracker/workspace/createTimeTrackerWorkspace.js:492`, `src/features/time-tracker/firebase/trackerStore.js:36` |
| CritCrafter | No Auth use at all. The viewer keeps table state and pet answers in `localStorage` by Pathbuilder id (`critcrafter:table:<id>`, `critcrafter:petAnswers:<id>`). | `src/features/critcrafter/table/tableStorage.js`, `src/features/critcrafter/viewer/petAnswers.js` |
| App Check (client) | Only the CritCrafter viewer initialises App Check (reCAPTCHA v3, lazily, when `VITE_FIREBASE_APPCHECK_SITE_KEY` is set) to send a token to the sheet function; the function currently does not verify it (open endpoint by owner decision). | `src/features/critcrafter/viewer/appCheck.js`, `functions/index.js:50` |

The domain docs agree: Game Manager's glossary defines the **account owner** as "Firebase Auth via
Google or email/password; email need not be verified before use", and lists "blocking email/password
owners on verification in v1" and "anonymous Firebase identities as owners" under _Avoid_
(`src/features/game-manager/CONTEXT.md`, "Account owner", "Sign-in provider"). `CONTEXT-MAP.md` says
Time Tracker and Game Manager "share **account owner** / **sign-in provider** patterns, not data".

### The Firebase project (read 2026-12-24 via `identitytoolkit` admin v2 `config`, `defaultSupportedIdpConfigs`, and `firebaseappcheck` v1 `services`)

- **Providers enabled:** Email/Password (`passwordRequired: true`, so not email-link), Google, and
  **Anonymous** (enabled, though no code in `src/`, `functions/` or `scripts/` calls `signInAnonymously`).
- **Account linking setting:** `allowDuplicateEmails` is absent, i.e. the default **one account per
  email address**.
- **Email enumeration protection:** on (`emailPrivacyConfig.enableImprovedEmailPrivacy: true`).
- **MFA:** disabled. No blocking functions.
- **Authorized domains:** `localhost`, the project's `firebaseapp.com` and `web.app` hosts, and the public
  site's apex and `www` domains.
- **Email templates:** the stock verify-email, reset-password and change-email templates; the action
  handler is the default `https://<project>.firebaseapp.com/__/auth/action`; no custom sender domain.
- **App Check enforcement:** Firestore, Realtime Database and Authentication are all **UNENFORCED**.
- **Hosting:** the SPA is deployed to GitHub Pages (`.github/workflows/publish.yml`), not Firebase
  Hosting; `authDomain` is the project's `firebaseapp.com` host.

### Can the editor share it, and what "shared" means

Yes. Every project calls `getAuth()` on the same (first) Firebase app, so there is one Auth instance per
origin. Consequences:

- **One `uid` site-wide.** A person who signs into Time Tracker, Game Manager and the editor is the same
  Firebase user; each project keeps its data under its own root (`timeTrackerOwners/{uid}`,
  `gameManagerOwners/{uid}`, and per #650 `users/{uid}/characters/{id}`). Data is not shared; identity is.
- **One session.** Web auth persistence defaults to `local`: "the default behavior is to persist a user's
  session even after the user closes the browser", and "an explicit sign out is needed to clear that
  state" ([auth-state-persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence)).
  Signing out of the editor signs the browser out of Time Tracker and Game Manager too, and vice versa.
  Sign-out copy should say so ("Sign out of focusdisorder.com on this device").
- **Per-user flags are shared.** `emailVerified`, linked providers, and deleting the user affect every
  project. If the editor requires verification, a Time Tracker user with an unverified password account
  has to verify before syncing characters; Time Tracker itself is unaffected as long as only the editor's
  rules check the claim.
- **Popup is the right flow here.** Redirect sign-in "doesn't work with browsers that block third-party
  storage access"; the fix for a custom domain (Option 1, `authDomain` on your own domain) requires Firebase
  Hosting, which this site does not use; the listed alternative is `signInWithPopup()`
  ([redirect best practices](https://firebase.google.com/docs/auth/web/redirect-best-practices)). Keep the
  existing popup.

**Recommendation (engineering, not an owner call):** move the sign-in UI into `account-owner` as one
shared component plus one `useAccountOwnerAuth` composable (the two existing panels are copies), extend
`account-owner/firebase/auth.js` with the functions listed in sections 2 and 5, and have the editor build
its desktop sign-in on that. The two existing projects can adopt it later; nothing forces a change to them.

## 2. What Google plus email/password needs

### Email verification

- Send with `sendEmailVerification(auth.currentUser)` right after `createUserWithEmailAndPassword`; a
  continue URL can bring the user back to the editor
  ([manage users](https://firebase.google.com/docs/auth/web/manage-users),
  [custom email handler](https://firebase.google.com/docs/auth/custom-email-handler)).
- Google accounts arrive verified: `email_verified` is "`true` if the user has verified they have access to
  the `email` address. Some providers automatically verify email addresses they own"
  ([rules and auth](https://firebase.google.com/docs/rules/rules-and-auth)).
- Rules read the claim from the ID token, so after the user clicks the link the client must
  `user.reload()` and force a fresh token (`getIdToken(true)`) before sync writes will pass. (Engineering
  note from how ID-token claims work; the manage-users page shows only `user.emailVerified`.)
- Enumeration protection recommends exactly this: don't let sign-up skip an email verification flow
  ([email enumeration protection](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection)).

**Decision needed (owner):** what an unverified password account may do in the editor.
- **A. Verification gates sync** (recommended): an unverified user keeps working locally exactly like a
  signed-out user, sees "Verify your email to sync" with a resend button; Firestore rules on the editor's
  paths require `request.auth.token.email_verified == true`. Matches #650 ("with email verification") and
  keeps share keys from being minted for typo'd or throwaway addresses.
- **B. Nudge only**: sync works unverified, a banner asks to verify. Consistent with Game Manager's
  "need not be verified", but #650 asked for verification and B makes it decorative.

### Password reset

- `sendPasswordResetEmail(auth, email)` ([manage users](https://firebase.google.com/docs/auth/web/manage-users)).
- With enumeration protection on, the email is sent "only if the email address exists" and "there are no
  specific error messages indicating when emails aren't sent". The UI must say "If an account exists for
  that address, we sent a reset link", never "no such account".
- Sign-in failures no longer distinguish unknown email from wrong password (`INVALID_LOGIN_CREDENTIALS`),
  and `fetchSignInMethodsForEmail` returns nothing, so the UI cannot ask "did you sign up with Google?"
  by lookup ([email enumeration protection](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection)).
  The error message should therefore read "Wrong email or password. If you signed up with Google, use
  Continue with Google." The existing panels show raw Firebase messages; the editor needs a code-to-copy map.

### Google and password on the same email (one account per email)

Facts from [Firebase Auth users](https://firebase.google.com/docs/auth/users),
[account linking](https://firebase.google.com/docs/auth/web/account-linking) and
[Google sign-in](https://firebase.google.com/docs/auth/web/google-signin):

| Sequence | What happens |
| --- | --- |
| Password account, **unverified**, then Google with the same address | Google is a trusted provider for `@gmail.com` addresses, and "email / password without email verification" is untrusted: "the trusted provider overwrites the untrusted provider". The user ends up a Google user; their old password no longer works. Same `uid`, so their data survives. |
| Password account, **verified**, then Google | Not stated directly in the docs. The Google sign-in page says "a user logging in with Google will never cause this error [account-exists-with-different-credential] when their account is hosted at Google even if they signed up for their account with a password". Expect sign-in to succeed on the same account; confirm in the Auth emulator during implementation. |
| Google account, then "Create account" with the same address | Sign-up fails with `EMAIL_EXISTS` (`auth/email-already-in-use`), even with enumeration protection. UI: "This email already has an account. Use Continue with Google, or reset your password." |
| Google user wants to add a password | Docs use `linkWithCredential(user, EmailAuthProvider.credential(email, password))`, but with enumeration protection on, linking an EmailAuthCredential "no longer works" and the REST `signUp` with the user's `idToken` is the replacement. |
| Non-Google IdP collisions (`auth/account-exists-with-different-credential`) | Only arises with providers that are not trusted for the address; with just Google and password enabled this should not occur for Google-hosted addresses. If it does, the documented handling is `GoogleAuthProvider.credentialFromError`, sign in the existing way, then link. |

**Recommendation:** no account-linking UI in the MVP. Handle the two collisions with clear copy
(`email-already-in-use` and invalid credentials, above), and let the reset-password flow be the way back
in for someone whose password was overwritten by Google. Revisit an "Add a password" setting only if the
owner's table asks for it.

### Other details

- The verify and reset emails use Firebase's stock templates and link to the `firebaseapp.com` handler;
  the subject uses `%APP_NAME%`, the project's public-facing name. Worth a look in the console before
  launch (owner, optional): app name, sender name, and whether to host a custom action handler on the
  site's domain ([custom email handler](https://firebase.google.com/docs/auth/custom-email-handler)).
- **Anonymous is enabled in the project but unused.** The client gate rejects anonymous users, but the
  Firestore rules for `timeTrackerOwners/{uid}` and `gameManagerOwners/{uid}` only check
  `request.auth.uid == ownerUid`, and `bggCatalogGames` only checks `request.auth != null`. Anyone can mint
  an anonymous `uid` with the public API key and write to their own tree there. Rules can reject them via
  `request.auth.token.firebase.sign_in_provider` (one of `custom`, `password`, `phone`, `anonymous`, ...)
  ([rules reference](https://firebase.google.com/docs/reference/rules/rules.firestore.Request)).
  **Owner action recommended:** disable the Anonymous provider in the Firebase console (#650 already
  says no anonymous accounts), and still reject `anonymous` in the editor's rules.

## 3. Signed-out drafts and sign-out

Neither existing project has local data to reconcile, so there is no precedent; this is new for the
editor. With #650's model (IndexedDB working copy, content hash plus base hash, share key minted with a
synced character, signed-out drafts have no key):

- **Partition the IndexedDB store by owner**: a `local` partition for signed-out drafts and one per `uid`
  for synced characters (and their table state). This keeps two accounts on one browser apart and makes
  both questions below one operation each.
- **First sign-in with drafts present**: a signed-out draft has no base hash and no share key, so moving
  it is a create, never a conflict. Recommended flow: one prompt listing the drafts, all ticked, "Add to
  your account" / "Keep on this device only". Each moved draft gets a new document and share key; the
  100-character cap applies (untick to fit). Drafts that are not moved stay in `local` and remain visible
  only when signed out. A draft imported from the same Pathbuilder id as an existing synced character
  becomes a second character, not a merge (it is a separate character until the user deletes one).
- **Sign-out**: first flush pending writes; if anything is still unsynced (offline), say so and offer
  "Stay signed in" or "Sign out and discard unsynced changes". Then either:
  - **A. Clear this account's copies from the device** (recommended): sign-out leaves nothing of the
    account readable on a shared table laptop; cost is re-downloading at most 100 characters (256 KB cap
    each) on next sign-in.
  - **B. Keep them, hidden until the same account signs in again**: faster and works offline, but the
    data sits readable in the browser's storage after sign-out.
  Signed-out drafts in `local` are untouched either way. The viewer's existing `localStorage` (table state
  and pet answers by Pathbuilder id) is unaffected; #650's one-time pet-answer copy happens on import.

**Decisions needed (owner):** draft hand-off prompt vs automatic move (prompt recommended); sign-out A
or B (A recommended).

## 4. App Check, Firestore rules and share documents

### App Check

- Enforcement is per product: "once you enable enforcement for a product, all unverified requests to
  that product will be rejected"
  ([enable enforcement](https://firebase.google.com/docs/app-check/enable-enforcement)). Turning it on for
  Firestore would break Time Tracker, Game Manager, Dungeon Runner outcomes and Movie Vote debug logs,
  none of which initialise App Check today. Turning it on for Authentication would likewise break their
  sign-in.
- App Check and Auth "are complementary": Auth "protects your users", App Check attests the app
  ([App Check overview](https://firebase.google.com/docs/app-check)); for per-user paths the rules plus
  Auth do the protecting.
- #650 settled that the share-read function is open to anyone with the key, no App Check.

**Recommendation:** no App Check in the editor's Firestore path; leave all services unenforced. If abuse
appears later, enforcing it is a site-wide project (every Firebase-using feature initialises App Check),
not an editor task.

### Rules the editor needs (none exist yet)

`firestore.rules` has no CritCrafter user paths; the only CritCrafter rules deny clients the rules corpus
(`rulesEntries`, `rulesMeta`). Firestore denies anything not matched. The editor needs, at minimum:

- `users/{uid}/characters/{id}` (and the table-state documents, wherever the spec puts them): read and
  delete when `request.auth.uid == uid`; create and update additionally require
  `request.auth.token.email_verified == true` (if decision 2-A) and
  `request.auth.token.firebase.sign_in_provider != 'anonymous'`.
- **Size cap (256 KB per character):** rules cannot measure a map's bytes (`Map.size()` is "the number of
  entries in the map"), but `String.toUtf8()` returns "the UTF-8 byte encoding" and `Bytes.size()` "the
  number of bytes" ([rules.String](https://firebase.google.com/docs/reference/rules/rules.String),
  [rules.Bytes](https://firebase.google.com/docs/reference/rules/rules.Bytes),
  [rules.Map](https://firebase.google.com/docs/reference/rules/rules.Map)). Storing the character payload as
  one JSON string field makes `request.resource.data.body.toUtf8().size() <= 262144` enforceable. Firestore's
  own limit is 1 MiB per document ([quotas](https://firebase.google.com/docs/firestore/quotas)).
- **100-character cap and write rate limits:** rules have no counting or native rate limiting (they cannot
  write state, and `get()`/`exists()` are limited to 10 or 20 per request,
  [quotas](https://firebase.google.com/docs/firestore/quotas)). Options for the spec: a per-user counter
  document written in the same batch and checked with `getAfter()`, plus a per-document
  `savedAt == request.time` field with a minimum interval; or route writes through a function. This is a
  spec detail, not an owner call.
- **Share documents:** #650 has the share read go through a function (Admin SDK, which bypasses rules), so
  clients need no read access. For writes, the repo already has the pattern:
  `timeTrackerInvoiceLinks/{secret}` lets a signed-in user create a document whose `ownerUid` is their own
  `uid` and update or delete only their own (`firestore.rules`, ADR 0027). Recommended: the client writes
  the character and its share document in one batch, with a rule that the share document's `ownerUid`
  equals `request.auth.uid` and that it names a character under that user; key regeneration is delete-old
  plus create-new in the same batch; deleting a character deletes its share document in the same batch.
  The share document's exact shape is already listed as open on the map (#682 leftovers).

### Rules tests that exist

- `firestore.rules.test.mjs` (21 tests, run by `npm run test:firestore-rules` =
  `firebase emulators:exec --only firestore "node --test firestore.rules.test.mjs"`), using
  `@firebase/rules-unit-testing` `authenticatedContext(uid)` / `unauthenticatedContext()`. Covers Dungeon
  Runner outcomes, Game Manager owner trees, `bggCatalogGames`, `bggThingCache`, `rulesEntries`/`rulesMeta`,
  Time Tracker trees, invoice capability links (including regeneration), and Movie Vote debug logs.
- `database.rules.test.mjs` (`npm run test:database-rules`) for RTDB rooms.
- No test uses token claims, so nothing covers verified-email or anonymous principals today.
  `authenticatedContext(uid, tokenOptions)` accepts claims such as `email_verified` and
  `firebase.sign_in_provider`, so the editor's tests can cover: owner read/write, other user denied,
  signed out denied, unverified denied (if 2-A), anonymous denied, oversize denied, share-document owner
  check, character delete with share delete.

## 5. Deleting an account, and privacy text

### What exists

Nothing: no project offers account or data deletion, and no privacy policy or terms page exists in the
repo (the only legal-ish text is BoardGameGeek attribution in Game Manager and the planned ORC notices).

### What Firebase gives

- `deleteUser` / `user.delete()`: "the user must have signed in recently", otherwise it fails and the
  client re-authenticates (`reauthenticateWithCredential`, or a popup for Google) and retries
  ([manage users](https://firebase.google.com/docs/auth/web/manage-users)).
- Deleting an Auth user does not delete Firestore data, and deleting a document does not delete its
  subcollections; whole-collection deletes belong in "a trusted server environment", with
  `recursiveDelete` in the Admin SDK
  ([delete data](https://firebase.google.com/docs/firestore/manage-data/delete-data)).
- The **Delete User Data extension** would do this on user deletion, but "Firebase Extensions will shut
  down on March 31, 2027" with no replacement
  ([extension page](https://extensions.dev/extensions/firebase/delete-user-data)). Don't adopt it.
- The 2nd-gen Auth trigger `onUserDeleted` (`firebase-functions/v2/identity`) exists but is in
  **Preview**, at-least-once, and does not fire for bulk `deleteUsers`
  ([auth events](https://firebase.google.com/docs/functions/auth-events)). The repo's functions are already
  2nd gen (`firebase-functions/v2/https`).

### The shared-sign-in catch

Because the user is site-wide, "delete my account" from the editor deletes the identity Time Tracker and
Game Manager data hangs off (and leaves their trees orphaned unless they are deleted too).

**Decision needed (owner):**
- **A. Two actions** (recommended): "Delete all my CritCrafter characters" in the editor (client-side
  batch over at most 100 characters, their share documents and table state; account kept), and a
  site-wide "Delete my account" that removes every project's data and the Auth user. The site-wide one is
  a small callable function: verify the caller's ID token and a recent `auth_time`, `recursiveDelete`
  each per-user root (`users/{uid}`, `timeTrackerOwners/{uid}`, `gameManagerOwners/{uid}`), delete the
  documents keyed elsewhere by `ownerUid` (CritCrafter share documents, `timeTrackerInvoiceLinks`), then
  delete the Auth user with the Admin SDK. A registry of per-user roots in that function keeps future
  projects honest.
- **B. Editor-only deletion**, no account deletion: simpler, but there is then no way to delete the
  account at all.

### Privacy and terms text

Once the site stores emails and user characters, a short **privacy notice** is warranted, and every
synced character being readable by anyone with its share link must be in it. Facts it would state: what
is stored (email, Google display name and photo if Google is used, `uid`, characters, table state), where
(Google Firebase), that synced characters are published to anyone holding the share link and that the
link can be regenerated, how to delete (section above), and a contact. Google's OAuth consent screen does
not require app verification for basic scopes ("If your app utilizes only non-sensitive scopes, it is not
mandatory for your app to complete the app verification process",
[Google Cloud help](https://support.google.com/cloud/answer/13463073)), but showing the app's name and
logo on it needs brand verification, which requires a public home page and a privacy policy on the same
domain ([brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)).
This is not legal advice; jurisdiction-specific obligations are for the owner to judge.

**Decision needed (owner):** add a privacy page (recommended: one site-wide `/privacy` page covering all
signed-in projects, linked from the sign-in panel, in place before the editor's flag is lifted); a terms
page is optional.

## Owner decisions, in one list

1. Email verification: gates sync (recommended) or nudge only.
2. First sign-in with drafts: one prompt, all ticked (recommended) or automatic move.
3. Sign-out: clear the account's copies from the device (recommended) or keep them hidden.
4. Account deletion: editor "delete my characters" plus site-wide "delete my account" via a function
   (recommended), or editor-only.
5. Disable the unused Anonymous provider in the Firebase console (recommended; a console change the owner
   makes).
6. A site-wide privacy page before launch (recommended); terms optional. Optionally review the Auth email
   templates' app name and sender.

## Not decided here (spec details)

Shared sign-in component extraction; error-code copy map; per-user counter and write throttling for the
caps; share-document shape (already open from #682); exact rules and their emulator tests.
