// Every watcher that keeps one part of the character in step with another. They run only while the editor is on screen, so a
// module can be imported (by a test, or by another module) without side effects.
import { startGearSync } from '../gear/gear.js'
import { startBookSync } from '../plan/choices.js'
import { startDormWatch } from '../runes/dorm.js'
import { startCycleClock } from '../conditions/cycleClock.js'
import { startAccount, startSaveRetry } from '../account/account.js'
import { startReadOnly } from '../viewerLink/view.js'

/** Start them all, before the first character loads. Returns the function that stops them. */
export function startWatchers() {
  const stops = [startGearSync(), startBookSync(), startDormWatch(), startCycleClock(), startSaveRetry(), startAccount(), startReadOnly()]
  return () => { for (const stop of stops) stop() }
}
