// Every watcher that keeps one part of the character in step with another. They run only while the editor is on screen, so a
// module can be imported (by a test, or by another module) without side effects.
import { startGearSync } from '../gear/gear.js'
import { startDormWatch } from '../runes/dorm.js'
import { startCycleClock } from '../conditions/cycleClock.js'
import { startAccount, startSaveRetry } from '../account/account.js'
import { startLibrary } from '../library/library.js'
import { startFocusReturn } from '../a11y/focusReturn.js'
import { startReadOnly } from '../viewerLink/view.js'
import { startReleaseWatch } from '../release/release.js'

/** The body class that keeps the editor's text colours and focus ring (editor.css) in the editor, dialogs and menus included. */
function startEditorLook() {
  document.body.classList.add('cc-editor')
  return () => document.body.classList.remove('cc-editor')
}

/** Start them all, before the first character loads. Returns the function that stops them. */
export function startWatchers() {
  const stops = [startLibrary(), startGearSync(), startDormWatch(), startCycleClock(), startSaveRetry(), startAccount(), startReadOnly(), startReleaseWatch(), startFocusReturn(), startEditorLook()]
  return () => { for (const stop of stops) stop() }
}
