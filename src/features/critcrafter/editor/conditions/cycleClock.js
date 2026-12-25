// #667: one clock for every number with several conditions, so they all change on the same beat.
import { ref } from 'vue'
export const CYCLE_MS = 1500
export const tick = ref(0)
/** Started by the editor root; returns its stop. */
export function startCycleClock() { const timer = setInterval(() => { tick.value += 1 }, CYCLE_MS); return () => clearInterval(timer) }
