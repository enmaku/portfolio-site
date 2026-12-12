import { ref, shallowRef } from 'vue'
import { getAppCheckToken } from './appCheck.js'
import { heroJsonUrl, heroStoreKey } from './heroSource.js'
import { buildSheetFromBody, loadSheet } from './loadSheet.js'
import { defaultPetAnswerStorage } from './petAnswers.js'
import { rememberRecent } from './recent.js'
import { resolveSheetFunctionUrl } from './viewerModel.js'

/**
 * Reactive wrapper over `loadSheet` for the page. Thin on purpose: all behaviour lives in loadSheet.js.
 * `phase` is 'idle' (landing) | 'loading' | 'ready' | 'error'.
 */
export function useSheetLoader() {
  const phase = ref('idle')
  const step = ref('fetching')
  const sheet = shallowRef(null)
  const failure = ref(null)
  let current = 0
  // Pet answers (spec #653): the export body stays in memory so an answer re-posts it without a Pathbuilder refetch.
  const answering = ref(false)
  const answerError = ref(false)
  let body = null
  let storeKey = null
  let answerTicket = 0
  const answerStorage = defaultPetAnswerStorage()
  const fnConfig = () => {
    const e = import.meta.env ?? {}
    return {
      fetchImpl: (...args) => fetch(...args),
      functionUrl: resolveSheetFunctionUrl({ base: e.VITE_CRITCRAFTER_FUNCTIONS_BASE, projectId: e.VITE_FIREBASE_PROJECT_ID }),
      getAppCheckToken,
    }
  }

  /**
   * @param {{ id?: string, hero?: string }} source Normalised Pathbuilder id, or a validated SoT hero slug.
   */
  async function load({ id, hero }) {
    const ticket = ++current
    answerTicket++ // an answer refresh still in flight belongs to the previous character
    answering.value = false
    body = null
    storeKey = null
    phase.value = 'loading'
    step.value = 'fetching'
    sheet.value = null
    failure.value = null
    const e = import.meta.env ?? {}
    const key = hero ? heroStoreKey(hero) : id
    const result = await loadSheet({
      id,
      heroUrl: hero ? heroJsonUrl(hero, e.VITE_SOT_BASE) : undefined,
      petAnswers: answerStorage.answers(key),
      ...fnConfig(),
      onStep: (s) => {
        if (ticket === current) step.value = s
      },
    })
    if (ticket !== current) return
    if (result.ok) {
      body = result.body
      storeKey = key
      answerStorage.reconcile(key, result.sheet)
      answerError.value = false
      sheet.value = result.sheet
      phase.value = 'ready'
      if (id && !hero) rememberRecent(id, String(result.sheet?.header?.name ?? `Character ${id}`))
    } else {
      failure.value = result
      phase.value = 'error'
    }
  }

  /** Re-post the in-memory export with the stored answers; keep the old sheet if the function fails. */
  async function refresh() {
    if (body === null || storeKey === null) return
    const ticket = ++answerTicket
    answering.value = true
    const r = await buildSheetFromBody({ body, petAnswers: answerStorage.answers(storeKey), ...fnConfig() })
    if (ticket !== answerTicket) return
    answering.value = false
    answerError.value = !r.ok
    if (r.ok) {
      answerStorage.reconcile(storeKey, r.sheet)
      sheet.value = r.sheet
    }
  }

  const petAnswers = {
    answering,
    error: answerError,
    /** Save one answer (`path` and `answerId` come from the sheet's question and pet) and refresh the numbers. */
    async answer(petKey, answerId, path, value) {
      if (storeKey === null) return
      answerStorage.set(storeKey, petKey, answerId, path, value)
      await refresh()
    },
    async clearAnswer(petKey, path) {
      if (storeKey === null) return
      answerStorage.clear(storeKey, petKey, path)
      await refresh()
    },
    async clearPet(petKey) {
      if (storeKey === null) return
      answerStorage.clearPet(storeKey, petKey)
      await refresh()
    },
  }

  function reset() {
    current++
    answerTicket++
    answering.value = false
    body = null
    storeKey = null
    phase.value = 'idle'
    sheet.value = null
    failure.value = null
  }

  return { phase, step, sheet, failure, load, reset, petAnswers }
}
