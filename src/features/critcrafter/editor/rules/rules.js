// The rules the editor works with: one bundle for the whole page, loaded when the editor opens and kept until the page closes.
import { computed, reactive, shallowRef } from 'vue'
import { createRulesLoader, fetchManifest } from './loadBundle.js'
import * as bundleCache from './bundleCache.js'

const MB = 1e6
/** The total is never "0.0 MB", however small the change. */
export const progressText = ({ done, total }) => `Downloading rules: ${(done / MB).toFixed(1)} of ${Math.max(total / MB, 0.1).toFixed(1)} MB`

export function createRules(load) {
  /** `progress` is null until something has to be downloaded; `failed` is '', 'download' or 'newer-schema'. */
  const state = reactive({ loading: false, progress: null, failed: '' })
  /** Shallow: thousands of entries, never edited, so Vue must not wrap them. */
  const bundle = shallowRef(null)
  const ready = computed(() => !!bundle.value)

  /** Starts loading, or tries again after a failure. Does nothing while loading or once loaded. */
  async function start() {
    if (state.loading || bundle.value) return
    Object.assign(state, { loading: true, progress: null, failed: '' })
    try {
      bundle.value = await load((progress) => { state.progress = progress })
    } catch (error) {
      console.error('CritCrafter rules did not load', error)
      state.failed = error?.code === 'newer-schema' ? 'newer-schema' : 'download'
    }
    state.loading = false
    state.progress = null
  }
  return { state, bundle, ready, start }
}

export const rules = createRules((onProgress) => loadPublished(onProgress))

const base = () => `${import.meta.env.BASE_URL}critcrafter/rules/`
export const publishedManifest = async () => fetchManifest(base(), (...args) => fetch(...args))

let loader = null
function loadPublished(onProgress) {
  loader ??= createRulesLoader({
    base: base(),
    fetch: (...args) => fetch(...args),
    cache: bundleCache,
  })
  return loader(onProgress)
}
