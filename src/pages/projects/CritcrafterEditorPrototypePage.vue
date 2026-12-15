<script setup>
/**
 * PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
 * Question: creation, level-up, explaining invalid choices, undo, review of imports and overrides: which layout?
 * Three variants on one dev-only route: ?variant=A|B|C (pill at the bottom, or arrow keys).
 * Character: ?char=levelup (default, imported to level 4, levelling to 5) | new (blank level 1) | import (full imported level 5 with differences).
 * Hand-fed illustrative data and a toy engine; nothing here is verified PF2e rules. In-memory only.
 */
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../../features/critcrafter/editor-prototype/proto.css'
import { loadPreset } from '../../features/critcrafter/editor-prototype/store.js'
import VariantA from '../../features/critcrafter/editor-prototype/VariantA.vue'
import VariantB from '../../features/critcrafter/editor-prototype/VariantB.vue'
import VariantC from '../../features/critcrafter/editor-prototype/VariantC.vue'

const route = useRoute(); const router = useRouter()
const KEYS = ['A', 'B', 'C']; const NAMES = { A: 'Stepper', B: 'One sheet', C: 'Timeline' }
const variant = computed(() => (KEYS.includes(route.query.variant) ? route.query.variant : 'A'))
const char = computed(() => (['new', 'levelup', 'import'].includes(route.query.char) ? route.query.char : 'levelup'))
watch(char, (c) => loadPreset(c), { immediate: true })
function setQ(k, v) { router.replace({ query: { ...route.query, [k]: v } }) }
function step(d) { setQ('variant', KEYS[(KEYS.indexOf(variant.value) + d + 3) % 3]) }
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
  if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1)
}
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
<template>
  <div class="ep">
    <div class="row" style="padding:6px 16px;background:#2a1f0a;color:#f5b84b">
      PROTOTYPE · illustrative data, toy engine · character:
      <button v-for="c in ['new', 'levelup', 'import']" :key="c" :class="{ on: char === c }" @click="setQ('char', c)">{{ { new: 'New (level 1)', levelup: 'Level up (4 to 5)', import: 'Imported (level 5)' }[c] }}</button>
    </div>
    <VariantA v-if="variant === 'A'" :key="char" />
    <VariantB v-else-if="variant === 'B'" :key="char" />
    <VariantC v-else :key="char" />
    <div class="proto-switch"><button @click="step(-1)">‹</button><span>{{ variant }} ({{ NAMES[variant] }})</span><button @click="step(1)">›</button></div>
  </div>
</template>
