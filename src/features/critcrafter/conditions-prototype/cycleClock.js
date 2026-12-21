// PROTOTYPE (#667), take E. One clock for every number, so they all change on the same beat.
import { ref, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
export const tick = ref(0)
let timer = null
watch(() => state.multiOpts.ms, (ms) => { clearInterval(timer); timer = setInterval(() => { tick.value += 1 }, ms) }, { immediate: true })
