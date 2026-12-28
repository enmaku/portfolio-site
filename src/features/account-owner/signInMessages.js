// What to tell someone when the shared sign-in refuses. Firebase hides whether an account exists (email enumeration protection),
// so no text here may give it away: refusals are worded the same, or start with "if".

/** The user closed the Google window, or opened a second one. */
const CANCELLED = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/user-cancelled',
])

const BY_CODE = {
  'auth/network-request-failed': "Couldn't reach the sign-in service. Check your connection and try again.",
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/invalid-email': "That doesn't look like an email address.",
  'auth/missing-email': 'Enter your email address.',
  'auth/weak-password': 'Choose a longer password.',
  'auth/password-does-not-meet-requirements': 'Choose a longer password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
}

const BY_ACTION = {
  google: "Couldn't sign in with Google. Try again.",
  signIn: "That email and password don't match. If you signed up with Google, continue with Google.",
  signUp:
    "We couldn't create an account with that email. If you already have one, sign in, reset your password, or continue with Google if you used that.",
  reset: "Couldn't send the link. Try again.",
  confirm: "Couldn't send the link. Try again.",
  reauth: "Couldn't confirm it's you. Try again.",
}

/** Refusals that say something about the account, so they get the action's own text. */
const ABOUT_THE_ACCOUNT = {
  signIn: new Set([
    'auth/invalid-credential',
    'auth/invalid-login-credentials',
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/user-disabled',
  ]),
  signUp: new Set(['auth/email-already-in-use']),
}

/** Signing in again, as the account already signed in: nothing to give away. */
const WHEN_CONFIRMING = {
  'auth/invalid-credential': "That password isn't right.",
  'auth/wrong-password': "That password isn't right.",
  'auth/missing-password': 'Enter your password.',
  'auth/user-mismatch': "That's a different Google account. Choose the one you're signed in with.",
}

/**
 * @param {unknown} err what a function of `firebase/auth.js` threw
 * @param {'google' | 'signIn' | 'signUp' | 'reset' | 'confirm' | 'refresh' | 'reauth'} action
 * @returns {string} empty when the user cancelled, so there is nothing to say
 */
export function signInMessage(err, action) {
  const code = /** @type {{ code?: string }} */ (err)?.code ?? ''
  if (CANCELLED.has(code)) return ''
  if (BY_CODE[code]) return BY_CODE[code]
  if (action === 'reauth' && WHEN_CONFIRMING[code]) return WHEN_CONFIRMING[code]
  const generic = "Sign-in isn't working right now. Try again in a few minutes."
  const aboutAccounts = ABOUT_THE_ACCOUNT[action]
  if (aboutAccounts && !aboutAccounts.has(code)) return generic
  return BY_ACTION[action] ?? generic
}
