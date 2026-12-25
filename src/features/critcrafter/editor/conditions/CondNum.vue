<script setup>
// #667: one affected number. With one condition behind it, it takes that condition's colour and effect (#666). With several
// it cycles through them, each in its own colour and effect; its tooltip lists them, non-stacking ones struck through.
import { computed } from 'vue'
import { fmt } from '../store/index.js'
import { condColor } from './conditions.js'
import { condStyle } from './condUi.js'
import { fxFor, FX } from './condFx.js'
import { tick, CYCLE_MS } from './cycleClock.js'
const props = defineProps({ row: { type: Object, default: null } })
// One entry per condition behind the number, non-stacking losers included.
const behind = computed(() => {
  const out = []
  for (const l of props.row?.lines || []) {
    if (!l.cond || out.some((x) => x.id === l.cond)) continue
    out.push({ id: l.cond, color: condColor({ id: l.cond }), label: l.label, v: l.v, struck: !!l.struck })
  }
  return out
})
// Every state is its own layer in the same spot and only the layers' opacity moves, so effects that CSS cannot interpolate
// (gradients, weight, underlines) cross-fade like colour does.
const layers = computed(() => (behind.value.length > 1 ? behind.value.map((b) => ({ id: b.id, style: { display: 'inline-block', ...fxFor(FX[b.id] || [], b.color).num } })) : []))
const fade = { transition: `opacity ${CYCLE_MS / 2}ms ease-in-out` }
</script>
<template>
  <span style="position:relative;display:inline-block">
    <span v-if="layers.length" class="ep-cycle">
      <span v-for="(l, i) in layers" :key="l.id" :aria-hidden="i > 0 ? 'true' : undefined" :style="{ ...fade, opacity: i === tick % layers.length ? 1 : 0 }"><span :style="l.style"><slot /></span></span>
    </span>
    <span v-else :style="condStyle(row)"><slot /></span>
    <q-tooltip v-if="behind.length" class="bg-grey-10 text-body2">
      <div v-for="b in behind" :key="b.id" :style="{ color: b.color, textDecoration: b.struck ? 'line-through' : 'none' }">{{ fmt(b.v) }} {{ b.label }}</div>
      <div v-for="(s, i) in row.situational" :key="i" class="text-grey-5">{{ s.label }}</div>
    </q-tooltip>
  </span>
</template>
<style scoped>
/* Stacked layers. plus-lighter adds them, so a half-way cross-fade is as bright as either end instead of dipping. */
.ep-cycle { display: inline-grid; isolation: isolate; vertical-align: bottom; }
.ep-cycle > span { grid-area: 1 / 1; mix-blend-mode: plus-lighter; }
</style>
