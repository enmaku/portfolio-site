// #1004: the sign-in dialog's heading and the line over the form follow AuthForm's face. The reset face used to keep
// "Sign in" and the cloud line while the form below it asked for an address to reset. Nothing here may tell whether an
// address has an account (account-owner/signInMessages.js keeps the refusals the same for the same reason).

/** The line over the form when nothing asked for the sign-in. */
const SIGN_IN_LEAD = 'Keep characters in the cloud and open them on any device.'
/** What the reset face asks for; the face after sending the link says it in its own text. */
const RESET_LEAD = 'Enter your email to get a link for setting a new password.'

/**
 * @param {'in' | 'up' | 'reset' | 'sent'} face which face of AuthForm is showing ('up' keeps the sign-in heading: #1004
 *   asked for the reset face only)
 * @param {string} [why] what the user was doing, when something asked for the sign-in
 * @returns {{ label: string, lead: string }} the dialog's heading, and the line over the form (empty: no line)
 */
export function faceHead(face, why = '') {
  if (face === 'reset') return { label: 'Reset your password', lead: RESET_LEAD }
  if (face === 'sent') return { label: 'Reset your password', lead: '' }
  return { label: 'Sign in', lead: why || SIGN_IN_LEAD }
}
