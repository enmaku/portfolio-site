// Steady condition colours: a number keeps one colour in place of cycling (#713). On by default where the device asks for reduced
// motion; the user's own choice is kept in this browser.
import { computed, ref } from 'vue'

const KEY = 'critcrafter.steadyColors'
const read = () => { try { return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') } catch { return null } }
const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const reduced = ref(!!motion?.matches)
motion?.addEventListener?.('change', (e) => { reduced.value = e.matches })
const chosen = ref(read())

export const steady = computed({
  get: () => chosen.value ?? reduced.value,
  set(on) {
    chosen.value = !!on
    try { globalThis.localStorage?.setItem(KEY, JSON.stringify(!!on)) } catch { /* kept until the page closes */ }
  },
})
