// Whether a newer release is published than the one this tab runs on (#702), and what a character saved by a newer one may do.
// Nothing here reloads the page: the player is asked to.
import { reactive } from 'vue'
import { bundleVersion } from '../../engine/index.js'
import { rules, publishedManifest } from '../rules/rules.js'

/** `available`: there is something a reload would bring. */
export const release = reactive({ available: false })

let manifestOf = publishedManifest
/** For tests: another way to read the published manifest. */
export function useManifest(read) { manifestOf = read; release.available = false; running = null }

let running = null
/** Read the manifest again. Resolves to false when it can't be read, which changes nothing. */
export function checkRelease() {
  const loaded = rules.bundle.value
  if (!loaded) return Promise.resolve(false)
  running ??= manifestOf().then((m) => {
    // A lower version is a rollback: there is nothing newer to reload to.
    release.available = m.bundle !== loaded.bundle && m.version >= loaded.version
    return true
  }).catch(() => false).finally(() => { running = null })
  return running
}

/** Was a character with this stamp saved by newer rules than this tab has? */
export const isNewer = (stamp) => !!rules.bundle.value && bundleVersion(stamp) > rules.bundle.value.version

/**
 * What a character saved with this stamp may do: null (anything), 'reload' (it waits for a reload) or 'readonly' (the newer rules
 * were withdrawn, so there is nothing to reload to). Unable to tell is 'reload'.
 */
export async function lockFor(stamp) {
  if (!isNewer(stamp)) return null
  const read = await checkRelease()
  return !read || release.available ? 'reload' : 'readonly'
}

/** Started by the editor root: a tab that comes back is checked. */
export function startReleaseWatch() {
  const onShow = () => { if (document.visibilityState === 'visible') checkRelease() }
  window.addEventListener('focus', onShow)
  document.addEventListener('visibilitychange', onShow)
  return () => { window.removeEventListener('focus', onShow); document.removeEventListener('visibilitychange', onShow) }
}
